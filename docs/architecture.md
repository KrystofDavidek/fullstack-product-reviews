# Architecture & Decision Log

This document captures the design of the Product Reviews system in detail: how the pieces fit together, why each major choice was made, and the trade-offs accepted along the way. The README focuses on getting the project running; this file is for the engineer who wants to evaluate the thinking.

> **Audience:** technical reviewer (CloudTalk hiring) or any engineer joining the project.
> **Last updated:** 2026-04-25, after the soft-modern UI redesign.

---

## 1. System overview

```
                                    ┌─────────────────────────────┐
                                    │  packages/shared (Zod)      │
                                    │   • DTO schemas             │
                                    │   • inferred TS types       │
                                    └──────────────┬──────────────┘
                                                   │
                          ┌────────────────────────┼────────────────────────┐
                          │ used at compile time   │  used at compile time  │
                          ▼                        ▼                        │
                   ┌──────────────┐        ┌──────────────┐                  │
   Browser ──http──▶  Next.js      │ Bearer │   NestJS     │                  │
                   │  port 3000   │  JWT   │  port 3001   │                  │
                   │              │ ─────▶ │              │                  │
                   │  Auth.js v5  │        │ Passport JWT │                  │
                   │  RSC + ISR   │  x-internal-secret    │                  │
                   │  Server      │ ─────▶ │ /auth/*      │                  │
                   │  Actions     │        │ guard        │                  │
                   │  TanStack Q. │        │ Drizzle ORM  │                  │
                   └──────────────┘        │ Swagger      │                  │
                                           └──────┬───────┘                  │
                                                  │                          │
                                                  ▼                          │
                                           ┌──────────────┐                  │
                                           │ PostgreSQL16 │                  │
                                           │  + view      │                  │
                                           └──────────────┘                  │
```

Three runtime components, one shared schema package, one database. Nothing else.

### Why a monorepo

The shared Zod schemas are the load-bearing reason. A `RegisterInput` schema defines:

- the runtime validator on `apps/web` (react-hook-form `zodResolver`),
- the runtime validator on `apps/api` (NestJS `ZodValidationPipe`),
- the inferred TS type used in both controllers and form components.

A polyrepo would mean either duplicating that schema or publishing/versioning a separate package — friction with no upside at this scale. `pnpm` workspaces give per-app isolation (each can be deployed independently from its Dockerfile) without the friction of npm publishing.

---

## 2. Backend (NestJS)

### Module layout

```
apps/api/src/
├── common/                     # cross-cutting (filter, pipe, decorators)
│   ├── zod-validation.pipe.ts  # consumes packages/shared schemas
│   ├── http-exception.filter.ts
│   ├── public.decorator.ts
│   └── current-user.decorator.ts
├── config/env.ts               # zod-validated environment
├── db/
│   ├── schema.ts               # drizzle table defs + view
│   ├── client.ts               # pool + drizzle factory
│   ├── db.module.ts            # DI tokens (DB, PG_POOL)
│   ├── migrate.ts              # standalone migrate runner
│   ├── seed.ts                 # demo data seeder
│   └── migrations/             # generated SQL
├── modules/
│   ├── auth/                   # JWT strategy, internal guard, auth service
│   ├── users/                  # /me, /me/reviews
│   ├── products/               # /products, /products/:slug
│   └── reviews/                # /products/:slug/reviews, /reviews/:id
├── app.module.ts               # composition root
└── main.ts                     # bootstrap, swagger, global filter
```

Each module has a `controller`, a `service`, and (for products/reviews) a `repository` exposed via a DI token. Services depend on the **repository interface**, not on Drizzle, which is what makes the unit tests trivial — the in-memory fake satisfies the interface and the service is exercised end-to-end without a database.

### Authentication on the API side

The API doesn't run any user-facing auth UI. Auth.js (on the web) handles login and produces an HS256 JWT signed with `JWT_SECRET`. The API validates the same JWT via Passport.

```
[ Web request, Authorization: Bearer <jwt> ]
            │
            ▼
[ APP_GUARD = JwtAuthGuard ]   ◀── default-on for every route
            │
            ├─ @Public() decorator → bypass
            └─ valid token → req.user = { id, email }
                             ▲
                             │  consumed by @CurrentUser() decorator
```

The `/auth/*` endpoints are different — they're **internal-only**, called by Auth.js Server Actions:

