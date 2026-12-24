<p align="center">
  <img src="design/icon/app-icon-rounded.svg" alt="" width="110" />
</p>

<h1 align="center">Meal today</h1>

<p align="center">The daily question at home, settled: what shall we eat today? Lift the lid and the app suggests a dish from your own recipes, one by one, until one sounds right.</p>

<p align="center">
  <a href="https://github.com/robertojmm/meal-today/actions/workflows/ci.yml"><img src="https://github.com/robertojmm/meal-today/actions/workflows/ci.yml/badge.svg" alt="CI" /></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-blue" alt="MIT license" /></a>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white" alt="TypeScript" />
  <img src="https://img.shields.io/badge/React-149ECA?logo=react&logoColor=white" alt="React" />
  <img src="https://img.shields.io/badge/NestJS-E0234E?logo=nestjs&logoColor=white" alt="NestJS" />
  <img src="https://img.shields.io/badge/PostgreSQL-4169E1?logo=postgresql&logoColor=white" alt="PostgreSQL" />
  <img src="https://img.shields.io/badge/PWA-5A0FC8?logo=pwa&logoColor=white" alt="PWA" />
  <img src="https://img.shields.io/badge/Vercel-000000?logo=vercel&logoColor=white" alt="Vercel" />
</p>

<p align="center"><a href="https://meal-today-app.vercel.app"><b>Try it</b></a>: no account needed, everything works on your device from the first tap</p>

<table align="center">
  <tr>
    <td><img src="design/screenshots/en/home.webp" alt="The home screen: a serving cloche asking what shall we eat today" width="200" /></td>
    <td><img src="design/screenshots/en/ideas.webp" alt="An idea for today, lasagne, with its ingredients as magnets" width="200" /></td>
    <td><img src="design/screenshots/en/recipes.webp" alt="The recipes, pinned to the fridge door by kind of dish" width="200" /></td>
  </tr>
</table>

<table align="center">
  <tr>
    <td><img src="design/screenshots/en/shopping.webp" alt="The shopping list, with one thing already bought" width="200" /></td>
    <td><img src="design/screenshots/en/family.webp" alt="Opening a shared link: an invitation to the family of ana, luis and marta, with their faces" width="200" /></td>
  </tr>
</table>

## Contents

