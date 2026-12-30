# BriefReady

Turn vague client requests into clear, source-grounded project briefs. BriefReady keeps the
client's exact wording visible, separates confirmed facts from unclear phrases and missing
decisions, and suggests prioritised questions to ask before quoting a price.

## Stack

- **Frontend:** React 18, Vite 6, Tailwind CSS 4, Phosphor Icons, Fontsource fonts
- **Backend:** Django 5.2, OpenAI Python SDK, NVIDIA NIM (`nvidia/nemotron-3.5-super-vl-120b-a12b`)
- **Permanent storage:** PostgreSQL for accounts, saved client requests, and saved analyses
- **Email:** Gmail SMTP delivers 6-digit verification codes for signup and every sign-in, plus a branded welcome email after signup is verified
- **Temporary storage:** Redis with a 24-hour TTL for active client-message timelines
- **Background jobs:** Celery worker with Redis broker/result backend for slow LLM calls

## Project Structure

```text
BriefReady/
├── BriefReady/          Django project, models, API views, Redis sessions, Celery tasks
├── frontend/            React/Vite frontend
├── documentation/       Project planning and presentation materials
├── requirements.txt     Python dependencies
├── pyproject.toml       Vercel/Celery project metadata
├── worker.py            Vercel Queues Celery worker entrypoint
├── .env.example         Required environment variables (copy to .env and fill every value)
└── manage.py            Django entry point
```

## Prerequisites

- Python 3.13
- Node.js 20+ and npm
- PostgreSQL running with the database/user configured in `.env`
- Redis server 6.0+ running locally (or update the Redis URLs in `.env`)

## Local Setup

### Backend

```bash
python -m venv .venv-breifready
source .venv-breifready/bin/activate
pip install -r requirements.txt
cp .env.example .env
# Fill in every blank value in .env; settings.py has no fallback defaults
python manage.py migrate
python manage.py runserver
```

The API runs at `http://127.0.0.1:8000`.

In a second terminal, start the Celery worker (required for analysis requests):

```bash
source .venv-breifready/bin/activate
celery -A BriefReady worker --loglevel=info
```

### Frontend

```bash
cd frontend
npm install
cp .env.example .env
npm run dev
```

The frontend runs at `http://127.0.0.1:5173`. In development it calls
`http://127.0.0.1:8000` by default. Set `VITE_API_URL` to override the backend URL.

## Environment Variables

`BriefReady/settings.py` reads configuration strictly from environment variables and fails fast with
`ImproperlyConfigured` when a required value is missing or invalid. `.env.example` lists every key
with a blank value; copy it to `.env` and fill every key before starting the app.

- Core: `SECRET_KEY`, `DEBUG`, `ALLOWED_HOSTS`, `CSRF_TRUSTED_ORIGINS`, `FRONTEND_URL`, `CORS_ALLOWED_ORIGINS`
- PostgreSQL: `DB_NAME`, `DB_USER`, `DB_PASSWORD`, `DB_HOST`, `DB_PORT`, `DB_SSLMODE`
- NVIDIA NIM: `LLM_API_KEY`, `LLM_API_BASE_URL`, `LLM_MODEL`, `LLM_ENABLE_THINKING`
- Redis/Celery: `REDIS_URL`, `REVIEW_REDIS_URL`, `REVIEW_SESSION_TTL_SECONDS`, `CELERY_BROKER_URL`, `CELERY_RESULT_BACKEND`, `AUTH_TOKEN_TTL_DAYS`, `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`
- Email/OTP: `EMAIL_BACKEND`, `EMAIL_HOST`, `EMAIL_PORT`, `EMAIL_USE_TLS`, `EMAIL_USE_SSL`, `EMAIL_TIMEOUT`, `EMAIL_HOST_USER`, `EMAIL_HOST_PASSWORD`, `DEFAULT_FROM_EMAIL`, `OTP_TTL_SECONDS`, `OTP_RESEND_COOLDOWN_SECONDS`, `OTP_MAX_ATTEMPTS`
- Logging: `LOG_LEVEL`, `LOG_FILE`
- Frontend deployment: `VITE_API_URL`

`CORS_ALLOWED_ORIGINS` and `CSRF_TRUSTED_ORIGINS` may be blank. `DB_SSLMODE` is `prefer` locally and
should be `require` for Neon/PostgreSQL providers that require TLS. For Upstash Redis, set both
`REDIS_URL` and `REVIEW_REDIS_URL` to the `rediss://` connection string from Upstash; this backend
uses `redis-py`/Celery directly, so the JavaScript `@upstash/redis` REST prompt does not apply.

Never commit `.env` files or API keys.

## Deployment (Vercel)

The repo includes deployment prep files:

