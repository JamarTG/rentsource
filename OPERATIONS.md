# Running the live site

How to look after https://rentsourceja.com yourself. Every job is one command, run from the
project folder on your computer.

## The pieces

| What                   | Where                                        | Why it's there                                                                                    |
| ---------------------- | -------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| The server             | Oracle Cloud, `132.145.149.150` (Ubuntu)     | Runs the website, database, search and HTTPS                                                      |
| Your key to the server | `~/.ssh/rentsource_server`                   | Lets your computer log in. Without it you can't manage the server, so back it up                  |
| Your settings file     | `~/rentsource-secrets/env.production`        | Every password and setting for the live site. Kept outside the project so it never reaches GitHub |
| The server's copy      | `~/rentsource/.env.production` on the server | What the site actually reads. Overwritten each time you run `settings`                            |
| The domain             | Porkbun, rentsourceja.com                    | The `A` records point the domain at the server                                                    |
| Email sending          | Resend                                       | Sends sign-up, message and listing emails from no-reply@rentsourceja.com                          |

Keep a copy of the settings file and the server key in your password manager. They're the only
way back in if this computer is lost.

## Everyday jobs

| I want to...                 | Run                                                      | What it does                                                                                |
| ---------------------------- | -------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| Check the site is OK         | `./deploy/site.sh status`                                | Tests the website and API, and lists what's running and how full the disk is                |
| Change a setting or password | Edit the settings file, then `./deploy/site.sh settings` | Copies your file to the server and restarts only what changed                               |
| Put new code live            | Commit to `main`, then `./deploy/site.sh update`         | Sends `main` to the server and rebuilds (10-20 minutes; the site stays up until the switch) |
| See what's happening         | `./deploy/site.sh logs`                                  | The last 100 log lines                                                                      |
| See email problems           | `./deploy/site.sh logs email`                            | Only lines about sending email                                                              |
| See errors                   | `./deploy/site.sh logs errors`                           | Only errors                                                                                 |
| Fix something stuck          | `./deploy/site.sh restart`                               | Restarts everything (a few seconds down)                                                    |
| Work on the server directly  | `./deploy/site.sh login`                                 | Opens a terminal on the server. Type `exit` to leave                                        |

## Settings you're most likely to change

| Setting                         | What it's for                                                                                             |
| ------------------------------- | --------------------------------------------------------------------------------------------------------- |
| `SMTP_PASS`                     | Your Resend API key (starts with `re_`). Wrong key = no emails, and new users can't confirm their account |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | The staff login. Applied every time the site starts                                                       |
| `LISTING_DAYS`                  | How long a listing stays up before a free renewal                                                         |
| `PAYMENT_PROVIDER`              | Empty = paid extras off. `wipay` once your WiPay account is live                                          |

## If something goes wrong

- **Site doesn't load:** run `status`. If something isn't "Up", run `restart`, then check `logs errors`.
- **Emails don't arrive:** run `logs email`. "Invalid login" means `SMTP_PASS` is wrong: make a new key
  in Resend, put it in the settings file, run `settings`. Emails that failed are retried automatically.
- **A user says they can't post:** they usually haven't confirmed their email yet. Check emails are working.

## Never do these

- **Never run `docker compose down -v`** on the server. The `-v` deletes the database and every photo.
- **Never commit the settings file** or paste its passwords into chats, screenshots or GitHub.
- **Never delete the server's boot volume** in Oracle. It holds everything until backups are set up.