- [Highlights](#highlights)
- [Design decisions](#design-decisions)
- [Privacy and security](#privacy-and-security)
- [Features](#features)
- [Stack](#stack)
  - [API](#api)
  - [The deck of ideas](#the-deck-of-ideas)
  - [Synchronisation](#synchronisation)
  - [Families](#families)
  - [Web](#web)
  - [Tooling](#tooling)
- [Running it](#running-it)
  - [Checks](#checks)
- [Admin account](#admin-account)
- [API documentation (Swagger)](#api-documentation-swagger)
- [Database (Postgres)](#database-postgres)
- [Redis](#redis)
- [Versioning](#versioning)
- [Deployment (Vercel)](#deployment-vercel)

## Highlights

- **Device first, account optional.** The recipe book, the days and the shopping list live on the device, in IndexedDB, and every action works offline. An account only adds sync across devices and families.
- **Sync worked out from the aggregates.** The device never writes sync operations by hand: it [compares each aggregate before and after it is saved](libs/meals/sync/src/changes-between.ts) and turns every field that changed into a change stamped with a [hybrid logical clock](libs/meals/sync/src/hlc.ts). One code path covers every action, undo included, and [property-based tests](libs/meals/sync/src/settle.spec.ts) check that devices end up equal whatever the order, repetition or delay of the changes.
- **The same domain on both sides.** The rules live in [framework-free libraries](libs/meals/domain/src) used by the web and the API. The server [rebuilds each aggregate](libs/meals/application/src/services/check-change.ts) from its fields with a pushed change applied, and lets the domain judge it.
- **A seeded, weighted deck.** Ideas come from a [pure function](libs/meals/domain/src/services/suggestion-deck.ts) of the recipe book, the day, the history and a seed, so reopening the app deals the same order, and tests can check the exact deck.
- **Families with one source of truth.** People who live together share one set of fields. [Joining](libs/meals/application/src/use-cases/join-family.use-case.ts) merges two recipe books on the server as if another device had pushed, and [bans stay personal](libs/meals/sync/src/bans.ts) without the devices knowing families exist.
- **Hexagonal architecture with bounded contexts.** Meals and account each have a domain with no framework, use cases that only know ports, and adapters for Kysely and NestJS. Use cases that change several things run in a [unit of work](libs/kysely-unit-of-work/src).
- **Tested against a real Postgres.** 248 tests, with [PGlite](https://pglite.dev) running an actual Postgres in memory, so no Docker is needed. Migrations are tested on existing data, [up and down](libs/database/src/families-migration.spec.ts).

## Design decisions

- **The unit of sync is a field, not an operation.** A dish, a day and an item of the shopping list are described as fields, and a set, such as the dishes skipped today, is one field per element. Skipping on the phone and ticking off the list on the laptop never undo each other, and the outbox keeps only the latest change of each field, so it never grows past the size of the data, even offline for weeks.
- **Last writer wins, field by field.** Ordered by a hybrid logical clock, with the server rejecting a clock more than a minute ahead, so a phone with a wrong clock cannot win every conflict. The list of ingredients of a dish is one field: merging it item by item could bring back one removed on purpose.
- **Dishes with the same name become one.** Two devices offline, or two people joining a family, may both have "Tortilla". The server [merges them](libs/meals/sync/src/settle.ts) into the older one, joins their ingredients, keeps each person's ban and points the history to the dish that stays.
- **A catalogue to start, not a starter pack.** The first visit offers common dishes to tick, in the language of the app. Once picked they are yours, as if typed by hand: there is no shared catalogue to keep in step.
- **A craving filters, it does not weigh.** "I fancy something with cheese" keeps only the dishes with cheese, and says so when none is left: a salad after that would feel like the app did not listen.
- **No email.** Accounts need a username and a password. Whoever forgets the password signs in with a recovery code, of which only a fingerprint is kept.
- **Sounds made in the browser.** The puff and the little bell of the lid are [synthesised with Web Audio](apps/web/src/sound/lid-sound.ts) from noise and tones, so there are no audio files to download or license.

## Privacy and security

- Without an account, nothing leaves the device.
- The only cookie is the session one, and there are no analytics, fonts or anything else from third parties, so there is no cookie banner to show. The [About and privacy](apps/web/src/about/about-page.tsx) page says who is behind the app, what is kept and why, who processes it and for how long.
- Anyone can [download everything kept about them](apps/web/src/account/my-data.ts) as JSON from their account: the right of access and to portability.
- Signing out pushes what is waiting first, warns if something could not be sent, and then empties the device for whoever uses it next.
- A family link is a random UUID that lasts seven days, and making a new one ends the old one. Whoever opens it sees who is in the family before deciding to join.
- Within a family, only the name and the face of each member are shown. What someone never wants suggested stays theirs alone, and leaves with them.
- Deleting the account takes everything of the user with it, their bans in a family included, and a family left with no one goes with its recipes.
- Sensitive data is [redacted from the logs](apps/api/src/app/log-redaction.ts), and the endpoints open to anybody, such as sign-in and recovery, are rate limited.

## Features

- **Lift the lid.** Tap the cloche on the home page and the ideas for today come one by one: keep one, ask for another, or never see a dish again. Every action can be undone.
- **"I have no…"** Tap an ingredient that is missing and every dish that needs it is left out for today. It goes to the shopping list by itself, and ticking it off brings it back.
- **"I fancy…"** Filter the ideas by an ingredient, by a kind of dish, or both: "something from the spoon, with chickpeas".
- **Variety.** What you ate in the last two days does not come up, unless nothing else is left, and dishes not eaten for a while come up more.
- **Your recipe book**, grouped by kind of dish (soups and stews, pasta and rice, meat, fish, eggs and vegetables, quick and fresh), with when each dish was last made.
- **A catalogue to start**: tick the dishes you usually make, or type your own, a name and a few ingredients as chips.
- **Plan the week**: choose the dish for any of the next two weeks with the same deck of ideas. What is planned is not suggested on that day or the two around it.
- **History**: what was eaten each day.
- **Shopping list** that outlives the days: write anything down, tick it off, clear what was bought.
- **Accounts** that sync across devices, with a drawn face to choose, a recovery code, password change, a download of all your data and deletion.
- **Families**: share a link with whoever you live with and you share the recipes, what you eat each day and the shopping list. Leaving asks whether to take a copy.
- **On a computer, the whole door**: the sections at the side, the shopping list beside the cloche, the week at a glance, cravings and missing ingredients in sight beside the idea, recipes filtered, searched and opened beside the others, the list in two columns to copy or print, and keyboard shortcuts (Space, Enter, →, Ctrl+Z, Esc).
- **Installable** on phones and computers, it opens without a connection, in light and dark, and comes in Spanish and English.

## Stack

A pnpm monorepo in TypeScript, with two apps (`apps/api`, `apps/web`) and the libraries they share (`libs`).

### API

- **[NestJS](https://nestjs.com)** on Node.js, documented with Swagger. Requests and responses are described with **[TypeBox](https://github.com/sinclairzx81/typebox)** schemas, which validate requests and give their types.
- **Hexagonal architecture**, with a context for `meals` (recipe book, days, shopping list, families) and another for the `account`. Each one is split into three libraries:
  - `domain`: entities, value objects and rules, with no framework at all.
  - `application`: use cases and queries, which only know ports such as the repository.
  - `infrastructure`: the adapters, such as the Kysely repositories, the HTTP controllers and the Nest module.
- The rules of sync are a library of their own, [`libs/meals/sync`](libs/meals/sync/src), shared by the web and the API.
- **Unit of work** around the use cases that change several things, so that either all of them are saved or none is.
- **[PostgreSQL](https://www.postgresql.org)** through **[Kysely](https://kysely.dev)**, a type-safe query builder, with migrations that run on startup. Tests use **[PGlite](https://pglite.dev)**, an actual Postgres that lives in memory.
- **[Better Auth](https://www.better-auth.com)** for accounts and sessions.
- **Redis** for what has to be shared among serverless functions, such as rate limits.
- Structured logs with **pino**, with sensitive data redacted.

### The deck of ideas

The deck is worked out again after each action, never stored:

1. Dishes that are banned, skipped today or need a missing ingredient are left out, and so are those that do not match the craving.
2. Those eaten in the last two days are left out, unless nothing else is left.
3. The rest are shuffled with weights that grow with the days since they were eaten, up to fourteen.
4. The random generator is seeded from the day, so reloading does not reshuffle: skipping is the only way to see another dish.

When the deck is empty, it says why: no recipes yet, all of them turned down, nothing with the craving, or nothing left at all.

### Synchronisation

- **On the device**, [the store](apps/web/src/meals/device/meals-store.ts) saves each aggregate and puts the fields that changed in an outbox, in the same IndexedDB transaction. A sync runs when the app opens, comes back to the screen, gets its connection back, and a few seconds after a change.
- **Push** sends the outbox in batches of 500. Each change is accepted, superseded by a later one, or rejected: an invalid one is dropped and its field pulled again, and one stamped too far ahead is stamped again with the server's time.
- **Pull** returns the fields changed since a cursor, in pages, and [the device](apps/web/src/meals/device/meals-sync.ts) rebuilds its aggregates from them. A pulled field wins only if its clock is later than the one waiting in the outbox.
- **After a push**, the server settles what the changes may have left, such as two dishes with the same name, and devices learn of it by pulling, as changes stamped by the server.
- The first device to sign in uploads what it had, and every other device takes the ids of the account.

### Families

- The fields belong to a family, not to an account. Everyone is in one: alone, a family of one, created on the first sync.
- Any member makes a link, valid for seven days. Only someone alone can join another family, so nobody is in two.
- Joining moves your fields into the family: the latest value of each field wins and dishes with the same name merge. Your old family goes away.
- A ban is kept as `bannedAt/<user>` on the server. Devices still read and write a plain `bannedAt`: the server turns it into the field of whoever pushes, and each person pulls only their own.
- Leaving starts a family of one, with a copy of the recipes and the history if you want it. A [database trigger](libs/database/src/migrations/006_families.ts) forgets the bans of whoever leaves, and the family once nobody is left.
- Devices notice the change of family on their next pull: they empty their fields, keep what is still to be pushed, and pull everything again.

### Web

- **[React](https://react.dev) 19** with **[Vite](https://vite.dev)** and **[React Router](https://reactrouter.com)**.
- **[Dexie](https://dexie.org)** over IndexedDB for the data on the device, and **[TanStack Query](https://tanstack.com/query)** to read it and the server's.
- **[Tailwind CSS](https://tailwindcss.com) 4** for styles, with a fridge door, paper notes and push pins.
- **[DiceBear](https://www.dicebear.com)** to [draw the faces](apps/web/src/profile/draw-avatar.ts), in two styles, from a seed.
- **Service worker** made by **[Workbox](https://developer.chrome.com/docs/workbox)** through **[vite-plugin-pwa](https://vite-pwa-org.netlify.app)**, which keeps the app on the device, but never the answers of the API.
- **[i18next](https://www.i18next.com)** for translations.
- **Web Audio API** for the sound of the lid.

### Tooling

- **pnpm** workspaces, with versions shared through a catalog.
- Tests with Node's own test runner (`node:test`), run through **tsx**, property-based ones with **[fast-check](https://fast-check.dev)**, and **fake-indexeddb** for the sync of the device.
- **[Biome](https://biomejs.dev)** to lint and format.
- **GitHub Actions** to check every push.
- **[Vercel](https://vercel.com)** hosts both apps, with **Neon** for Postgres.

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

Without the API, the web still works on its own: only accounts, sync and families need it.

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

Before every push, raise the minor version with `pnpm version:minor`. It updates every `package.json` and the API, and the settings page shows it.

## Deployment (Vercel)

Every push to `main` deploys both the web and the API, as set in `vercel.json`.

These environment variables are needed:

| Variable | Value |
|---|---|
| `ENV` | `prod` |
| `SECRET` | A long random text |
| `DATABASE_URL` | Url of a Postgres database |
| `REDIS_URL` | Url of a Redis database. Optional, but without it each function keeps its own rate limits |
| `ADMIN_PASSWORD` | Optional |
| `BACKEND_URL` | Optional: the production url of the project by default |

## License

[MIT](LICENSE)
