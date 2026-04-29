# Architecture & Decision Log

This document explains the design of the Product Reviews system: how the pieces fit together, why each major choice was made, and the trade-offs accepted along the way. The README covers how to run the project; this file covers the reasoning behind it.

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

The shared Zod schemas are the load-bearing reason. A single `RegisterInput` schema simultaneously defines:

- the runtime validator on `apps/web` (react-hook-form `zodResolver`),
- the runtime validator on `apps/api` (NestJS `ZodValidationPipe`),
- the inferred TS type used in both controllers and form components.

A polyrepo would force one of three options: duplicate the schema (and watch the two copies drift), publish a versioned package (every DTO change becomes a release ceremony), or git-submodule a shared folder (the worst of both). At this scale none of those pay back. `pnpm` workspaces give per-app isolation — each app has its own `package.json`, its own Dockerfile, and can be deployed independently — without the friction of an npm registry. The monorepo is a tool for reducing coupling cost, not for fusing the apps together.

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

`@nestjs/swagger` mounts at `/api/docs` (UI) and `/api/docs-json` (raw spec). The Bearer scheme and the `x-internal-secret` API-key scheme are both declared so the spec is exercisable directly from the UI. Operation summaries come from controller decorators; input schemas point at the Zod definitions in `packages/shared`, which remain the single source of truth — the OpenAPI spec is a reflection of them, not a parallel description that can drift.

### Error handling philosophy

Every error-shaped response — validation failure, missing resource, auth rejection, internal exception — uses the same `{ error: { code, message, details? } }` envelope. The shape is deliberately uniform for two reasons:

1. The web side has exactly one branching point. `apiServer` parses the envelope into a typed `ApiError`, and every Server Action returns either `{ ok: true, ... }` or `{ ok: false, error }`. UI code never has to inspect HTTP status by hand.
2. The `code` is stable and machine-readable; `message` is human-readable and may change. Front-end logic keys off `code` (`VALIDATION_FAILED`, `INVALID_CREDENTIALS`, `NOT_FOUND`, …). Copy can evolve without breaking client behaviour.

Internal exceptions (anything not derived from `HttpException`) are caught by the global filter and surfaced as `INTERNAL_ERROR` with no leaked detail. The original error is logged with the request id so it can be traced from the response back to the log line.

### Observability

Logging uses `nestjs-pino`. Each request gets a request id (`x-request-id` if the client sends one, otherwise a UUID), and that id is attached to every log line emitted within the request scope. Local development uses `pino-pretty` for legible output; production uses raw JSON for ingestion by a log aggregator. `LOG_LEVEL` is environment-controlled; tests run with `silent` to keep CI output clean.

This is the minimum viable observability story. The deferred extension (OpenTelemetry tracing, see §6) is a NestJS interceptor away — the request-id correlation already gives a thread to pull on when something goes wrong.

### Security model

The controls and where each one lives:

| Control             | Layer                       | Notes                                                                                                                             |
| ------------------- | --------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| Password hashing    | API (`AuthService`)         | argon2id, parameters tunable per deploy. Hash never leaves the API.                                                               |
| JWT issuance        | API                         | HS256 signed with `JWT_SECRET`. Contains `sub` (user id) and `email`; no roles yet.                                               |
| JWT validation      | API (`JwtAuthGuard`)        | Default-on guard; `@Public()` opts a route out.                                                                                   |
| Internal endpoints  | API (`InternalAuthGuard`)   | `/auth/*` requires `x-internal-secret` matching `INTERNAL_API_SECRET`. Not callable from the public internet by design.           |
| CORS                | API                         | Allowed origin = the web origin only. No wildcard.                                                                                |
| Rate limiting       | —                           | Deferred. Argon2id at the credential boundary already throttles brute force; a `@nestjs/throttler` guard is the planned addition. |
| Session cookies     | Web (Auth.js)               | HttpOnly, SameSite=Lax, Secure in production. Session contains the API JWT for forwarding.                                        |
| Server-only fetcher | Web (`api-server.ts`)       | `'server-only'` import guard prevents it from being bundled into client code.                                                     |
| Input validation    | Both                        | Same Zod schema on both sides. The API rejects with `VALIDATION_FAILED` even if the client somehow skips its own check.           |
| Error masking       | API (`HttpExceptionFilter`) | Internal exceptions surface as `INTERNAL_ERROR`; details land in the logs, not the response.                                      |

