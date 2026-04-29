# Project: product-reviews

pnpm workspace monorepo.

## Layout

- `apps/api` — NestJS 10 API, Drizzle ORM, Postgres, Pino logging, JWT auth.
- `apps/web` — Next.js 14 (App Router) + NextAuth, React Query, Tailwind, Radix.
- `packages/shared` — shared Zod schemas / DTOs imported as `@app/shared`.

## Stack notes

- Node >= 20.11, pnpm 9.12, TypeScript 5.5.
- Postgres via `docker-compose.dev.yml`.
- Env loaded with Zod (`apps/api/src/config/env.ts`); invalid env throws at boot.
- Lint-staged runs prettier + eslint (max-warnings 0) on commit via husky.

## Common commands

Run from repo root unless noted.

- `pnpm dev` — runs all packages in parallel.
- `pnpm build` / `pnpm lint` / `pnpm typecheck` — recursive across workspace.
- `pnpm db:migrate` / `pnpm db:seed` — Drizzle migrations + seed.
- `pnpm --filter @app/api test` — API unit tests (Jest).
- `pnpm --filter @app/api test:e2e` — API e2e (Jest, runInBand).
- `pnpm --filter @app/web e2e` — Web smoke test (Playwright). Requires `pnpm --filter @app/web e2e:install` once.

## Devcontainer

When running inside the devcontainer (`DEVCONTAINER=true`), host services are reachable via `host.docker.internal`, not `localhost`. Postgres, the API (`:3001`), and the web (`:3000`) all need that hostname when accessed from inside the container.

The API e2e suite needs `DATABASE_URL=postgres://reviews:reviews@host.docker.internal:5432/reviews` in this case; the Playwright config picks up `WEB_URL=http://host.docker.internal:3000`.

## Conventions

- Conventional Commits, single-sentence subject, no `Co-Authored-By` trailer.
- Don't commit anything under `docs/superpowers/` or local plan/spec scratch files.
- README.md is a graded deliverable — keep design rationale and trade-offs there.
