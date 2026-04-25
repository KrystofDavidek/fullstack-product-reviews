# Product Reviews

A small Amazon-style product reviews system: NestJS REST API, Next.js 14 App Router web, PostgreSQL with Drizzle, Auth.js (Google + email/password), TanStack Query on the client.

## Quickstart

Prereqs: Docker, Docker Compose, pnpm 9, Node 20.

```bash
cp apps/api/.env.example apps/api/.env
cp apps/web/.env.example apps/web/.env
docker compose up --build
```

- Web: http://localhost:3000
- API: http://localhost:3001
- API docs (Swagger UI): http://localhost:3001/api/docs

Seeded users (password `password1`):
- alice@example.com (credentials only)
- bob@example.com (Google demo, sub `google-bob`)
- carol@example.com (both credentials and Google)

## Development mode

For an iterative dev loop with watch-mode reloads on both API and web:

```bash
# 1. Start Postgres only (dev compose just runs Postgres, leaves api/web to pnpm)
docker compose -f docker-compose.dev.yml up -d
# or run your own Postgres on :5432 with creds reviews/reviews/reviews

# 2. Install + build the shared package once
pnpm install
pnpm --filter @app/shared build

# 3. Set up env files
cp apps/api/.env.example apps/api/.env
cp apps/web/.env.example apps/web/.env.local

# 4. Initialise the DB
pnpm --filter @app/api db:migrate
pnpm --filter @app/api db:seed

# 5. Run API + web in parallel watch mode
pnpm dev
```

- API hot-reloads on `apps/api/src/**` via `nest start --watch`.
- Web hot-reloads on `apps/web/src/**` via `next dev`.
- After changing `packages/shared/**`, re-run `pnpm --filter @app/shared build` (the shared package is consumed via its `dist/` artifacts on the API side).

Single-workspace dev:

```bash
pnpm --filter @app/api dev    # API only on :3001
pnpm --filter @app/web dev    # Web only on :3000
```

Useful dev commands:

```bash
pnpm typecheck                                 # all workspaces
pnpm --filter @app/api test                    # API unit tests (in-memory)
pnpm --filter @app/api test:e2e                # API e2e (needs Postgres)
pnpm --filter @app/web e2e:install             # one-time Playwright browser install
pnpm --filter @app/web e2e                     # smoke test (needs API + web running)
```

You'll need a `docker-compose.dev.yml` with just Postgres for step 1; if it isn't checked in yet, the equivalent one-liner is:

```bash
docker run --rm -d --name pg-reviews -p 5432:5432 \
  -e POSTGRES_USER=reviews -e POSTGRES_PASSWORD=reviews -e POSTGRES_DB=reviews \
  postgres:16-alpine
```

## Architecture

```
[ Browser ]
    │  http
    ▼
[ Next.js App Router ─ port 3000 ]
    │   - Auth.js v5 (Google + Credentials)
    │   - Server Components, ISR, Server Actions
    │   - TanStack Query on client
    │  http (Bearer JWT)
    ▼
[ NestJS API ─ port 3001 ]
    │   - Passport JWT + InternalAuthGuard
    │   - Drizzle ORM, Zod validation pipe
    │   - Swagger at /api/docs
    ▼
[ PostgreSQL 16 ]
```

- `packages/shared` exports Zod schemas consumed by both ends — **single source of truth for DTOs**. Same schema validates a form on the client, the request body on the server, and types the API response everywhere.
- Auth.js (on Next.js) signs an HS256 JWT with `JWT_SECRET`. NestJS validates that same secret via Passport JWT. The session JWT carries an `apiToken` field; the server-side and browser-side fetchers attach it as `Authorization: Bearer …`.
- `/auth/*` API endpoints are **internal**: protected by `x-internal-secret` header so only Next.js can call them. Password hashes (argon2id) live on the API side; Next.js never sees them.

## Rendering strategy (per route, deliberate)

| Route | Strategy | Reason |
|---|---|---|
| `/` | SSG (`force-static`) | Marketing copy, no per-user data. Build once. |
| `/products` | **SSG with ISR** (`revalidate: 60` via public fetcher) | Catalog changes infrequently. SWR cache wins on perf with eventual freshness. |
| `/products/[slug]` | **ISR** (`revalidate: 300`) + on-demand `revalidatePath` after a new review | Most reads hit the cache; new reviews invalidate the path explicitly. Hybrid time-based + event-based invalidation. |
| Reviews pages > 1 on product detail | **CSR** via TanStack Query | Avoid bloating SSR payload. First page server-rendered for SEO/LCP, subsequent pages client-fetched. |
| `/login`, `/register` | CSR client components | Form-heavy, interactive, no SEO value. |
| `/me`, `/me/reviews` | **SSR dynamic** (`force-dynamic`) | Per-user, auth-gated, must never be cached. |
| `/products/[slug]/review/new` | SSR dynamic + Server Action submit | Auth-gated; mutation goes through a Server Action that calls the API and triggers `revalidatePath` for the product page. |

