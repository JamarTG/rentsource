# Deploying RentSource

How to run RentSource in production: which services to use, how the environment is set up,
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

## 2. Production settings (`backend/.env` on the server)

```bash
NODE_ENV=production
PORT=4000
LOG_LEVEL=info
APP_URL=https://rentsourceja.com           # must be https in production
TRUST_PROXY=1                            # Caddy sits in front

DATABASE_URL=mysql://rentsource:STRONG_DB_PASSWORD@mysql:3306/rentsource
RUN_JOBS=true                            # one server, so jobs run inside the API

EMAIL_TRANSPORT=smtp                     # the app refuses to start with "console" in production
EMAIL_FROM="RentSource <hello@rentsourceja.com>"
SMTP_HOST=smtp.resend.com
SMTP_PORT=465
SMTP_SECURE=true
SMTP_USER=resend
SMTP_PASS=re_xxxxxxxx                    # Resend API key

UPLOAD_DIR=/data/uploads                 # on a persistent volume, included in backups
LISTING_DAYS=60                          # listing is free; owners renew free with one click
PROMOTION_FEATURED_SLOTS=12

ADMIN_EMAIL=admin@rentsourceja.com
ADMIN_PASSWORD=<long random password>    # the admin account is created on every start

PAYMENT_PROVIDER=                        # empty = paid extras off; "wipay" once your account is approved
WIPAY_ENVIRONMENT=live                   # "sandbox" on a staging copy of the site
WIPAY_ACCOUNT_NUMBER=<from the WiPay dashboard>
WIPAY_API_KEY=<from the WiPay dashboard>
WIPAY_FEE_STRUCTURE=merchant_absorb      # you absorb WiPay's fee; or customer_pay / split

MEILI_URL=http://meilisearch:7700        # or remove both lines to use MySQL search only
MEILI_API_KEY=<random, 32+ characters>
```

**Don't set in production:** `TEST_DATABASE_URL`, `TEST_MEILI_URL`, `PAYMENT_TEST_WEBHOOK_SECRET`.

**Set in the Docker setup for the other services:**

- MySQL: `MYSQL_ROOT_PASSWORD`, `MYSQL_DATABASE=rentsource`, `MYSQL_USER=rentsource`,
  `MYSQL_PASSWORD` (the same one as in `DATABASE_URL`).
- Meilisearch: `MEILI_MASTER_KEY` (the same one as `MEILI_API_KEY`) and `MEILI_ENV=production`.

**The frontend needs no settings.** It builds to plain files and calls `/api` on the same domain.

Never commit the real `.env`. Keep a copy of it somewhere safe, such as a password manager.

## 3. Code work before deploying

1. **Docker files:** an API image, a production Docker setup (API, MySQL, Meilisearch, Caddy)
   and a Caddy config.
2. **Database migrations in production:** `db:migrate` currently runs through a
   development-only tool, so the production image needs a way to run it.
3. **Backup script:** a nightly database dump plus the photos folder, uploaded to R2, run daily
   on a schedule.
4. **Privacy email:** set `LEGAL.contactEmail` in `shared/src/brand.ts` to a real inbox.
   Data-copy requests go there.
5. **Optional but valuable:**
   - Link previews when listings are shared on WhatsApp.
   - `robots.txt` and a sitemap.
   - The new logo in emails (`backend/src/lib/email/logo.ts` still has the old one).
   - Sentry error tracking.

## 4. Deploy steps (about 1–2 hours)

1. **Create accounts:** Oracle Cloud (or Hetzner), Cloudflare, Resend, UptimeRobot, and a
   domain.
2. **Set up the server:**
   - Log in with an SSH key; turn off password login.
   - Firewall: only ports 22, 80 and 443 open.
   - Install Docker.
3. **On the server:**
   - Clone the repo and create the `.env` above.
   - `docker compose up -d`
   - Run migrations, then **`db:seed`**. This loads the parishes and categories; the site breaks
     without them.
4. **DNS:** add a Cloudflare record pointing your domain to the server's address. Caddy then
   gets the HTTPS certificate automatically.
5. **Email:**
   - Add your domain in Resend and copy its SPF, DKIM and DMARC records into Cloudflare.
   - Wait for Resend to show the domain as verified.
6. **Smoke test:**
   - Sign up and confirm your email.
   - Create a listing and approve it as admin.
   - Send a rental request and a message.
   - Check the emails actually arrive.
7. **Backups:** schedule the nightly backup, then **restore it once onto a scratch database**
   to prove it works.
8. **Monitoring:** point UptimeRobot at `https://rentsourceja.com/api/health`.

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