The trust boundary is the deployment: `JWT_SECRET` and `INTERNAL_API_SECRET` are shared between the two processes. Anyone inside that boundary is implicitly trusted; anyone outside it must come through `JwtAuthGuard`. Asymmetric keys (RS256) would be necessary if a third party — a mobile app with its own signing key, a partner backend — needed to verify or issue tokens. None do, so symmetric is the right primitive.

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

| Route                               | Strategy                                                                    | Why                                                                                                                      |
| ----------------------------------- | --------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| `/`                                 | **SSG** (`force-static`)                                                    | Marketing copy, no per-user data. Build once, serve from CDN.                                                            |
| `/products`                         | **SSG with ISR** (`revalidate: 60`)                                         | Catalog changes infrequently. Stale-while-revalidate gives cache-fast reads with eventual freshness.                     |
| `/products/[slug]`                  | **ISR** (`revalidate: 300`) + on-demand `revalidatePath` after a new review | Most reads hit the cache; new reviews invalidate the path explicitly. Hybrid time-based + event-based invalidation.      |
| Reviews pages > 1 on product detail | **CSR via TanStack Query**                                                  | Avoid bloating SSR payload. First page server-rendered for SEO/LCP, subsequent pages client-fetched.                     |
| `/login`, `/register`               | **CSR** client components                                                   | Form-heavy, interactive, no SEO value.                                                                                   |
| `/me`, `/me/reviews`                | **SSR dynamic** (`force-dynamic`)                                           | Per-user, auth-gated, must never be cached.                                                                              |
| `/products/[slug]/review/new`       | SSR dynamic + Server Action submit                                          | Auth-gated; mutation goes through a Server Action that calls the API and triggers `revalidatePath` for the product page. |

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
    const session = await auth(); // cookie read → forces dynamic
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

| Token          | Value                                                  | Rationale                                                                          |
| -------------- | ------------------------------------------------------ | ---------------------------------------------------------------------------------- |
| `--background` | `#FFF8F1` cream                                        | Warmer than pure white; sets the boutique tone.                                    |
| `--primary`    | `#FF6B5B` coral                                        | Single confident accent — stands in for the brand colour a real e-shop would have. |
| `--secondary`  | `#FCEDE6` pale peach                                   | Surface for inputs and quiet emphasis blocks.                                      |
| `--accent`     | `#EDE7F6` lavender                                     | Info badges ("In stock", category chips).                                          |
| `--ring`       | coral                                                  | Focus rings match the primary brand.                                               |
| `--radius`     | `1rem` (16px)                                          | Generous baseline; cards use `rounded-3xl` (24px), buttons `rounded-full`.         |
| Typography     | **Plus Jakarta Sans** via `next/font/google`           | Friendly geometric sans, distinct from Inter/Geist.                                |
| Shadows        | `shadow-soft = 0 8px 24px -8px rgba(42, 27, 20, 0.08)` | Warm-toned soft shadow, no harsh blacks.                                           |

Concrete results:

- Buttons are pill-shaped with a coral primary and warm soft shadow that deepens on hover.
- Inputs/textareas are rounded-2xl with a pale-peach fill instead of white.
- Cards are rounded-3xl, no border, hover-lift via `translate-y-[-2px]`.
- Product thumbnails use deterministic pastel gradients (no real images yet) in `aspect-[4/5]` portrait — standard e-commerce framing.
- The landing page uses a blurred coral/peach gradient blob behind a large hero, with two soft-shadow cards below ("Shop the catalog", "Try the demo").
- Auth pages are centered cards with a coral→peach→lavender gradient strip on top.

Design tokens live in `apps/web/src/app/globals.css` as standard shadcn CSS variables, so the existing primitives in `apps/web/src/components/ui/` automatically pick up the new palette without touching their internals.