To make ISR actually work for the public catalog routes, the server-side API client is split into `apiServerPublic` (no cookie reads, cacheable) and `apiServer` (reads the session, becomes dynamic). Auth-gated pages use the latter.

## Decisions & trade-offs

- **NestJS over bare Express.** Opinionated structure, DI, decorators integrate naturally with `@nestjs/swagger` and class-based pipes/guards. Worth the small bundle cost for the architectural clarity.
- **Drizzle over Prisma.** SQL-first, no codegen step, smaller runtime, type-safe joins on views (the `product_rating_stats` view is fully typed). Fits this codebase size; Prisma's strengths show up at higher scale.
- **REST + OpenAPI over GraphQL/tRPC.** The domain is CRUD-shaped and the assignment reviewer expects to inspect endpoints with curl + Swagger UI. tRPC was tempting (fully TS, no codegen), but REST is the better signal of senior backend hygiene.
- **Auth.js on Next.js, JWT validated by NestJS.** Keeps OAuth concerns on the frontend; API stays stateless. Password hashes live on the API side, never in Next.js. The JWT is signed with a secret shared between the two — symmetric HS256 is sufficient since both processes belong to the same trust boundary.
- **One review per (user, product) with soft delete + partial unique index.** Matches Amazon/Alza UX, keeps history honest, allows a user who deletes their review to leave a new one. The partial unique index `WHERE deleted_at IS NULL` is the single line of SQL that enforces this — far cleaner than a service-layer check.
- **On-the-fly aggregates via SQL view.** Simpler and always correct. The view boundary is a deliberate seam: swapping to event-driven aggregates later (Redis + BullMQ, recompute on `ReviewCreated/Updated/Deleted`) won't change the API contract — the columns just stop coming from the view and start coming from the products table.
- **argon2id for password hashing.** Modern default, deliberately on the API side so credential material never lands in Next.js storage.
- **Split server fetcher (`apiServerPublic` vs `apiServer`).** Auth.js `auth()` reads cookies, which forces any route that calls it into dynamic rendering. To preserve real ISR on the public catalog, the public fetcher doesn't touch cookies. Without this split, the rendering-strategy table would be aspirational — with it, `/products` actually renders statically.
- **Docker Compose as the entry point.** The assignment says "easy to set up", and `docker compose up --build` is the lowest-friction setup for a reviewer. Production-style multi-stage builds for both apps; the API image runs migrations on startup so the first boot is self-healing.
- **Conventional Commits.** Clean, scannable history; signals interest in process quality.

## Project layout

```
apps/api          NestJS REST API (controllers/services/repositories per module)
apps/web          Next.js 14 App Router + Tailwind + shadcn config
packages/shared   Zod schemas + inferred TS DTOs
docker-compose.yml
.github/workflows/ci.yml
```

## Scripts

| Command | Purpose |
|---|---|
| `pnpm dev` | Run API + web in watch mode (parallel) |
| `pnpm build` | Build all workspaces |
| `pnpm typecheck` | Typecheck everything |
| `pnpm lint` | Lint everything |
| `pnpm test` | Unit tests across workspaces |
| `pnpm --filter @app/api test:e2e` | API e2e tests (needs Postgres) |
| `pnpm --filter @app/web e2e` | Playwright smoke (needs full stack) |
| `pnpm db:migrate` | Apply Drizzle migrations |
| `pnpm db:seed` | Seed demo data |

## Quality gates

- ESLint + Prettier shared config at the root.
- Husky pre-commit runs `lint-staged` (prettier + eslint) on changed TS files.
- GitHub Actions CI: install → shared build → typecheck → lint → migrate → seed → API unit → API e2e (Postgres service container) → web build → Playwright smoke.

## Extension points (deliberately deferred)

- Redis cache in front of `GET /products` and `GET /products/:slug`.
- BullMQ + Redis for async aggregate recomputation, with `ReviewCreated` / `ReviewUpdated` / `ReviewDeleted` events. The SQL view today gives way to denormalised columns updated by a worker.
- Image uploads (S3-compatible) for product and review images.
- Helpful-votes table + sort-by-helpful.
- Admin moderation: flags table, admin-only routes guarded by a role claim in the JWT.
- Cursor-based pagination for `/products/:slug/reviews` (currently `page`/`pageSize` capped at 50).
- Refresh-token rotation if the API needs to outlive a 1-hour Auth.js session.