```
[ Auth.js (Server Action / Credentials.authorize) ]
            │
            ▼ POST /auth/{register|verify-credentials|upsert-oauth}
            │ Headers: x-internal-secret: $INTERNAL_API_SECRET
            ▼
[ InternalAuthGuard ]   ◀── checks the shared secret
            │
            ▼ argon2id hash/verify, drizzle insert/upsert
            ▼
[ Postgres users table ]
```

This means the credential-handling path is on the API side (where the password hash belongs), but the user-facing UX (Google OAuth flow, sign-in pages) is on the web side. The two are tied together by the shared secret and the JWT secret — both belong to the deployment trust boundary.

### Validation envelope

Every controller method consumes a `ZodValidationPipe(Schema)`. On failure it throws a `BadRequestException` with the canonical error envelope:

```json
{ "error": { "code": "VALIDATION_FAILED", "message": "...", "details": [...] } }
```

The global `HttpExceptionFilter` ensures every HTTP-shaped error (4xx, 5xx) follows the same envelope. Internal exceptions are masked as `{ code: "INTERNAL_ERROR" }`. The web side decodes this envelope into typed errors via the `ErrorEnvelope` schema in `packages/shared`.

### OpenAPI

`@nestjs/swagger` mounts at `/api/docs` (UI) and `/api/docs-json` (raw spec). The Bearer scheme and the `x-internal-secret` API-key scheme are both declared, so a reviewer can authenticate via Swagger UI and exercise routes directly. Operation summaries come from controller decorators; the schemas come from `class-validator`-style metadata where present, but the source of truth for inputs is the Zod schemas in `packages/shared`.

---

## 3. Database

### Schema

```
users
  id             uuid PK
  email          text UNIQUE NOT NULL
  name           text NOT NULL
  image          text NULL
  password_hash  text NULL                ◀── null for Google-only users
  google_sub     text UNIQUE NULL         ◀── null for credentials-only users
  created_at, updated_at  timestamptz

products
  id             uuid PK
  slug           text UNIQUE NOT NULL
  name, description, image_url
  created_at, updated_at  timestamptz

reviews
  id             uuid PK
  product_id     uuid → products.id  (CASCADE)
  user_id        uuid → users.id     (CASCADE)
  rating         smallint  CHECK (1..5)
  title          varchar(120)
  body           varchar(2000)
  created_at, updated_at  timestamptz
  deleted_at     timestamptz NULL          ◀── soft delete
```

### Indexes & constraints

```sql
-- Listing reviews for a product, newest-first, excluding soft-deleted rows.
CREATE INDEX reviews_product_created_idx
  ON reviews (product_id, created_at)
  WHERE deleted_at IS NULL;

-- "My reviews" view.
CREATE INDEX reviews_user_idx ON reviews (user_id);

-- One active review per (user, product). Soft-deleted rows do NOT block a new review,
-- which is exactly the behaviour we want — a user who deletes can leave a fresh review.
CREATE UNIQUE INDEX reviews_active_unique
  ON reviews (product_id, user_id)
  WHERE deleted_at IS NULL;

-- Rating bounds at the database, not just in app code.
ALTER TABLE reviews ADD CONSTRAINT reviews_rating_range
  CHECK (rating BETWEEN 1 AND 5);
```

**Why partial uniqueness instead of a service-layer check?** A unique index is one line of declarative SQL that the database enforces under any concurrent load, including racing inserts. A service-layer "first SELECT, then INSERT" check has a TOCTOU window. The partial-with-`WHERE deleted_at IS NULL` form is what lets soft delete and "one review" coexist.

### Aggregates view

```sql
CREATE VIEW product_rating_stats AS
SELECT product_id,
       AVG(rating)::numeric(3,2) AS avg_rating,
       COUNT(*)::int             AS review_count
FROM reviews
WHERE deleted_at IS NULL
GROUP BY product_id;
```

The product list/detail queries `LEFT JOIN` this view to get `avgRating` and `reviewCount` in a single round trip. Drizzle types the view, so the join is fully type-safe end-to-end.

The view is a **deliberate seam**: today it's computed on the fly. When traffic justifies it, swap to:

1. Denormalised `avg_rating` / `review_count` columns on `products`.
2. A worker (BullMQ on Redis) listening for `ReviewCreated/Updated/Deleted` events.
3. The worker recomputes and updates the row.

The API contract (`ProductSummary` DTO) doesn't change — only where the numbers come from changes.

---