### End-to-end request walkthrough

A worked example of "user submits a review" — every layer is deliberate and the choices in earlier sections compose into a single path.

```
1. Client form submit
   ReviewForm (RHF) → zodResolver(CreateReviewInput) validates locally
   ↓
2. Server Action (apps/web/src/lib/server-actions/reviews.ts)
   'use server' → re-validates with the same CreateReviewInput schema
   ↓
3. Authed server fetcher
   apiServer.post('/products/:slug/reviews', body)
   → reads session cookie via auth()
   → attaches Authorization: Bearer <jwt>
   ↓
4. NestJS controller
   POST /products/:slug/reviews
   → APP_GUARD (JwtAuthGuard) decodes JWT, sets req.user
   → ZodValidationPipe(CreateReviewInput) re-validates the body
   → ReviewsController.create(user, slug, body)
   ↓
5. Service + repository
   ReviewsService.create() → ReviewsRepository.insert()
   → Drizzle INSERT; partial unique index enforces "one active review per user/product"
   → on conflict, repository surfaces a typed error
   ↓
6. Response
   { id, rating, title, body, createdAt, updatedAt }
   ↓
7. Cache invalidation
   Server Action returns ok → revalidatePath(`/products/:slug`)
   → next request to that route regenerates the ISR snapshot with the new review
   ↓
8. UI update
   Server Action result → toast + window.location to /products/:slug
   → product page renders fresh, including the new review
```

The same `CreateReviewInput` schema runs at step 1, step 2, and step 4. The same `ApiError` envelope handles failures at every step. The unique-index constraint at step 5 is the only place that can race, and it can't lose. ISR invalidation at step 7 keeps the public catalog page fresh for the next reader without a full server-side render on every request.

---

## 5. Decisions & trade-offs

### Stack choices

- **NestJS over bare Express.** Bare Express requires inventing project conventions — folder layout, DI, validation pipeline, error envelope, OpenAPI wiring — every time. NestJS supplies all of that as a coherent default, and the decorator-driven controller model integrates directly with `@nestjs/swagger` so the OpenAPI spec stays in sync with the code without a parallel description file. The cost is a heavier runtime and a stricter mental model. For an API of this size that cost is invisible; what we get back is that adding a new module (route + service + repo + tests) is a five-minute, mechanical operation.

- **Drizzle over Prisma.** Drizzle is SQL-first: the schema is TypeScript that mirrors SQL, queries compose like SQL, and there is no codegen step blocking the build. The decisive feature here is that views are first-class — `product_rating_stats` is typed end-to-end, so a `LEFT JOIN` against it returns `avg_rating: number | null` and `review_count: number | null` without any wrapper. Prisma cannot model views as native types; you'd have to fall back to `$queryRaw` and lose the type safety. _Trade-off:_ fewer batteries — no Studio GUI, no scaffolded migrations from a single source of truth. Acceptable for a schema with three tables and one view.

- **REST + OpenAPI over GraphQL/tRPC.** The domain is CRUD-shaped, the endpoints map cleanly to HTTP verbs, and OpenAPI gives a generated, browsable contract that any HTTP client can consume. tRPC was considered (fully TS, no codegen, monorepo-native), but it ties both ends to a TypeScript runtime and trades away the language-agnostic contract OpenAPI provides. _Trade-off:_ type safety across the boundary is not automatic — the Zod schemas in `packages/shared` carry that responsibility instead, and the API and web side must both consume them.

- **Auth.js (NextAuth v5 beta) on Next.js, JWT validated by NestJS.** Authentication splits along the natural boundary: OAuth redirects, session cookies, and the user-facing sign-in pages live where the browser is (Next.js); password hashing and JWT issuance live where the database is (the API). The two sides communicate over a shared HS256 secret, so the API stays stateless and horizontally scalable — there is no session store to coordinate. _Trade-off:_ v5 is beta, and `next build` surfaces a `signIn` type-portability issue that requires explicit `NextAuthResult` annotations; the App Router-native API is worth it, and the workaround is a few lines isolated to `auth.ts`.

