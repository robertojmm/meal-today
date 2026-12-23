<h1 align="center">Meal today</h1>

<p align="center">Ideas to settle the daily question: what shall we eat today?</p>

## Features

Work in progress. The plan:

- **Your own recipe book.** Each user adds the dishes they cook, with their ingredients.
- **Swipe to decide.** The app suggests dishes one by one: keep one for today, skip it for today, or never see it again. Every gesture has a button too.
- **"I don't have it".** Mark an ingredient as missing, and every dish that needs it is skipped for today.
- **Variety.** What you ate in the last few days is less likely to come up again.
- **Works on the device first**, installable as an app, without an account. Accounts come later, to keep everything in sync across devices.
- **Spanish and English**, picked from the browser and changeable at any time.

## Stack

A pnpm monorepo in TypeScript, with two apps (`apps/api`, `apps/web`) and the libraries they share (`libs`).

### API

- **[NestJS](https://nestjs.com)** on Node.js, documented with Swagger. Requests and responses are described with **[TypeBox](https://github.com/sinclairzx81/typebox)** schemas, which validate requests and give their types.
- **Hexagonal architecture.** Each context is split into three libraries:
  - `domain`: entities, value objects and rules, with no framework at all.
  - `application`: use cases and queries, which only know ports such as the repository.
  - `infrastructure`: the adapters, such as the Kysely repositories, the HTTP controllers and the Nest module.
- **Unit of work** around the use cases that change several things, so that either all of them are saved or none is.
- **[PostgreSQL](https://www.postgresql.org)** through **[Kysely](https://kysely.dev)**, a type-safe query builder, with migrations that run on startup. Tests use **[PGlite](https://pglite.dev)**, an actual Postgres that lives in memory.
- **[Better Auth](https://www.better-auth.com)** for accounts and sessions, with username and password and a recovery code instead of an email.
- **Redis** for what has to be shared among serverless functions, such as rate limits.
- Structured logs with **pino**, with sensitive data redacted.

### Web

- **[React](https://react.dev) 19** with **[Vite](https://vite.dev)** and **[React Router](https://reactrouter.com)**.
- **[TanStack Query](https://tanstack.com/query)** for server state.
- **[Tailwind CSS](https://tailwindcss.com) 4** for styles.
- **Service worker** made by **[Workbox](https://developer.chrome.com/docs/workbox)** through **[vite-plugin-pwa](https://vite-pwa-org.netlify.app)**.
- **[i18next](https://www.i18next.com)** for translations.

The rules live in framework-free libraries, so that a native app can share them later.

### Tooling

- **pnpm** workspaces, with versions shared through a catalog.
- Tests with Node's own test runner (`node:test`), run through **tsx**.
- **[Biome](https://biomejs.dev)** to lint and format.
- **GitHub Actions** to check every push.
- **[Vercel](https://vercel.com)** hosts both apps.

## Running it

Requires Node.js 22.20.0 and pnpm 10.34.6.

```sh
pnpm install
```

Then run each of these in its own terminal, and open http://localhost:5173

```sh
pnpm start:db
pnpm start:api
pnpm start:web
```

### Checks

```sh
pnpm check
pnpm typecheck
pnpm test
```

## Admin account

In development, the admin account signs in with username `admin` and password `Admin1234!`.

In any other environment, its password is taken from the `ADMIN_PASSWORD` environment variable the first time the API starts. Without it, nobody can sign in as admin.

## API documentation (Swagger)

It is served by the API at http://localhost:3000/api/docs

## Database (Postgres)

`pnpm start:db` runs PGlite, which needs no installation, and keeps its data in `.pglite`. To use an actual Postgres instead, run `docker compose up -d db`. Both listen on port 5433, so only one can run at a time.

The settings for development are in `apps/api/.local.env`.

Migrations run when the API starts. To create one, run `pnpm --filter @meal-today/database migrate:make descriptive_name`, and list it in `libs/database/src/migrations/index.ts`.

## Redis

Its url is set in the `REDIS_URL` environment variable. Without it everything is kept in memory, which is enough for development but not for serverless functions.

To use an actual Redis in development, run `docker compose up -d redis` and set `REDIS_URL=redis://localhost:6379`.

## Versioning

Before every push, raise the minor version with `pnpm version:minor`. It updates every `package.json`, and the web shows it.

## Deployment (Vercel)

Every push to `main` deploys both the web and the API, as set in `vercel.json`.
