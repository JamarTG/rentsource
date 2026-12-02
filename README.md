# RentSource

**Jamaica's marketplace for things worth renting.** People list items they own (tools, generators, sound systems, event gear and more) and others rent them.

## Tech stack

| Part | Technology |
|---|---|
| Frontend | React 19, TypeScript, Vite, Tailwind CSS v4, React Router, TanStack Query, react-hook-form |
| Backend | Node.js 22, Express 5, TypeScript, Drizzle ORM |
| Database | MySQL 8.4 |
| Shared | `shared/` package with validation schemas (zod), types and JMD money helpers used by both apps |

## Project structure

```
shared/      Validation schemas, types and constants shared by frontend and backend
backend/
  src/
    config/      Environment variable validation
    db/          Drizzle schema, migrations, seed data, connection
    lib/         Logger, errors, email (templates + outbox), tokens
    middleware/  Auth, CSRF origin check, rate limits, error handling
    modules/     One folder per feature: *.routes.ts (HTTP) + *.service.ts (business logic)
    jobs/        Scheduled background jobs
    scripts/     Admin CLI scripts
  scripts/     Shell/SQL helpers for local setup
  tests/       API tests (run against a real MySQL test database)
frontend/
  src/
    app/         Router, providers, layouts
    components/  ui/ (design system) and layout/ (header, footer)
    features/    Feature-specific hooks and components (auth, catalog, ...)
    pages/       Route-level pages
    lib/         API client and form helpers
    styles/      Tailwind theme (brand colours)
```

## Getting started

**Requirements:** Node.js 22+ and MySQL 8.4 (installed locally, or via `docker compose up -d`).

```bash
npm install

# 1. Configure the backend
cp backend/.env.example backend/.env    # then set DATABASE_URL and TEST_DATABASE_URL

# 2. Create the databases and MySQL user (prompts for your MySQL root password)
bash backend/scripts/create-local-db.sh

# 3. Create tables and load reference data (parishes, categories)
npm run db:migrate
npm run db:seed

# 4. Run the API (http://localhost:4000) and the website (http://localhost:5173)
npm run dev
```

In development, emails are printed to the API terminal (`EMAIL_TRANSPORT=console`). To view them in a real inbox UI, run Mailpit from `docker-compose.yml` and switch to SMTP (see `backend/.env.example`).

### Search

Listing search uses [Meilisearch](https://www.meilisearch.com/) when `MEILI_URL` is set: typo-tolerant, matches as you type, and searches the category name too, so "car" finds anything in Vehicles › Cars. Synonyms (car/vehicle, speaker/sound system, ...) live in `backend/src/modules/listings/search-engine.ts`. MySQL still decides what's shown, so the index can never surface a listing that isn't public. Without `MEILI_URL`, or if Meilisearch is down, search falls back to MySQL full-text.

```bash
docker compose up -d meilisearch   # then set MEILI_URL and MEILI_API_KEY in backend/.env
```

The API fills the index at start-up, catches up on edits every minute and rebuilds it nightly.

### Making yourself an admin

Register on the website, then:

```bash
npm run admin:promote -w backend -- you@example.com
```

## Common commands

| Command | What it does |
|---|---|
| `npm run dev` | Start API and website with hot reload |
| `npm test` | Run all tests (needs `TEST_DATABASE_URL`) |
| `npm run typecheck` | Type-check every package |
| `npm run build` | Production build of all packages |
| `npm run db:generate` | Create a migration after changing `backend/src/db/schema` |
| `npm run db:migrate` | Apply pending migrations |
| `npm run format` | Format code with Prettier |
| `npm run db:seed:demo` | Load ~40 demo listings with real CC0 photos (development only) |
| `npm run db:seed:demo -- --remove` | Remove all demo listings, demo owners and their photos |

## Key design decisions

- **Money** is stored as integer cents in JMD, never as floating-point numbers.
- **Times** are stored in UTC and displayed in Jamaica time.
- **Sessions** are stored server-side in MySQL and identified by an httpOnly, SameSite=Lax cookie. Only a hash of the session token is stored.
- **CSRF**: every state-changing API request must come from the site's own origin (`APP_URL`).
- **Emails** are written to an outbox table in the same transaction as the change that caused them, then delivered by a background job with retries.
- **Payments** will be verified on the backend only (provider API or signed webhooks). The frontend can never activate a listing.