## 4. Frontend (Next.js 14 App Router)

### Rendering strategy (per route, deliberate)

| Route | Strategy | Why |
|---|---|---|
| `/` | **SSG** (`force-static`) | Marketing copy, no per-user data. Build once, serve from CDN. |
| `/products` | **SSG with ISR** (`revalidate: 60`) | Catalog changes infrequently. Stale-while-revalidate gives cache-fast reads with eventual freshness. |
| `/products/[slug]` | **ISR** (`revalidate: 300`) + on-demand `revalidatePath` after a new review | Most reads hit the cache; new reviews invalidate the path explicitly. Hybrid time-based + event-based invalidation. |
| Reviews pages > 1 on product detail | **CSR via TanStack Query** | Avoid bloating SSR payload. First page server-rendered for SEO/LCP, subsequent pages client-fetched. |
| `/login`, `/register` | **CSR** client components | Form-heavy, interactive, no SEO value. |
| `/me`, `/me/reviews` | **SSR dynamic** (`force-dynamic`) | Per-user, auth-gated, must never be cached. |
| `/products/[slug]/review/new` | SSR dynamic + Server Action submit | Auth-gated; mutation goes through a Server Action that calls the API and triggers `revalidatePath` for the product page. |

### The `apiServerPublic` / `apiServer` split

Auth.js's `auth()` reads cookies. Reading cookies inside a Server Component opts the entire route into dynamic rendering — even if you exported `revalidate = 60`. Without intervention, every "ISR" claim above is aspirational.

The fix is a two-bucket fetcher:

```ts
// apps/web/src/lib/api-server.ts

export const apiServerPublic = {
  get: <T>(path, init) => fetch(path, { ...init }), // never reads cookies
};

export const apiServer = {
  get: <T>(path, init) => {
    const session = await auth();              // cookie read → forces dynamic
    return fetch(path, { headers: { Authorization: `Bearer ${session.apiToken}` } });
  },
  // post / patch / delete similarly
};
```

The public catalog routes use `apiServerPublic` with `next.revalidate`. The authenticated routes (`/me/*`, the review-new form fetch) use `apiServer` and accept dynamic rendering.

After this split, `next build` actually emits `/products` as `○ (Static)` instead of `ƒ (Dynamic)`, and `/products/[slug]` falls back to ISR-on-first-request rather than cookie-forced dynamic.

### Mutations

Mutations go through Server Actions:

```
ReviewForm (client)
   │ submit()
   ▼
submitReviewAction (server action, in 'use server' module)
   │ Zod validate
   │ apiServer.post('/products/:slug/reviews', body)  ◀── attaches Bearer JWT
   │ revalidatePath(`/products/:slug`)                ◀── busts ISR cache
   ▼
return { ok: true, review }
```

This pattern keeps the JWT on the server side (never exposed to the browser) and binds cache invalidation tightly to the mutation that requires it.

### State management

- **Server state** lives in Server Components (caches handle that) or in TanStack Query on the client (paginated reviews list).
- **Form state** is owned by `react-hook-form`, validated by `zodResolver` against the same `packages/shared` schema the server uses.
- **Auth state** is `useSession()` from `next-auth/react` for client components, `auth()` for server components.

There is no global Redux/Zustand store. Each piece of state lives where it belongs.

### Visual design (soft-modern)

The original UI used the default shadcn/Vercel grayscale (white + neutral + 6px corners). The current redesign moves to a **DTC / Glossier-adjacent** vibe — distinct from the framework's defaults but still minimal:

| Token | Value | Rationale |
|---|---|---|
| `--background` | `#FFF8F1` cream | Warmer than pure white; sets the boutique tone. |
| `--primary` | `#FF6B5B` coral | Single confident accent — stands in for the brand colour a real e-shop would have. |
| `--secondary` | `#FCEDE6` pale peach | Surface for inputs and quiet emphasis blocks. |
| `--accent` | `#EDE7F6` lavender | Info badges ("In stock", category chips). |
| `--ring` | coral | Focus rings match the primary brand. |
| `--radius` | `1rem` (16px) | Generous baseline; cards use `rounded-3xl` (24px), buttons `rounded-full`. |
| Typography | **Plus Jakarta Sans** via `next/font/google` | Friendly geometric sans, distinct from Inter/Geist. |
| Shadows | `shadow-soft = 0 8px 24px -8px rgba(42, 27, 20, 0.08)` | Warm-toned soft shadow, no harsh blacks. |

