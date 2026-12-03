# Deploying JARentSource

How to run JARentSource in production: which services to use, how the environment is set up,
and the steps to go live. The plan starts at $0 and moves to paid hosting without code changes.

The app is one Node API with background jobs built in, plus MySQL, photos on local disk and
SMTP email. The website calls the API on the same domain (`/api`, `/uploads`), so everything
sits behind one domain.

## 1. Services

| Need | Free stage ($0) | At real launch | Notes |
|---|---|---|---|
| **Server** | Oracle Cloud Always Free (ARM), **Ashburn** region | Hetzner (~€5/mo, Ashburn location) or DigitalOcean ($6–12/mo, New York) | US East is closest to Jamaica. One server runs everything below. |
| **Website, HTTPS, routing** | **Caddy** on the server | Same | Serves the website, sends `/api` and `/uploads` to Node, and sets up free HTTPS automatically. |
| **Database** | MySQL 8.4 in Docker on the server | Same; managed MySQL later if you outgrow it | |
| **Search** | Meilisearch in Docker, or skip it | Same | Optional: without it, the app falls back to MySQL search. |
| **Photos** | Disk on the server, on a persistent volume | Same at first; Cloudflare R2 when you add a 2nd server | Needs code changes before moving to R2. |
| **Email** | **Resend** free (3,000/mo, 100/day) | Resend Pro, or Amazon SES (cheapest at volume) | Connects through the existing SMTP support. |
| **Domain** | Free subdomain (e.g. a DuckDNS name) for testing | `.com` via Cloudflare Registrar (~US$10/yr), or a `.com.jm` | HTTPS and email need a real domain. |
| **DNS** | Cloudflare (free) | Same | Moving servers is then one DNS change. |
| **Backups** | Nightly database dump + photos → Cloudflare R2 (free up to 10 GB) | Same | Run one real test restore before launch. |
| **Uptime alerts** | UptimeRobot or Better Stack (free), checking `/api/health` | Same | |
| **Error tracking** | Sentry (free) | Same | Needs a small code addition. |
| **Payments** | Off (`PAYMENT_PROVIDER` empty), or WiPay **sandbox** on a test copy | WiPay **live** | Only for optional extras (Featured, Boost); listing is free. Needs an approved WiPay merchant account. |

Free-tier limits change. Check the current limits when you sign up.

## 2. What's in the repo

| File | What it is |
|---|---|
| `Dockerfile` | Builds two images: `api` (Node) and `web` (Caddy with the built website). |
| `docker-compose.prod.yml` | The whole stack: API, MySQL, Meilisearch, Caddy. `restart: unless-stopped` keeps everything running and brings it back after a reboot. |
| `deploy/Caddyfile` | HTTPS (automatic), the website (every page address falls back to `index.html`), `/api` and `/uploads` passed to the API, caching and compression. |
| `.env.production.example` | Every production setting, with notes. Copy it to `.env.production` on the server. |

On every start the API runs the database migrations and loads the reference data (parishes,
categories), then starts. Both are safe to repeat, so there's no separate migrate step.

## 3. Production settings (`.env.production` on the server)

Copy `.env.production.example` to `.env.production` and fill it in. The important ones:

| Setting | What to put |
|---|---|
| `SITE_ADDRESS` | Your domain, e.g. `jarentsource.com` |
| `APP_URL` | The same, with `https://` |
| `MYSQL_PASSWORD`, `MYSQL_ROOT_PASSWORD`, `MEILI_MASTER_KEY` | Make each with `openssl rand -hex 24` |
| `SMTP_PASS` | Your Resend API key |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | Your staff sign-in (created on every start) |
| `PAYMENT_PROVIDER` | Empty (paid extras off) until your WiPay account is live |

The Docker setup fills in the rest itself (database address, search address, `TRUST_PROXY=1`,
photo folder). The website needs no settings.

Never commit `.env.production`. Keep a copy somewhere safe, such as a password manager.

## 4. Deploy steps (about 1–2 hours)

1. **Create accounts:** a server (Oracle Cloud free, or Hetzner), Cloudflare, Resend, UptimeRobot,
   and the domain.
2. **Set up the server:**
   - Log in with an SSH key; turn off password login.
   - Firewall: only ports 22, 80 and 443 open.
   - Install Docker (with the Compose plugin).
3. **DNS:** in Cloudflare, point your domain (an `A` record) at the server's address. Do this
   before starting, so Caddy can get the HTTPS certificate.
4. **Start it:**
   ```bash
   git clone https://github.com/JamarTG/rentsource.git && cd rentsource
   cp .env.production.example .env.production   # then fill it in
   docker compose -f docker-compose.prod.yml --env-file .env.production up -d --build
   ```
   Check it: `docker compose -f docker-compose.prod.yml --env-file .env.production ps`
   (all running) and open `https://yourdomain.com/api/health`.
5. **Email:**
   - Add your domain in Resend and copy its SPF, DKIM and DMARC records into Cloudflare.
   - Wait for Resend to show the domain as verified.
6. **Smoke test:**
   - Sign up and confirm your email.
   - Create a listing with a photo, and approve it as admin.
   - Send a rental request and a message.
   - Check the emails actually arrive.
7. **Monitoring:** point UptimeRobot at `https://yourdomain.com/api/health`.

**Updating later:** `git pull`, then the same `up -d --build` command. Only changed images are
rebuilt, and new migrations run on start.

**Logs:** `docker compose -f docker-compose.prod.yml --env-file .env.production logs -f api`

**Try it on your own computer first** (no domain needed): in `.env.production` set
`SITE_ADDRESS=localhost`, `APP_URL=https://localhost:8443`, `HTTP_PORT=8088` and
`HTTPS_PORT=8443`, start it the same way, and open https://localhost:8443. Your browser will
warn about the certificate (it's a local one); that's expected.

## 5. Switching from free to paid later

1. Create the paid server and run the same Docker setup with the same `.env`.
2. Restore the latest database and photos backup.
3. Change the Cloudflare DNS record to the new server.
4. Watch it for a day, then shut down the Oracle server.

No code changes are needed. Resend and R2 just move to paid plans when you outgrow the free
ones.

## Things to know

- **Payments.** WiPay is built in and tested against WiPay's sandbox. Going live only needs an
  approved WiPay merchant account (apply early; it takes time) and the four `WIPAY_` settings.
  Listing is free either way; payments only switch on the paid extras. Do one real low-value payment after
  switching to live, and refund it.
- **Payments: which setting where.** Your computer: `PAYMENT_PROVIDER=test` (instant fake
  checkout). Staging: `wipay` with `WIPAY_ENVIRONMENT=sandbox` (real WiPay pages, test cards).
  Live site: `wipay` with `WIPAY_ENVIRONMENT=live`.
- **Search.** `PRODUCTION_TODO.md` notes MySQL's search index stopped updating once in
  development. Running Meilisearch in production avoids depending on it.
- **Photos.** On one server, a persistent volume plus nightly backups is enough. Move photos to
  R2 before running more than one server, or if the server's disk could be lost.