- `.vercelignore` excludes local environments, the frontend, logs, and other non-backend files.
- `vercel.json` configures function durations for the Django WSGI entrypoint and Celery worker.
- `pyproject.toml` declares Python dependencies, the Django entrypoint, and the Celery subscriber.
- `worker.py` exports the Celery app for Vercel Queues.

Use two Vercel projects from the same repository:

1. **Backend:** root directory is the repo root. Add Neon PostgreSQL and Upstash Redis credentials to
   the environment using the keys above, with `ALLOWED_HOSTS` including the backend domain and
   `.vercel.app`, and `FRONTEND_URL`/`CSRF_TRUSTED_ORIGINS` pointing at the frontend URL.
2. **Frontend:** root directory is `frontend`; set `VITE_API_URL` to the backend URL.

For Celery on Vercel Queues set `CELERY_BROKER_URL=vercel://` and
`CELERY_RESULT_BACKEND=vercel-runtime-cache://`; locally keep the Redis URLs in `.env`. On Vercel
also set `LOG_FILE=/tmp/briefready.log` because the deployment filesystem is read-only.

Run migrations with the production database credentials before relying on the deployment:

```bash
.venv-breifready/bin/python manage.py migrate
```

Health checks after deployment: `GET /health`, `GET /api/health/`, and `GET /v1/models` should all
return `200`.

Current production deployments (Vercel team `aristarchus`):

- Frontend: https://briefready-frontend-sooty.vercel.app
- Backend: https://briefready-backend-seven.vercel.app

The backend is configured with pooled Neon PostgreSQL and Upstash Redis (`rediss://` for review
sessions and `vercel://` / `vercel-runtime-cache://` for Vercel Queues Celery tasks).

## API Endpoints

- `GET /health` and `GET /api/health/` — health check; reports whether the LLM key is configured
- `GET /v1/models` — read-only OpenAI-compatible model metadata for health probes
- `POST /api/auth/register/` — validate signup details, create an inactive account, and email a signup OTP
- `POST /api/auth/login/` — validate email/password and email a sign-in OTP
- `POST /api/auth/verify-otp/` — verify `{ email, purpose, code }`; activates signup accounts and returns `{ token, user }`
- `POST /api/auth/resend-otp/` — resend a signup or sign-in OTP after the cooldown
- `GET /api/auth/me/` — validate the bearer token and return the current user
- `POST /api/auth/logout/` — revoke the current bearer token
- `GET/POST /api/saved-requests/` — list or save permanent client wording for the signed-in user
- `GET/POST /api/saved-analyses/` — list or save permanent analyses for the signed-in user
- `GET/PUT/DELETE /api/review-sessions/<uuid>/` — temporary Redis-backed message timeline
- `POST /api/client-reviews/` — create or refresh the public client-review snapshot for a session
- `GET /api/client-reviews/<token>/` — fetch a public client-review snapshot and submission status
- `POST /api/client-reviews/<token>/submit/` — submit one-time client answers, scope confirmation, and sign-off
- `POST /api/analyze/` — enqueue `{ "text": "client request" }`; returns `202 { task_id }`
- `GET /api/analyze/<task_id>/` — poll job status; returns the normalized analysis when complete

Authenticated endpoints require `Authorization: Bearer <token>`.

## Data Lifecycle

- Active review messages live in Redis under `briefready:review:<session-id>` and expire after
  `REVIEW_SESSION_TTL_SECONDS`. The browser stores only the opaque session id in `sessionStorage`.
- Saved requests and analyses require an account and are written to PostgreSQL with a `user_id`.
- Public client-review links store the approved analysis snapshot and client response in PostgreSQL; pending snapshots can be refreshed, while submitted responses are immutable.
- Analysis jobs run asynchronously in Celery so slow LLM calls do not block the request.
- Signup accounts remain inactive until the emailed 6-digit OTP is verified; login also requires an OTP.
- OTP codes are stored only as keyed hashes, expire after 10 minutes, allow 5 attempts, and cannot be resent within 60 seconds.
- No client wording is written to PostgreSQL unless the signed-in user explicitly saves it.

## Logging

Web and Celery worker processes write standard structured log lines to the console and to
`logs/briefready.log` (override with `LOG_FILE`). Logs include API request outcomes, auth/OTP state
changes, Redis session operations, queue submissions, per-attempt LLM timing, token counts, finish
reasons, and failures. Verification codes, passwords, bearer tokens, API keys, and raw client
request text are not logged.

## Golden Rule

BriefReady never presents a guess as a fact. Unclear or unstated requirements stay marked as
**To be confirmed**, and confirmed/unclear findings are validated against the exact original
client wording before they are returned.