Concrete results:

- Buttons are pill-shaped with a coral primary and warm soft shadow that deepens on hover.
- Inputs/textareas are rounded-2xl with a pale-peach fill instead of white.
- Cards are rounded-3xl, no border, hover-lift via `translate-y-[-2px]`.
- Product thumbnails use deterministic pastel gradients (no real images yet) in `aspect-[4/5]` portrait — standard e-commerce framing.
- The landing page uses a blurred coral/peach gradient blob behind a large hero, with two soft-shadow cards below ("Shop the catalog", "Try the demo").
- Auth pages are centered cards with a coral→peach→lavender gradient strip on top.

Design tokens live in `apps/web/src/app/globals.css` as standard shadcn CSS variables, so the existing primitives in `apps/web/src/components/ui/` automatically pick up the new palette without touching their internals.

---

## 5. Decisions & trade-offs

### Stack choices

- **NestJS over bare Express.** Opinionated structure, DI, decorators integrate naturally with `@nestjs/swagger` and class-based pipes/guards. Worth the small bundle cost for the architectural clarity. *Trade-off:* slower cold start than a plain Express app. For an API of this scope, irrelevant; for a large monolith, the structure dividend compounds.

- **Drizzle over Prisma.** SQL-first, no codegen step, smaller runtime, type-safe joins on views. The `product_rating_stats` view is fully typed at compile time — Prisma can't represent that without `previewFeatures` and a wrapper. *Trade-off:* less ecosystem (no Studio GUI, fewer auto-generated mutations). Acceptable here.

- **REST + OpenAPI over GraphQL/tRPC.** The domain is CRUD-shaped and the assignment reviewer expects to inspect endpoints with curl + Swagger UI. tRPC was tempting (fully TS, no codegen, monorepo native), but REST is the better signal of senior backend hygiene and matches what most teams ship. *Trade-off:* type-safety across the boundary requires the Zod schemas in `packages/shared` to do the work that tRPC would do automatically.

- **Auth.js (NextAuth v5 beta) on Next.js, JWT validated by NestJS.** Keeps OAuth concerns on the frontend; API stays stateless. Password hashes live on the API side. *Trade-off:* v5 is still beta; we ran into a `signIn` type-portability issue in `next build` and had to add explicit `NextAuthResult` annotations. Worth it for the App Router-native API; the cost is low and isolated to `auth.ts`.

- **TanStack Query on the client** (paginated reviews) instead of always SSR-ing everything. Pagination beyond page 1 doesn't deserve a full server round-trip; client cache + background refetch is the right primitive.

- **react-hook-form + Zod resolver** instead of Server Actions for the form layer. The action runs on submit, but the validation happens client-side first via the same Zod schema the server uses. One source of truth.

### Schema choices

- **One review per (user, product) with soft delete + partial unique index.** Matches Amazon/Alza UX, keeps history honest, allows a deleted review to be replaced. The partial unique index `WHERE deleted_at IS NULL` is the single line of SQL that enforces this — far cleaner than a service-layer check and immune to race conditions.

- **`citext` for email — actually no.** Postgres `citext` would have been ideal for case-insensitive uniqueness on email, but it requires a `CREATE EXTENSION` step that bloats the bootstrap. The current schema uses plain `text` with `UNIQUE` — application-level lowercase normalisation would be the next step (currently the email is stored as-typed). Documented limitation; one of the deferred extension points.

- **On-the-fly aggregates via SQL view.** Simpler and always correct. The view boundary is a deliberate seam (see "Database → Aggregates view" above) for swapping to event-driven aggregates later.

- **argon2id for password hashing.** Modern default — better resistance to GPU attacks than bcrypt. Deliberately on the API side so credential material never lands in Next.js storage.

### Boundary choices

- **`packages/shared` as the type seam.** Shared Zod schemas eliminate the "did the form forget to validate the maximum length?" class of bugs. *Trade-off:* every change to a DTO ripples through the build of both apps. Worth it.

- **Internal API endpoints (`x-internal-secret` guard).** `/auth/register` and friends are deliberately not exposed to the public internet. Auth.js calls them with the shared secret; an attacker would have to compromise the deployment to reach them. *Trade-off:* no client-side registration via direct API call — but that's the intended UX anyway.

- **HS256 (symmetric) JWT.** Both processes belong to the same trust boundary; no third party verifies the token. Asymmetric keys (RS256) would be necessary if mobile clients or partners signed independently. They don't, so HS256 is correct.

