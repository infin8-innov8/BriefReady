# BriefReady

**Turn vague client requests into clear, source-grounded project briefs — with zero silent assumptions.**

BriefReady keeps the client's exact wording visible beside a structured requirements audit, separates confirmed facts from unclear phrases and missing decisions, generates a draft brief and deliverables checklist marked with **"To be confirmed"**, and suggests prioritized questions to ask before quoting a price.

> **Live Demo (No Sign-In Required):** [briefready-frontend-sooty.vercel.app](https://briefready-frontend-sooty.vercel.app)  
> **Backend API:** [briefready-backend-seven.vercel.app](https://briefready-backend-seven.vercel.app) · **Health:** [`/health`](https://briefready-backend-seven.vercel.app/health) · [`/api/health/`](https://briefready-backend-seven.vercel.app/api/health/) · [`/v1/models`](https://briefready-backend-seven.vercel.app/v1/models)  
> **Documentation:** [Round 2 Project Documentation (PDF)](documentation/BriefReady_Round_2_Documentation.pdf) · [Round 1 Plan (PDF)](documentation/BriefReady_Round_1_Plan_Standard.pdf)

---

## The Golden Rule

BriefReady **never presents a guess as a fact**.

- **Confirmed** and **Unclear** findings are verified against the client's exact original wording (`_find_exact_quote()`) before being returned—ungrounded quotes are dropped.
- Unstated or unresolved details stay visibly marked as **To be confirmed**.
- Later client messages override earlier vague wording (**latest wording wins** via prompt rules and `_drop_superseded_temporal_unclear()`).

---

## Core Features

| Feature | Description |
| :--- | :--- |
| **Zero-Login Review Workflow** | Paste any client request (up to 7,000 characters) or try built-in samples on `StartPage.jsx` without creating an account. |
| **Multi-Message Redis Timeline** | Append follow-up client messages to an active `briefready:review:<session-id>` timeline (Upstash Redis, 24-hour TTL) and re-run analysis. |
| **Three-Way Classification** | Separates findings into **Confirmed**, **Unclear**, and **Missing** with exact verbatim quotes and risk explanations. |
| **Hover Auto-Scroll Highlighting** | Hovering over any Confirmed or Unclear item highlights the exact phrase in the original message panel and auto-scrolls if out of view. |
| **Editable Brief & Question Toggles** | AI-generated 2–5 word project name, editable draft brief, deliverables checklist, and prioritized questions with clickable numbered toggles (`1`, `2`, `3`). |
| **Multi-Format Branded Exports** | Export briefs and checklists to **PDF** (`jsPDF`), **DOCX** (`docx`), **Markdown** (`.md`), and **Plain Text** (`.txt`) with the BriefReady logo and branding. |
| **Shareable Client Review Links** | Generate a public `/review/<token>` link backed by PostgreSQL (`ClientReviewLink`) so clients can answer questions, confirm scope, and submit an immutable sign-off. |
| **Optional Email/OTP Accounts** | Sign up or sign in with a 6-digit Gmail SMTP OTP (keyed-hash storage, 10-minute TTL, 5 max attempts, 60s cooldown) to save requests and analyses permanently. |

---

## Architecture

```mermaid
flowchart LR
    U["Browser / React 18 + Vite 6\n(Vercel Frontend)"] -->|HTTPS JSON| API["Django 5.2 WSGI\n(Vercel Backend)"]
    API -->|202 task_id| Q["Celery 5.6 Worker\n(Vercel Queues / Redis)"]
    Q -->|OpenAI SDK| NIM["NVIDIA NIM\nnemotron-3.5-super-vl-120b-a12b"]
    NIM -->|JSON + Quote Check| Q
    API -->|24h TTL Timelines| R["Upstash Redis\n(rediss://)"]
    API -->|Accounts, Saved Items,\nClientReviewLink| PG["Neon PostgreSQL\n(Pooled TLS)"]
    API -->|6-digit OTPs| SMTP["Gmail SMTP"]
```

### Tech Stack

- **Frontend:** React 18.3, Vite 6.0, Tailwind CSS 4.0, Phosphor Icons, Fontsource (`Fraunces`, `Inter`, `Plus Jakarta Sans`, `Caveat`), `jsPDF`, `docx`
- **Backend:** Django 5.2.20, Python 3.13, `openai` 2.54.0, `django-cors-headers`
- **AI Engine:** NVIDIA NIM (`nvidia/nemotron-3.5-super-vl-120b-a12b`) with strict JSON schema validation, 2-attempt retry, and deterministic quote verification
- **Async Queue:** Celery 5.6.3 (`vercel://` / `vercel-runtime-cache://` in production; Redis locally)
- **Permanent Storage:** Neon PostgreSQL (`psycopg[binary]`) for `AuthToken`, `EmailOTP`, `SavedRequest`, `SavedAnalysis`, and `ClientReviewLink`
- **Ephemeral Storage:** Upstash Redis (`redis-py`) for 24-hour active review timelines

---

## Project Structure

```text
BriefReady/
├── BriefReady/                  # Django project, models, API views, analysis engine, Celery tasks
│   ├── analysis.py              # NVIDIA NIM client, SYSTEM_PROMPT, _find_exact_quote(), normalization
│   ├── models.py                # AuthToken, EmailOTP, SavedRequest, SavedAnalysis, ClientReviewLink
│   ├── views.py                 # REST endpoints, input validation, auth, client-review handlers
│   ├── tasks.py                 # Celery async task: analyze_request_task
│   ├── review_sessions.py       # Redis-backed 24h TTL message timelines
│   ├── otp.py & emails.py       # Keyed-hash 6-digit OTP & Gmail SMTP delivery
│   └── log_filters.py           # QuietProbeFilter for health-check access logs
├── frontend/                    # React + Vite + Tailwind CSS 4 application
│   └── src/components/          # StartPage, InteractiveDemo, ReviewPage, ClientReviewPage, ShareReviewDialog
├── documentation/               # Official Typst sources & compiled Round 1 / Round 2 PDFs
├── requirements.txt             # Python dependencies
├── pyproject.toml               # Vercel/Celery project metadata
├── worker.py                    # Vercel Queues Celery worker entrypoint
├── vercel.json                  # Serverless function duration configuration
└── .env.example                 # Required environment variables template
```

---

## Local Setup

### Prerequisites

- Python 3.13
- Node.js 20+ and npm
- PostgreSQL running locally (or a Neon connection string)
- Redis server 6.0+ running locally (or an Upstash `rediss://` URL)

### 1. Backend & Celery Worker

```bash
python -m venv .venv-breifready
source .venv-breifready/bin/activate
pip install -r requirements.txt
cp .env.example .env
# Fill in every key in .env; settings.py fails fast with ImproperlyConfigured if any key is missing
python manage.py migrate
python manage.py runserver
```

In a second terminal, start the Celery worker (required for `POST /api/analyze/`):

```bash
source .venv-breifready/bin/activate
celery -A BriefReady worker --loglevel=info
```

The API runs at `http://127.0.0.1:8000`.

### 2. Frontend

```bash
cd frontend
npm install
cp .env.example .env
npm run dev
```

The frontend runs at `http://127.0.0.1:5173` and defaults to `http://127.0.0.1:8000` (override with `VITE_API_URL`).

---

## Environment Variables

`BriefReady/settings.py` reads configuration strictly from environment variables and raises `ImproperlyConfigured` when a required value is missing:

- **Core:** `SECRET_KEY`, `DEBUG`, `ALLOWED_HOSTS`, `CSRF_TRUSTED_ORIGINS`, `FRONTEND_URL`, `CORS_ALLOWED_ORIGINS`
- **PostgreSQL:** `DB_NAME`, `DB_USER`, `DB_PASSWORD`, `DB_HOST`, `DB_PORT`, `DB_SSLMODE` (`prefer` locally, `require` on Neon)
- **NVIDIA NIM:** `LLM_API_KEY`, `LLM_API_BASE_URL`, `LLM_MODEL`, `LLM_ENABLE_THINKING`
- **Redis / Celery:** `REDIS_URL`, `REVIEW_REDIS_URL`, `REVIEW_SESSION_TTL_SECONDS`, `CELERY_BROKER_URL`, `CELERY_RESULT_BACKEND`, `AUTH_TOKEN_TTL_DAYS`, `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`
- **Email / OTP:** `EMAIL_BACKEND`, `EMAIL_HOST`, `EMAIL_PORT`, `EMAIL_USE_TLS`, `EMAIL_USE_SSL`, `EMAIL_TIMEOUT`, `EMAIL_HOST_USER`, `EMAIL_HOST_PASSWORD`, `DEFAULT_FROM_EMAIL`, `OTP_TTL_SECONDS`, `OTP_RESEND_COOLDOWN_SECONDS`, `OTP_MAX_ATTEMPTS`
- **Logging & Frontend:** `LOG_LEVEL`, `LOG_FILE` (`/tmp/briefready.log` on Vercel), `VITE_API_URL`

> Never commit `.env` files, API keys, or chat export files.

---

## API Endpoints

| Group | Endpoints |
| :--- | :--- |
| **Health & Models** | `GET /health`, `GET /api/health/`, `GET /v1/models` |
| **Async Analysis** | `POST /api/analyze/` (returns `202 { task_id }`), `GET /api/analyze/<task_id>/` |
| **Ephemeral Sessions** | `GET/PUT/DELETE /api/review-sessions/<uuid>/` |
| **Client Review Links** | `POST /api/client-reviews/`, `GET /api/client-reviews/<token>/`, `POST /api/client-reviews/<token>/submit/` |
| **Auth & Saved Data** | `POST /api/auth/register\|login\|verify-otp\|resend-otp\|logout/`, `GET /api/auth/me/`, `GET/POST /api/saved-requests/`, `GET/POST /api/saved-analyses/` |

Authenticated endpoints require `Authorization: Bearer <token>`.

---

## Security & Data Lifecycle

- **Input & Prompt-Injection Guards:** Empty requests and inputs exceeding 7,000 characters are rejected with `HTTP 400`. Client text is isolated inside `<<<CLIENT_REQUEST>>>` delimiters and treated strictly as untrusted data.
- **No Unwanted Persistence:** Active review messages live in Redis (`24h` TTL) and are never written to PostgreSQL unless a signed-in user explicitly saves them or creates a `/review/<token>` link.
- **Secret & Log Hygiene:** OTPs are stored only as keyed hashes (10-minute TTL, 5 max attempts). Passwords, bearer tokens, verification codes, API keys, and raw client wording are excluded from logs.

---

## Team & License

Built by **Team Activ8** (SRTTC, Kamshet) for the **HackTheFuture Hackathon** (We Code Coders):

- **Pranav Mahendrapant Vasankar** — Team Lead, Backend, AI Pipeline & Cloud Deployment
- **Manasvi Prakash Waghmare** — Frontend UI/UX, Interactive Review Workspace & Exports

### Support

If BriefReady saved you time during project scoping, consider supporting ongoing development:

[![Buy Me A Coffee](https://img.shields.io/badge/Buy%20Me%20A%20Coffee-pranav__vasankar-FFDD00?style=for-the-badge&logo=buy-me-a-coffee&logoColor=000000)](https://buymeacoffee.com/pranav_vasankar)

Licensed under the [MIT License](LICENSE).
