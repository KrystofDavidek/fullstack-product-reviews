# Product Reviews

A small Amazon-style product reviews system: NestJS REST API, Next.js 14 App Router web, PostgreSQL with Drizzle, Auth.js (Google + email/password), TanStack Query on the client.

For the full architecture write-up, design decisions, and trade-offs, see **[docs/architecture.md](./docs/architecture.md)**.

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

Iterative dev loop with watch-mode reloads on both API and web:

```bash
# 1. Start Postgres only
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

## Project layout

```
apps/api          NestJS REST API (controllers/services/repositories per module)
apps/web          Next.js 14 App Router + Tailwind + shadcn primitives
packages/shared   Zod schemas + inferred TS DTOs
docker-compose.yml         # full stack: postgres + api + web
docker-compose.dev.yml     # postgres only (for pnpm dev workflow)
.github/workflows/ci.yml
docs/architecture.md       # design rationale + trade-offs (start here)
```

## Scripts

| Command                              | Purpose                                    |
| ------------------------------------ | ------------------------------------------ |
| `pnpm dev`                           | Run API + web in watch mode (parallel)     |
| `pnpm build`                         | Build all workspaces                       |
| `pnpm typecheck`                     | Typecheck everything                       |
| `pnpm lint`                          | Lint everything                            |
| `pnpm test`                          | Unit tests across workspaces               |
| `pnpm --filter @app/api test:e2e`    | API e2e tests (needs Postgres)             |
| `pnpm --filter @app/web e2e:install` | One-time Playwright browser install        |
| `pnpm --filter @app/web e2e`         | Playwright smoke (needs API + web running) |
| `pnpm db:migrate`                    | Apply Drizzle migrations                   |
| `pnpm db:seed`                       | Seed demo data                             |

## Quality gates

- ESLint + Prettier shared config at the root.
- Husky pre-commit runs `lint-staged` (prettier + eslint) on changed TS files.
- GitHub Actions CI: install → shared build → typecheck → lint → migrate → seed → API unit → API e2e (Postgres service container) → web build → Playwright smoke.

## Further reading

- **[docs/architecture.md](./docs/architecture.md)** — system overview, module layout, rendering strategy, schema, decisions & trade-offs, extension points.
- Swagger UI at `http://localhost:3001/api/docs` once the API is running.