- **TanStack Query on the client** for paginated reviews. The first page is server-rendered for SEO and LCP, but subsequent pages don't justify a full server round-trip plus React tree re-render; a client cache with background refetch and stale-while-revalidate is exactly the shape paginated lists want. Using TanStack also gives request deduplication, optimistic updates, and a place to invalidate the cache after a mutation.

- **react-hook-form + Zod resolver** for forms. Validation runs client-side before the Server Action fires, using the same Zod schema the server enforces. The same schema means the same error messages, the same field constraints, and no chance of UI letting through input the API will reject. The Server Action is still the source of truth — the client validation is purely a UX shortcut.

### Schema choices

- **One review per (user, product) with soft delete + partial unique index.** This matches the UX expectation of consumer review sites: you can have one live opinion per product, you can change it, you can delete it and write a new one, but you can't spam. The partial unique index `WHERE deleted_at IS NULL` makes the database the single enforcer — soft-deleted rows do not block a fresh review, and concurrent inserts cannot race past the constraint. A service-layer "check then insert" would have a TOCTOU window even under serial reads; the index closes it for free.

- **`citext` for email — actually no.** Postgres `citext` would be the ideal type for case-insensitive uniqueness on email, but it requires `CREATE EXTENSION citext` in a separate migration, which adds a privileged-DDL step to bootstrap. The current schema stores email as plain `text` with a `UNIQUE` index; application-level lowercase normalisation on input is the planned follow-up. Documented as a deferred extension point — the migration to `citext` is mechanical when it happens.

- **On-the-fly aggregates via SQL view.** Computing `avg_rating` and `review_count` from the source rows on every read is always correct and impossible to drift from the truth. At the current scale this is also fast — the partial index on `(product_id, created_at) WHERE deleted_at IS NULL` covers the aggregate query. The cost is paying for the aggregation on each read; when traffic grows past that break-even, the view becomes a denormalised column updated by a worker, and the API contract (`ProductSummary`) does not change. This is a deliberately reversible decision.

- **argon2id for password hashing.** Memory-hard and tunable, with much better GPU/ASIC resistance than bcrypt and a saner default cost calibration than scrypt. Hashing happens on the API side so the password material never crosses into Next.js storage and the parameters can be re-tuned by deploying just the API.

### Boundary choices

- **`packages/shared` as the type seam.** Shared Zod schemas eliminate the "did the form forget to validate the maximum length?" class of bugs. _Trade-off:_ every change to a DTO ripples through the build of both apps. Worth it.

- **Internal API endpoints (`x-internal-secret` guard).** `/auth/register` and friends are deliberately not exposed to the public internet. Auth.js calls them with the shared secret; an attacker would have to compromise the deployment to reach them. _Trade-off:_ no client-side registration via direct API call — but that's the intended UX anyway.

- **HS256 (symmetric) JWT.** Both processes belong to the same trust boundary; no third party verifies the token. Asymmetric keys (RS256) would be necessary if mobile clients or partners signed independently. They don't, so HS256 is correct.

- **Split server fetcher (`apiServerPublic` vs `apiServer`).** Auth.js `auth()` reads cookies, which forces any route that calls it into dynamic rendering. To preserve real ISR on the public catalog, the public fetcher doesn't touch cookies. Without this split, the rendering-strategy table above would be aspirational.

### Deployment choices

- **Docker Compose as the entry point.** `docker compose up --build` brings up Postgres, the API, and the web app with one command and no host-side toolchain assumptions. Both apps use production-style multi-stage builds; the API image runs migrations on startup so the first boot is self-healing.

- **Next.js standalone output.** `output: 'standalone'` produces a minimal runtime in the web image, dropping the dependency footprint by ~60% and trimming cold-start time.

- **No reverse proxy in compose.** The two services are exposed directly on `:3000` and `:3001`. In a real deployment TLS would terminate at a load balancer and both services would sit behind it; surfacing the API on its own port keeps the topology obvious and makes `:3001/api/docs-json` directly inspectable during development.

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