- **Split server fetcher (`apiServerPublic` vs `apiServer`).** Auth.js `auth()` reads cookies, which forces any route that calls it into dynamic rendering. To preserve real ISR on the public catalog, the public fetcher doesn't touch cookies. Without this split, the rendering-strategy table above would be aspirational.

### Deployment choices

- **Docker Compose as the entry point.** The assignment says "easy to set up", and `docker compose up --build` is the lowest-friction setup for a reviewer. Production-style multi-stage builds for both apps; the API image runs migrations on startup so the first boot is self-healing.

- **Next.js standalone output.** `output: 'standalone'` produces a minimal runtime in the web image, dropping the dependency footprint by ~60%.

- **No Nginx/reverse proxy in compose.** The two services are exposed directly on `:3000` and `:3001`. In a real deployment you'd terminate TLS at a load balancer; for a homework project, surfacing the API on its own port is the more legible setup (a reviewer can curl `:3001/api/docs-json` directly).

### Process choices

- **Conventional Commits, single-sentence, no co-author trailers.** Clean, scannable history. Each commit corresponds to one logical step from the implementation plan.

- **TDD on the three core services (auth, products, reviews) with in-memory fakes.** The repository interface lets the service be tested without Postgres. The Drizzle implementation is exercised end-to-end via the API e2e suite, which uses a real Postgres service container in CI.

- **Two-stage testing pyramid.**
  1. Unit tests on services with in-memory fakes — fast, deterministic.
  2. API e2e via supertest against the real Postgres — covers integration concerns.
  3. Playwright smoke against the full stack — covers the whole register → login → review path. Verifies that Auth.js, the JWT, the API, and the SQL constraint all line up.

- **GitHub Actions CI on every PR + push to main.** Single workflow: install → typecheck → lint → migrate → seed → API unit → API e2e (Postgres service container) → web build → Playwright smoke. The full test ladder runs on every change.

---

## 6. Extension points (deliberately deferred)

Each of these is documented here so a future maintainer knows where the seams are.

| Extension | Where it plugs in | Effort |
|---|---|---|
| **Redis cache** in front of `GET /products` and `GET /products/:slug` | `ProductsService` decorator or NestJS interceptor | low |
| **BullMQ + Redis** for async aggregate recomputation | New `events` module emitting on review CRUD; worker process replaces the SQL view | medium |
| **Image uploads** (S3-compatible) for products and reviews | New `media` module with presigned-URL endpoint; web side uploads directly | medium |
| **Helpful-votes** with sort-by-helpful | New `review_votes` table; aggregate column on `reviews` | low |
| **Moderation** (admin-only flag/delete routes) | New `flags` table; `Role` claim in JWT; admin route guard | medium |
| **Cursor pagination** for `/products/:slug/reviews` (currently `page`/`pageSize` capped at 50) | Replace offset/limit with `(created_at, id)` cursor; web side adapts query keys | low |
| **Refresh-token rotation** if API needs to outlive the 1-hour Auth.js session | New `/auth/refresh` endpoint, refresh token table, rotation logic | medium |
| **OpenTelemetry tracing** | NestJS interceptor, OTLP exporter to a collector | low |
| **`citext` extension** for case-insensitive email uniqueness | DB migration + drop the application-side normalisation | trivial |
| **Dark mode** (the palette already supports it; the toggle isn't wired) | Add a `theme-toggle.tsx` client component, persist to localStorage | trivial |
| **Real product images** | Replace the deterministic gradient blocks with `next/image` + uploaded URLs | trivial after media module |

---

## 7. Glossary of seams

These are the deliberate "lines" in the codebase where future change is expected:

1. **`ProductsRepository` / `ReviewsRepository` interfaces** — services depend on these, not on Drizzle. Easy to swap to Prisma, raw SQL, or a different DB.
2. **`product_rating_stats` view** — see "Aggregates view" above.
3. **`InternalAuthGuard`** — separates public from web-only endpoints. Same guard pattern can grow to per-role or per-scope guards.
4. **`apiServerPublic` / `apiServer` split** — separates cacheable from authed server-side fetches.
5. **`packages/shared` Zod schemas** — single source of truth for the shape of every cross-process payload.
6. **Server Actions (`server-actions/*.ts`)** — every client-side mutation goes through one of these. Adding new mutations means adding files here, not new client-side fetch calls.
