# JARentSource

**Jamaica's peer-to-peer rental marketplace.** People list things they own (generators, sound systems, tents, tools, cameras) and neighbours rent them, by the hour, day, weekend or event.

JARentSource connects owners and renters and then gets out of the way: people agree dates, handover and payment between themselves. The platform builds trust passively, through owner response times, member history, reports and verified business badges, rather than through extra steps.

---

## Contents

- [Features](#features)
- [Tech stack](#tech-stack)
- [Quick start](#quick-start)
- [Configuration](#configuration)
- [Common commands](#common-commands)
- [Testing](#testing)
- [Project structure](#project-structure)
- [How it works](#how-it-works)
- [Design system](#design-system)

---

## Features

### For renters

- **Search that forgives typos**: "genrator" finds generators, "car" finds anything in Vehicles › Cars. Filter by parish, price, rental period, delivery and availability.
- **Listings that answer the first questions**: price per period, pick-up or delivery (with fee), rental conditions, and how quickly the owner usually replies.
- **Message the owner or request dates**: chats happen on the site. Requests appear in the chat as a dated event, and owners can share WhatsApp or phone too.
- **Save listings and searches**: get an email when new items match a saved search.
- **Wanted**: post what you need, and owners who rent that kind of item hear about it in a daily digest.

### For owners

- **List an item** with photos (resized and stripped of location data), price, delivery options and conditions. Listings are reviewed before going live.
- **Manage listings**: availability ("available", "ask for dates", "unavailable"), pause, renew and promote.
- **Boost and Featured placement**, clearly labelled as sponsored.
- **Verified business badge** for rental companies, granted by staff.

### For staff

- **A dedicated staff view**: review listings, handle reports (listings and conversations), manage users and bans, and set package prices.
- **Business verification queue**: call, take the fee, approve with a payment note.
- **Message any user as the "JARentSource team"**, styled as official in their inbox.
- **Full traceability**: each user's page shows their listings, requests, owner response times, reports filed and received, payments and admin history. The activity feed records every event, including staff actions.

### Platform

- Light and dark mode, branded transactional emails, and accessible, keyboard-friendly UI with reduced-motion support.
- Terms and privacy pages, consent at sign-up, **data export** and **account deletion** (Jamaica Data Protection Act, 2020).

---

## Tech stack

| Part     | Technology                                                                                 |
| -------- | ------------------------------------------------------------------------------------------ |
| Frontend | React 19, TypeScript, Vite, Tailwind CSS v4, React Router, TanStack Query, react-hook-form |
| Backend  | Node.js 22, Express 5, TypeScript, Drizzle ORM, node-cron, Nodemailer, sharp               |
| Database | MySQL 8.4                                                                                  |
| Search   | Meilisearch (optional; falls back to MySQL full-text)                                      |
| Shared   | `shared/`: zod validation schemas, API types and JMD money helpers used by both apps       |
| Tests    | Vitest + Supertest against a real MySQL test database                                      |

It's an npm workspaces monorepo: one `npm install` at the root installs everything.

---

## Quick start

**You need:** Node.js 22+ and either Docker or a local MySQL 8.4.

### 1. Install

```bash
npm install
cp backend/.env.example backend/.env
```

### 2. Start the database and services

**With Docker (easiest):**

```bash
docker compose up -d    # MySQL on :3307, Mailpit on :8025, Meilisearch on :7700
```

Then set these in `backend/.env`:

```bash
DATABASE_URL=mysql://rentsource:rentsource_dev_only@127.0.0.1:3307/rentsource
TEST_DATABASE_URL=mysql://rentsource:rentsource_dev_only@127.0.0.1:3307/rentsource_test
```

**Or with a local MySQL:** first set `DATABASE_URL` and `TEST_DATABASE_URL` in `backend/.env` (choose your own user and password; examples are in the file), then let the script create those databases and that user:

```bash
bash backend/scripts/create-local-db.sh   # prompts for your MySQL root password
```

### 3. Create tables and data

```bash
npm run db:migrate     # create the tables
npm run db:seed        # parishes and categories
npm run db:seed:demo   # optional: ~40 demo listings with real photos
```

### 4. Run it

```bash
npm run dev
```

- Website: <http://localhost:5173>
- API: <http://localhost:4000>

Sign in to the staff area with `ADMIN_EMAIL` / `ADMIN_PASSWORD` from `backend/.env`. The account is created or updated each time the API starts.

> **Emails in development** are printed to the API terminal (`EMAIL_TRANSPORT=console`). To see them in an inbox UI, set `EMAIL_TRANSPORT=smtp`, `SMTP_HOST=localhost`, `SMTP_PORT=1025`, and open Mailpit at <http://localhost:8025>.

---

## Configuration

All settings live in `backend/.env` (see [`backend/.env.example`](backend/.env.example) for every option with notes). The API checks them at start-up and refuses unsafe production settings, such as console email, the test payment provider or a non-HTTPS URL.

| Setting                                   | What it's for                                                                           |
| ----------------------------------------- | --------------------------------------------------------------------------------------- |
| `APP_URL`                                 | Public URL of the website. Used in email links and to check where requests come from    |
| `DATABASE_URL`, `TEST_DATABASE_URL`       | MySQL connections. The test database name must end in `_test` (it's wiped on every run) |
| `EMAIL_TRANSPORT`, `EMAIL_FROM`, `SMTP_*` | `console` in development, `smtp` in production                                          |
| `MEILI_URL`, `MEILI_API_KEY`              | Meilisearch for listing search. Leave unset to use MySQL full-text only                 |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD`           | The staff account created at start-up                                                   |
| `PAYMENT_PROVIDER`                        | For paid extras only. `test` is a dev simulator; empty turns paid extras off            |
| `LISTING_DAYS`                            | Listing is free: how long an approved listing stays up before a free one-click renewal  |
| `PROMOTION_FEATURED_SLOTS`                | How many listings can be Featured at once                                               |
| `UPLOAD_DIR`                              | Where photos are stored (local disk for now)                                            |
| `RUN_JOBS`                                | Run scheduled jobs (email delivery, expiry, digests, search sync) in this process       |

---

## Common commands

| Command                                               | What it does                                                            |
| ----------------------------------------------------- | ----------------------------------------------------------------------- |
| `npm run dev`                                         | API and website with hot reload                                         |
| `npm run build`                                       | Production build of every package                                       |
| `npm run typecheck`                                   | Type-check every package                                                |
| `npm test`                                            | Run all tests                                                           |
| `npm run format`                                      | Format with Prettier                                                    |
| `npm run db:generate`                                 | Create a migration after changing `backend/src/db/schema`               |
| `npm run db:migrate`                                  | Apply pending migrations                                                |
| `npm run db:seed`                                     | Load parishes and categories                                            |
| `npm run db:seed:demo`                                | Load demo listings (development only). Add `-- --remove` to remove them |
| `npm run admin:promote -w backend -- you@example.com` | Make an existing account an admin                                       |

---

## Testing

```bash
npm test
```

The backend tests run against a **real MySQL test database** (`TEST_DATABASE_URL`, name ending in `_test`), which is wiped before each test. They cover the API end to end: sign-up and sessions, listings and moderation, search, messaging, requests, reports, payments, verification, data export and account deletion.

Set `TEST_MEILI_URL` to also run the search-engine tests against Meilisearch. Without it, search is tested on the MySQL fallback and those tests are skipped.

---

## Project structure

```
shared/        Validation schemas, API types, constants and money/date helpers
backend/
  src/
    config/      Environment validation
    db/          Drizzle schema, migrations, seed data, connection
    lib/         Logger, errors, storage, email (layout, templates, outbox, mailer)
    middleware/  Auth, origin (CSRF) check, rate limits, error handling
    modules/     One folder per feature: *.routes.ts (HTTP) + *.service.ts (logic)
    jobs/        Scheduled jobs (email outbox, expiry, digests, search sync)
    scripts/     Admin CLI scripts
  scripts/     Local database setup helpers
  tests/       API tests
frontend/
  src/
    app/         Router and layouts
    components/  ui/ (design system) and layout/ (header, footer, theme toggle)
    features/    Feature hooks and components (listings, messages, admin, ...)
    pages/       Route-level pages
    lib/         API client, theme, form helpers
    styles/      Tailwind theme: colour tokens (light and dark) and motion
  DESIGN.md    Design rules for the UI
```

---

## How it works

- **Money** is stored as integer cents in JMD, never as floating-point numbers.
- **Times** are stored in UTC and shown in Jamaica time.
- **Sessions** live server-side in MySQL behind an httpOnly, SameSite cookie. Only a hash of the token is stored.
- **CSRF protection**: every state-changing request must come from the site's own origin (`APP_URL`).
- **Emails** are written to an outbox table in the same transaction as the change that caused them, then delivered by a background job with retries. Owners get one daily Wanted digest rather than an email per post.
- **Visibility is decided in one place**: every public query uses the same "publicly visible" rule, so search, promotions and the search index can never surface an unapproved, paused, expired or banned listing.
- **Search**: Meilisearch ranks matches (typos, prefixes, synonyms, category names), while MySQL applies visibility and filters. If Meilisearch is down, search falls back to MySQL full-text.
- **Payments** are confirmed on the backend only (provider API or signed webhooks). The frontend can never activate a listing.
- **Deleting an account** erases personal data and keeps only anonymised payment records.

---

## Design system

The UI follows the rules in [`frontend/DESIGN.md`](frontend/DESIGN.md): colour tokens (with a dark palette), shared components, plain-text status lines instead of badges, raised 3D buttons, and short, subtle motion. Read it before adding screens.
