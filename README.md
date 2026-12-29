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
├── .env.example         Required environment variables (copy to .env)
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
# Fill in DB_PASSWORD and LLM_API_KEY in .env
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

- `DB_NAME`, `DB_USER`, `DB_PASSWORD`, `DB_HOST`, `DB_PORT`: PostgreSQL connection
- `LLM_API_KEY`: NVIDIA NIM API key (required)
- `LLM_API_BASE_URL`: defaults to `https://integrate.api.nvidia.com/v1`
- `LLM_MODEL`: defaults to `nvidia/nemotron-3.5-super-vl-120b-a12b`
- `LLM_ENABLE_THINKING`: defaults to `False`; enable only if slower reasoning responses are acceptable
- `REDIS_URL` / `REVIEW_REDIS_URL`: Redis database for temporary review sessions (default `redis://127.0.0.1:6379/0`)
- `REVIEW_SESSION_TTL_SECONDS`: temporary message lifetime (default `86400`, i.e. 24 hours)
- `CELERY_BROKER_URL`: Redis broker database (default `redis://127.0.0.1:6379/1`)
- `CELERY_RESULT_BACKEND`: Redis result database (default `redis://127.0.0.1:6379/2`)
- `EMAIL_HOST`, `EMAIL_PORT`, `EMAIL_USE_TLS`: SMTP settings (Gmail defaults: `smtp.gmail.com`, `587`, `True`)
- `EMAIL_HOST_USER`, `EMAIL_HOST_PASSWORD`: sending Gmail account and app password
- `DEFAULT_FROM_EMAIL`: sender shown on OTP emails
- `OTP_TTL_SECONDS`: verification code lifetime (default `600`, i.e. 10 minutes)
- `OTP_RESEND_COOLDOWN_SECONDS`: minimum wait between code sends (default `60`)
- `OTP_MAX_ATTEMPTS`: wrong-code attempts before a new code is required (default `5`)
- `AUTH_TOKEN_TTL_DAYS`: bearer-token lifetime (default `30`)
- `FRONTEND_URL`: where the Django root `/` redirects (default `http://127.0.0.1:5173`)
- `CORS_ALLOWED_ORIGINS`: optional comma-separated list of extra frontend origins
- `LOG_LEVEL`: standard logging level for web and worker processes (default `INFO`)
- `LOG_FILE`: shared log file path for web and worker processes (default `logs/briefready.log`)
- `VITE_API_URL`: frontend backend base URL for deployment

Never commit `.env` files or API keys.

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
- `POST /api/analyze/` — enqueue `{ "text": "client request" }`; returns `202 { task_id }`
- `GET /api/analyze/<task_id>/` — poll job status; returns the normalized analysis when complete

Authenticated endpoints require `Authorization: Bearer <token>`.

## Data Lifecycle

- Active review messages live in Redis under `briefready:review:<session-id>` and expire after
  `REVIEW_SESSION_TTL_SECONDS`. The browser stores only the opaque session id in `sessionStorage`.
- Saved requests and analyses require an account and are written to PostgreSQL with a `user_id`.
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