| Extension                                                                                      | Where it plugs in                                                                 | Effort                     |
| ---------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------- | -------------------------- |
| **BullMQ + Redis** for async aggregate recomputation                                           | New `events` module emitting on review CRUD; worker process replaces the SQL view | medium                     |
| **Image uploads** (S3-compatible) for products and reviews                                     | New `media` module with presigned-URL endpoint; web side uploads directly         | medium                     |
| **Helpful-votes** with sort-by-helpful                                                         | New `review_votes` table; aggregate column on `reviews`                           | low                        |
| **Moderation** (admin-only flag/delete routes)                                                 | New `flags` table; `Role` claim in JWT; admin route guard                         | medium                     |
| **Cursor pagination** for `/products/:slug/reviews` (currently `page`/`pageSize` capped at 50) | Replace offset/limit with `(created_at, id)` cursor; web side adapts query keys   | low                        |
| **`citext` extension** for case-insensitive email uniqueness                                   | DB migration + drop the application-side normalisation                            | trivial                    |
| **Dark mode** (the palette already supports it; the toggle isn't wired)                        | Add a `theme-toggle.tsx` client component, persist to localStorage                | trivial                    |
| **Real product images**                                                                        | Replace the deterministic gradient blocks with `next/image` + uploaded URLs       | trivial after media module |

> Operational concerns — refresh-token rotation, OpenTelemetry, Redis-backed caching, observability, deployment topology — live in §8 "Production hardening" rather than here. This list is for product features that aren't built yet; §8 is for operating what is built.

---

## 7. Glossary of seams

These are the deliberate "lines" in the codebase where future change is expected:

1. **`ProductsRepository` / `ReviewsRepository` interfaces** — services depend on these, not on Drizzle. Easy to swap to Prisma, raw SQL, or a different DB.
2. **`product_rating_stats` view** — see "Aggregates view" above.
3. **`InternalAuthGuard`** — separates public from web-only endpoints. Same guard pattern can grow to per-role or per-scope guards.
4. **`apiServerPublic` / `apiServer` split** — separates cacheable from authed server-side fetches.
5. **`packages/shared` Zod schemas** — single source of truth for the shape of every cross-process payload.
6. **Server Actions (`server-actions/*.ts`)** — every client-side mutation goes through one of these. Adding new mutations means adding files here, not new client-side fetch calls.

---

## 8. Production hardening

**Deployment.** Ladder by scale: single VM + Compose + Caddy/nginx for TLS → managed container platform (Fly.io, Cloud Run, App Runner, Render) with managed Postgres → Kubernetes (EKS/GKE/AKS) once shared platform infra (ingress, secrets, observability) amortises across ≥5 services. K8s shape: one `Deployment` per app (`replicas ≥ 2`, HPA on CPU + p95 latency), `ClusterIP` Service, single `Ingress`/`Gateway` terminating TLS via cert-manager. Postgres stays out of cluster (RDS, Cloud SQL, Neon). Migrations run as a pre-deploy `Job` (Helm `hook: pre-upgrade`), never on container start — concurrent boots race.

**Container images.** Multi-stage, distroless or `node:20-slim` final stage, non-root user, base image pinned by digest. `pnpm deploy` for the API to drop dev deps. Trivy/Grype scan in CI; cosign sign + admission-controller verify (Kyverno/policy-controller); Syft SBOM attached.

**Secrets & config.** No secrets in git. External Secrets Operator syncing from AWS Secrets Manager / GCP Secret Manager / Vault into K8s `Secret`s. Rotate `JWT_SECRET` and `INTERNAL_API_SECRET` on schedule; needs a `previousSecret` overlap window during JWT rotation (not yet implemented). Per-env `values-{staging,production}.yaml`. `CORS_ORIGIN` is the exact production web origin only.

**Database.** Managed Postgres + PgBouncer in transaction-pooling mode (per-replica `pg.Pool` × HPA replicas blows past Postgres's ~500-conn ceiling without it). Read replicas via a separate `DATABASE_URL_RO` for `apiServerPublic` reads when traffic justifies. Daily full + 7-day PITR; restoration tested quarterly. Migrations forward-compatible with the previous app version (additive columns, two-phase deploy for renames). Hot-table changes split: nullable column → batched backfill → constraint, indexes built `CONCURRENTLY`.

**Networking & TLS.** TLS terminated at ingress (cert-manager + Let's Encrypt, or ACM). HSTS, X-Content-Type-Options, Referrer-Policy, Permissions-Policy headers at the ingress. CSP with `script-src 'self' 'nonce-...'` (Next.js nonce support). Edge rate limiting (Cloudflare/WAF) on the public surface; in-app `@nestjs/throttler` on `/auth/verify-credentials`. Drop the dev `localhost:3000` from the production CORS allowlist.

**Auth hardening.** Drop access-token TTL to ~15 min and add a `refresh_tokens` table (one row per device, revocable) with `/auth/refresh`. RS256/EdDSA + JWKS endpoint when a non-trusted verifier appears (mobile, partner). Account lockout / progressive delay on credential failure; captcha after N failures. TOTP for MFA (passkeys/WebAuthn as the modern default). Email verification + password-reset flows (single-use signed tokens) — both currently absent.

**Observability.** Pino JSON → Loki/Datadog/CloudWatch; propagate `X-Request-Id` end-to-end. `prom-client` `/metrics` on both apps for the four golden signals plus DB pool saturation and event-loop lag. OTel via NestJS interceptor + `@vercel/otel` on the web; trace context end-to-end. Alert on SLO burn rate, not raw latency thresholds. Append-only audit log for login success/failure, password change, role grant — separate retention.

**Resilience.** Add `@Public()` `/healthz` (process) and `/readyz` (DB pool) for K8s liveness/readiness probes — currently absent. `enableShutdownHooks()` + `terminationGracePeriodSeconds: 30` for graceful shutdown. Connection pool: `max × replicas ≤ PgBouncer pool size`. `AbortController` with 5s timeout on `apiServer` fetches; `opossum` circuit breaker if the API gets flaky. Idempotency-key header on retry-able POSTs (review submit relies on the partial unique index today, which only covers the one case).

**Performance & caching.** CDN (Cloudflare/Fastly/CloudFront) in front of the web app — `Cache-Control` honouring Next.js `revalidate`. Redis-backed shared ISR cache (`next.config.js` `cacheHandler`) so multi-replica web tier shares snapshots. `next/image` + image-transform CDN (Cloudflare Images, imgix). `pg_stat_statements` plus a slow-query threshold in logs to catch N+1 regressions and the `product_rating_stats` view's hot-spot moment.

**CI/CD.** Trunk-based, short-lived branches. Build once, tag `:sha-<commit>`, push to registry; staging and prod pull the same digest — never rebuild for prod. Merge to `main` → auto-deploy to staging. Production promotion is a manual gate that pins the staging-tested digest. Migration `Job` runs and must succeed before the app rollout starts; failure rolls back. Canary/blue-green via Argo Rollouts or Flagger with automated analysis on error rate + latency. Renovate weekly; auto-merge dev-dep patches. Gitleaks + Semgrep/CodeQL on every PR.

**Data protection.** PII inventory documented (email, name, image URL, password hash). Right-to-deletion = redact (`name` = "Deleted user", null `email`, keep review body) rather than the current FK cascade — cascade nukes useful catalog content. `/me/export` endpoint returning user data as JSON. Cookie consent banner for EU (session cookies exempt as strictly necessary). DB connections use `sslmode=require`; managed Postgres handles at-rest encryption.

**Backup & DR.** RPO 5–15 min via Postgres PITR; RTO defined and rehearsed before incident. At least one off-region backup copy. Quarterly game-day restoration drill — the first time you restore should never be during an outage.

**Cost & capacity.** Cloud-bill anomaly alerts per environment. HPA bounds: `minReplicas ≥ 2` for HA, `maxReplicas` capped to what Postgres/PgBouncer can sustain. `requests = p95 observed`, `limits = 2× requests` as the starting heuristic; iterate from Prometheus data.
