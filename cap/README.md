# Cap CAPTCHA server for BriefReady

BriefReady uses the self-hosted [Cap](https://github.com/tiagozip/cap) CAPTCHA to protect account signup / sign-in and guest review requests on `/start`.

## Run locally

```bash
cd cap
cp .env.example .env
# Replace ADMIN_KEY in .env with a long random value, for example:
# echo "ADMIN_KEY=$(openssl rand -hex 24)" > .env
docker compose up -d
```

Open `http://localhost:3000` and sign in with the `ADMIN_KEY` value. Create a site key (a descriptive name such as `BriefReady local` is fine), then copy its **Site key** and **Secret key**.

Set these values in the repository root `.env`:

```dotenv
CAP_API_ENDPOINT=http://127.0.0.1:3000/<site-key>/
CAP_SECRET_KEY=sk-<secret>
```

Restart the Django server after changing the root `.env`. The frontend reads the public widget endpoint from `GET /api/captcha/config/`; the secret is only read by the Django backend and is never sent to the browser.

The local Compose setup turns Cap analytics off (`ANALYTICS=off`), so only challenge/verification state needed for abuse prevention is kept in Valkey.

## Production

capd needs a public HTTPS URL that visitors' browsers can reach, while its dashboard and port `3000` should stay behind a reverse proxy. On the same public host, use:

```dotenv
CAP_API_ENDPOINT=https://cap.example.com/<site-key>/
CAP_SECRET_KEY=sk-<secret>
```

For Vercel or another reverse proxy, configure capd's client IP header in its dashboard so rate limits apply per visitor. Review Cap's [deployment docs](https://trycap.dev/guide/capd/) for TLS, proxy headers, backups, and updates.

If `CAP_API_ENDPOINT` and `CAP_SECRET_KEY` are both empty, CAPTCHA is disabled (useful for isolated tests). Set both together in any deployed environment.
