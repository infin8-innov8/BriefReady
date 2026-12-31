<p align="center">
  <a href="https://briefready-frontend-sooty.vercel.app">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="assets/readme/banner-dark.svg">
      <source media="(prefers-color-scheme: light)" srcset="assets/readme/banner-light.svg">
      <img src="assets/readme/banner-light.svg" alt="BriefReady — Turn vague client requests into clear, confident briefs." width="100%">
    </picture>
  </a>
</p>

<p align="center">
  <a href="https://briefready-frontend-sooty.vercel.app"><img alt="Live Demo" src="https://img.shields.io/badge/Live_Demo-Open_App-16324F?style=for-the-badge&amp;labelColor=10263D"></a>
  <a href="https://briefready-backend-seven.vercel.app/health"><img alt="Backend API" src="https://img.shields.io/badge/Backend-Django_5.2_API-1F7A8C?style=for-the-badge&amp;labelColor=16324F"></a>
  <a href="https://briefready-frontend-sooty.vercel.app"><img alt="Frontend" src="https://img.shields.io/badge/Frontend-React_18_+_Vite_6-23648C?style=for-the-badge&amp;labelColor=16324F"></a>
  <a href="#license"><img alt="License MIT" src="https://img.shields.io/badge/License-MIT-E8872B?style=for-the-badge&amp;labelColor=16324F"></a>
</p>

<p align="center">
  <strong>Zero silent assumptions.</strong> BriefReady turns one messy client message into a source-grounded project brief, an honest deliverables checklist, and the exact questions to ask before you quote a price.
</p>

<p align="center">
  <a href="https://briefready-frontend-sooty.vercel.app">Live Demo</a> ·
  <a href="#the-golden-rule">Golden Rule</a> ·
  <a href="#feature-tour">Features</a> ·
  <a href="#architecture">Architecture</a> ·
  <a href="#getting-started">Getting Started</a> ·
  <a href="#environment-variables">Environment</a> ·
  <a href="#api-endpoints">API</a> ·
  <a href="#team">Team</a>
</p>

---

## The Golden Rule

> **BriefReady never presents a guess as a fact.**
>
> A vague client message is full of hidden scope traps. BriefReady refuses to fill those gaps with assumptions.

- **Exact quote verification** — Every **Confirmed** and **Unclear** finding must match a verbatim substring from the client's own message (`_find_exact_quote()`). Ungrounded quotes are discarded before they ever reach the UI.
- **Honest unknowns** — Anything the client has not stated stays visibly marked as **To be confirmed** in the draft brief, deliverables checklist, and exports.
- **Latest wording wins** — When a follow-up message resolves earlier ambiguity, outdated flags are removed automatically (`_drop_superseded_temporal_unclear()`).

---

## Why BriefReady

| The old way | The BriefReady way |
| :--- | :--- |
| "Make it modern and quick" quietly becomes guessed pages, guessed features, and guessed deadlines. | Confirmed facts, vague phrases, and missing decisions are separated and traced back to the client's exact words. |
| You discover scope creep after the quote has already been sent. | You ask the right questions **before** committing to a price or timeline. |
| Notes are scattered across WhatsApp, Slack, email, and memory. | One review workspace, one shareable client sign-off link, and branded exports stay grounded in the original message. |

**Built for the people who turn ideas into working products:**

- **Independent freelancers** — ask confident, structured questions before quoting.
- **Small teams and agencies** — give everyone one shared view of confirmed facts and open gaps.
- **Students and new builders** — learn to spot vague scope early on client and hackathon projects.

---

## See It in Action

<p align="center">
  <a href="https://briefready-frontend-sooty.vercel.app/#example">
    <img src="assets/readme/screenshots/interactive-demo.png" alt="BriefReady interactive review workspace showing the original client message beside Confirmed, Unclear, and Missing findings." width="100%">
  </a>
  <br>
  <sub>The live sample workspace — <a href="https://briefready-frontend-sooty.vercel.app/#example">try it in your browser without signing in</a>.</sub>
</p>

The landing page includes an instant, browser-only demo with sample requests for a bakery website, gym app, and clothing store. The full workspace connects to the Django API for multi-message analysis, client review links, saved chats, and branded exports.

---

## How It Works

1. **Paste one messy message.** Start with a WhatsApp, Slack, or email request — up to **7,000 characters** — or load a built-in sample. No account is required.
2. **Get a three-way audit.** BriefReady separates findings into **Confirmed**, **Unclear**, and **Missing**, with verbatim quotes, ambiguity explanations, risk notes, and critical missing decisions.
3. **Trace every claim.** Hover or focus any Confirmed or Unclear item to highlight the exact phrase in the original message. If the quote is off-screen, the client message panel scrolls it into view automatically.
4. **Work with follow-ups.** Append more client messages to the timeline and re-analyse. The latest wording replaces earlier assumptions, and the whole timeline expires after 24 hours in Redis.
5. **Share, sign off, and export.** Send a public `/review/<token>` link so your client can answer questions, confirm or amend the scope, and submit a sign-off. Export the draft brief or checklist as a branded PDF, DOCX, Markdown, or TXT file.

---

## Feature Tour

| Feature | What it does |
| :--- | :--- |
| **Guest-first workspace** | Paste a request or use sample prompts without an account wall. Core review works immediately; sign in only when you want permanent history. |
| **Three-way source-grounded audit** | Splits the client's message into **Confirmed**, **Unclear**, and **Missing** findings with exact quotes, ambiguity risks, and decision categories. |
| **Hover auto-scroll quote tracing** | Highlights the active quote inside the original client message panel and smoothly scrolls the panel when that wording is outside the visible area. Respects `prefers-reduced-motion`. |
| **Multi-message client timelines** | Edit a message inline or append follow-ups. Saving triggers fresh analysis, keeps the full conversation in timestamped order, and applies latest-wording-wins semantics. |
| **AI project title & draft brief** | Generates a concise project name and an eight-field draft brief: project goal, target users, scope & pages, core features, content & asset ownership, timeline & deadline, constraints & quality, and definition of done. Unstated fields remain **To be confirmed**. |
| **Deliverables checklist** | Turns scope into deliverables with explicit **Confirmed** or **To be confirmed** states. |
| **Prioritized client questions** | Generates High / Medium / Low clarification questions with numbered toggle controls, Select all / Clear all, Copy selected, single-question copy, and a clean clipboard format with no priority labels. |
| **Branded multi-format exports** | Exports both the **Draft Brief** and **Checklist** to **PDF**, **DOCX**, **Markdown**, and **Plain Text** — every document contains the BriefReady logo and name. |
| **Shareable client sign-off** | Creates a public `/review/<token>` link. The client answers questions, confirms the scope (or records changes), and submits an immutable response shown as a review summary. |
| **Optional email/OTP accounts** | Sign up or log in with a 6-digit Gmail SMTP OTP (hashed storage, 10-minute TTL, 5 max attempts, 60-second resend cooldown) to permanently save requests, analyses, and named chats. |
| **Light & dark themes** | A polished responsive UI with warm paper tones, teal and amber accents, keyboard-friendly controls, reduced-motion support, and a one-click theme toggle. |

---

## The Review Workspace

The main `ReviewPage.jsx` splits into two coordinated panes: **Original client messages** on the left and the structured review on the right.

| Tab | What you see | Actions |
| :--- | :--- | :--- |
| **Review** | Confirmed, Unclear, and Missing findings with exact quotes and risk notes | Hover or focus a finding to trace its exact wording in the client message panel |
| **Draft Brief** | Eight structured brief fields; unresolved values are clearly marked **To be confirmed** | Copy the tab text or export to PDF, DOCX, Markdown, or TXT |
| **Checklist** | Deliverables with check and pending states | Copy the tab text or export to PDF, DOCX, Markdown, or TXT |
| **Questions** | Prioritized clarification questions with numbered toggles | Select individual questions, Select all / Clear all, Copy selected, or copy one question |

The left pane also lets you edit any client message, append a follow-up, and rename the project. Anonymous timelines are persisted in Redis for 24 hours; signed-in users get named chats autosaved to PostgreSQL.

---

## Architecture

```mermaid
flowchart LR
    Browser["React 18 + Vite 6<br/>Vercel Frontend"]:::client
    API["Django 5.2 WSGI<br/>Vercel Backend"]:::server
    Worker["Celery 5.6 Worker<br/>worker.py"]:::worker
    Broker[("Celery Broker / Results<br/>Redis locally · Vercel Queues in prod")]:::store
    NIM["NVIDIA NIM<br/>nemotron-3.5-lightning-30b-a3b"]:::ai
    Redis[("Upstash Redis<br/>24h review timelines")]:::store
    PG[("Neon PostgreSQL<br/>accounts, chats, review links")]:::store
    SMTP["Gmail SMTP<br/>6-digit OTPs"]:::mail

    Browser -->|"HTTPS JSON"| API
    API -->|"202 + task_id"| Broker
    Broker <-->|"enqueue / results"| Worker
    Worker -->|"OpenAI SDK"| NIM
    NIM -->|"JSON + quote check"| Worker
    API <-->|"review sessions"| Redis
    API <-->|"durable records"| PG
    API -->|"verification codes"| SMTP

    classDef client fill:#eef7f8,stroke:#1f7a8c,color:#16324f,stroke-width:1.5px;
    classDef server fill:#16324f,stroke:#10263d,color:#ffffff,stroke-width:1.5px;
    classDef worker fill:#eaf1fb,stroke:#23648c,color:#16324f,stroke-width:1.5px;
    classDef ai fill:#fff1d7,stroke:#b26a00,color:#16324f,stroke-width:1.5px;
    classDef store fill:#f4f7fa,stroke:#5b6776,color:#16324f,stroke-width:1.5px;
    classDef mail fill:#eaf4ee,stroke:#2e7d54,color:#16324f,stroke-width:1.5px;
```

### Analysis pipeline

1. `POST /api/analyze/` validates the request length and enqueues `BriefReady.analyze_client_request` with Celery, immediately returning `202` and a `task_id`.
2. The worker calls NVIDIA NIM (`temperature=0.1`, `top_p=0.95`, `max_tokens=8000`, `seed=42`) using an OpenAI-compatible client. A failed JSON response triggers one repair attempt.
3. Client text is wrapped in `<<<CLIENT_REQUEST>>>` delimiters and treated strictly as untrusted data in the system prompt.
4. Every returned quote is verified as an exact substring of the original text, and superseded temporal ambiguities are removed. The normalised analysis is saved as the task result.
5. The frontend polls `GET /api/analyze/<task_id>/` every 1.5 seconds (cached per exact request to prevent React StrictMode duplicate calls) until the result is ready.

---

## Tech Stack

| Layer | Tools | Role |
| :--- | :--- | :--- |
| **Frontend** | React 18.3, Vite 6, Tailwind CSS 4, Phosphor Icons, Fontsource (`Fraunces`, `Inter`, `Plus Jakarta Sans`, `Caveat`) | Single-page app with light/dark themes, interactive demo, review workspace, and client sign-off flow |
| **Exports** | `jsPDF` 4, `docx` 9, inline PNG logo (`?inline`) | Branded PDF, DOCX, Markdown, and TXT exports for both briefs and checklists |
| **Backend** | Django 5.2.20, Python 3.13, `django-cors-headers` | Validation, authentication, saved data, client review links, and analysis job orchestration |
| **AI Engine** | NVIDIA NIM (`nvidia/nemotron-3.5-lightning-30b-a3b`) via `openai` 2.54 | Source-grounded requirement extraction with strict JSON parsing, retry, and deterministic quote verification |
| **Async Queue** | Celery 5.6.3, Kombu 5.6 | Non-blocking analysis jobs via `vercel://` in production and Redis locally |
| **Durable Storage** | Neon PostgreSQL, `psycopg[binary]` 3.3 | `AuthToken`, `EmailOTP`, `SavedRequest`, `SavedAnalysis`, and `ClientReviewLink` |
| **Ephemeral Storage** | Upstash Redis, `redis-py` 7.4 | 24-hour active review timelines keyed by opaque session ID |
| **Email** | Gmail SMTP | 6-digit account verification codes |
| **Hosting** | Vercel (frontend + backend serverless functions) | Production frontend and Django/Celery backend projects |

---

## Project Structure

```text
BriefReady/
├── BriefReady/                     # Django project, API, analysis engine, and Celery tasks
│   ├── analysis.py                 # NVIDIA NIM prompt, retries, quote verification, normalization
│   ├── models.py                   # AuthToken, EmailOTP, SavedRequest, SavedAnalysis, ClientReviewLink
│   ├── views.py                    # REST endpoints, auth, client reviews, analysis queue handlers
│   ├── tasks.py                    # Celery task: BriefReady.analyze_client_request
│   ├── review_sessions.py          # Redis-backed 24h review timelines
│   ├── otp.py & emails.py          # Hashed 6-digit OTPs and Gmail SMTP delivery
│   ├── middleware.py & log_filters.py  # Request logging and quiet health-probe filtering
│   ├── celery.py / settings.py / urls.py / wsgi.py / asgi.py
│   └── migrations/
├── frontend/                       # React + Vite + Tailwind CSS 4 application
│   ├── public/                     # logo.svg, favicon.svg
│   ├── src/
│   │   ├── App.jsx                 # Routes, landing page, theme, and chat state
│   │   ├── api.js / apiClient.js / auth.js
│   │   ├── draftBrief.js           # Branded PDF/MD/DOCX/TXT exporters for brief and checklist
│   │   ├── index.css               # Theme tokens, light/dark palettes, visual utilities
│   │   ├── assets/                 # Inline export logo asset
│   │   ├── components/             # StartPage, InteractiveDemo, ReviewPage, ClientReviewPage, ShareReviewDialog, AuthDialog, ThemeToggle, Doodles
│   │   └── data/samples.js         # Built-in demo samples and priority styles
│   ├── package.json
│   └── vercel.json                 # SPA rewrites
├── documentation/                  # Official Typst sources and compiled Round 1/Round 2 PDFs
├── assets/readme/                  # README banners and screenshots
├── requirements.txt                # Python dependencies
├── pyproject.toml                  # Vercel entrypoints and Celery worker metadata
├── worker.py                       # Vercel Queues Celery worker entrypoint
├── vercel.json                     # Serverless function duration configuration
└── .env.example                    # Environment variable template
```

---

## Getting Started

### Prerequisites

- **Python 3.13**
- **Node.js 20+** and npm
- **PostgreSQL** running locally or a Neon connection string
- **Redis 6.0+** running locally or an Upstash `rediss://` URL
- An **NVIDIA NIM API key** for `nvidia/nemotron-3.5-lightning-30b-a3b`

### 1. Backend API

```bash
python -m venv .venv-briefready
source .venv-briefready/bin/activate
pip install -r requirements.txt
cp .env.example .env
# Fill in every required value in .env
python manage.py migrate
python manage.py runserver
```

The API runs at **http://127.0.0.1:8000**. `settings.py` fails fast with `ImproperlyConfigured` if any required environment variable is missing.

### 2. Celery Worker

Start the worker in a second terminal (required for `POST /api/analyze/`):

```bash
source .venv-briefready/bin/activate
celery -A BriefReady worker --loglevel=info
```

Locally, point `CELERY_BROKER_URL` and `CELERY_RESULT_BACKEND` at Redis (for example `redis://127.0.0.1:6379/1`).

### 3. Frontend

```bash
cd frontend
npm install
cp .env.example .env
npm run dev
```

The app runs at **http://127.0.0.1:5173** and defaults to `http://127.0.0.1:8000` for API requests. Override this with `VITE_API_URL`.

### Production build

```bash
cd frontend
npm run build
npm run preview
```

---

## Environment Variables

`BriefReady/settings.py` reads configuration strictly from environment variables and raises `ImproperlyConfigured` when a required value is missing or malformed.

| Group | Variables | Notes |
| :--- | :--- | :--- |
| **Core** | `SECRET_KEY`, `DEBUG`, `ALLOWED_HOSTS`, `CSRF_TRUSTED_ORIGINS`, `FRONTEND_URL`, `CORS_ALLOWED_ORIGINS` | `DEBUG` is boolean; host lists are comma-separated; `CSRF_TRUSTED_ORIGINS` and `CORS_ALLOWED_ORIGINS` may be empty |
| **PostgreSQL** | `DB_NAME`, `DB_USER`, `DB_PASSWORD`, `DB_HOST`, `DB_PORT`, `DB_SSLMODE` | Use `prefer` locally and `require` on Neon |
| **NVIDIA NIM** | `LLM_API_KEY`, `LLM_API_BASE_URL`, `LLM_MODEL`, `LLM_ENABLE_THINKING` | `LLM_ENABLE_THINKING` is boolean; input is capped at 7,000 characters |
| **Redis & Celery** | `REVIEW_REDIS_URL`, `REVIEW_SESSION_TTL_SECONDS`, `CELERY_BROKER_URL`, `CELERY_RESULT_BACKEND`, `AUTH_TOKEN_TTL_DAYS` | Review timelines use a 24-hour TTL (`86400` seconds); production Celery uses `vercel://` / `vercel-runtime-cache://` |
| **Email & OTP** | `OTP_TO_TERMINAL`, `EMAIL_BACKEND`, `EMAIL_HOST`, `EMAIL_PORT`, `EMAIL_USE_TLS`, `EMAIL_USE_SSL`, `EMAIL_TIMEOUT`, `EMAIL_HOST_USER`, `EMAIL_HOST_PASSWORD`, `DEFAULT_FROM_EMAIL`, `OTP_TTL_SECONDS`, `OTP_RESEND_COOLDOWN_SECONDS`, `OTP_MAX_ATTEMPTS` | Set `OTP_TO_TERMINAL=true` to print codes in the terminal for local dev (`false` uses SMTP with a Gmail app password); typical OTP values are 600s TTL, 60s cooldown, and 5 attempts |
| **Logging** | `LOG_LEVEL`, `LOG_FILE` | Use `/tmp/briefready.log` on Vercel; `logs/briefready.log` works locally |
| **Frontend** | `VITE_API_URL` | Leave blank in local dev to default to `http://127.0.0.1:8000`; set to the deployed backend URL in production |

> The `.env.example` template also includes `REDIS_URL` and `UPSTASH_REDIS_REST_*` placeholders for deployment tooling; the variables listed above are the values read by Django at runtime.
>
> **Never commit `.env` files, API keys, passwords, or chat export files.**

---

## API Endpoints

| Group | Endpoints | Notes |
| :--- | :--- | :--- |
| **Health & Models** | `GET /`, `GET /health`, `GET /health/`, `GET /api/health/`, `GET /v1/models`, `GET /v1/models/` | Public probes return service status and available models |
| **Async Analysis** | `POST /api/analyze/`, `GET /api/analyze/<task_id>/` | `POST` returns `202 { task_id, status: "pending" }`; polling returns `202` while pending/running, `200` with the analysis on success, or `502` on failure |
| **Ephemeral Sessions** | `GET/PUT/DELETE /api/review-sessions/<uuid>/` | Stores up to 50 messages / 7,000 characters for 24 hours in Redis |
| **Client Reviews** | `POST /api/client-reviews/`, `GET /api/client-reviews/<token>/`, `POST /api/client-reviews/<token>/submit/` | Creates/reuses a public review snapshot, fetches it for `/review/<token>`, and accepts one immutable sign-off |
| **Auth & OTP** | `POST /api/auth/register/`, `login/`, `verify-otp/`, `resend-otp/`, `logout/`, `GET /api/auth/me/` | Email OTP registration and login; authenticated calls use `Authorization: Bearer <token>` |
| **Saved Data & Chats** | `GET/POST /api/saved-requests/`, `GET/POST /api/saved-analyses/`, `GET /api/chats/`, `GET/PUT/DELETE /api/chats/<uuid>/` | Requires a bearer token; chats autosave per signed-in account |

---

## Export Formats

Both the **Draft Brief** and **Checklist** tabs can be exported from the review workspace. Every file includes the **BriefReady** logo and name.

| Format | Library | Branding |
| :--- | :--- | :--- |
| **PDF** | `jsPDF` | Embedded logo image + `BriefReady` wordmark in the header, plus `BriefReady · page / total` footer |
| **Word (`.docx`)** | `docx` | Embedded logo + `BriefReady` heading, with document metadata |
| **Markdown (`.md`)** | Native Blob | Inline logo image (data URI) + `BriefReady` header |
| **Plain Text (`.txt`)** | Native Blob | ASCII brand mark + `BriefReady` header (plain text cannot embed raster images) |

Unresolved brief fields remain exactly **To be confirmed**. Checklist items are marked **Confirmed** or **To be confirmed**. Filenames follow `<project-slug>-draft-brief.<ext>` and `<project-slug>-checklist.<ext>`.

---

## Security & Privacy

- **Input & prompt-injection guards** — Empty requests and inputs over 7,000 characters are rejected with `HTTP 400`. Client text is isolated inside `<<<CLIENT_REQUEST>>>` delimiters and treated as untrusted data.
- **No unwanted persistence** — Active review messages live in Redis with a 24-hour TTL and are not written to PostgreSQL unless a signed-in user explicitly saves them or creates a client review link.
- **OTP hygiene** — Verification codes are stored only as keyed hashes, expire after 10 minutes, allow at most 5 attempts, and enforce a 60-second resend cooldown.
- **Secret & log hygiene** — Passwords, bearer tokens, verification codes, API keys, and raw client wording are excluded from logs. Health probes are filtered from access logs.
- **Fail-fast configuration** — Missing or malformed environment variables stop startup instead of silently falling back to insecure defaults.

---

## Deployment

| Service | Production URL / Project | Notes |
| :--- | :--- | :--- |
| **Frontend** | [briefready-frontend-sooty.vercel.app](https://briefready-frontend-sooty.vercel.app) (`briefready-frontend`) | Vite build on Vercel with SPA rewrites from `frontend/vercel.json` |
| **Backend API** | [briefready-backend-seven.vercel.app](https://briefready-backend-seven.vercel.app) (`briefready-backend`) | Django WSGI entrypoint `BriefReady.wsgi:application`; Celery worker entrypoint `worker.py`; 60-second max duration |
| **Database** | Neon PostgreSQL | Pooled TLS connection (`DB_SSLMODE=require`), migrations via `python manage.py migrate` |
| **Queue & Sessions** | Upstash Redis / Vercel Queues | `rediss://` for review timelines; Vercel queue URLs for async analysis in production |
| **Docs** | [Round 2 Documentation (PDF)](documentation/BriefReady_Round_2_Documentation.pdf) · [Round 1 Plan (PDF)](documentation/BriefReady_Round_1_Plan_Standard.pdf) | Official Typst sources live under `documentation/src_round2/` and `documentation/src_standard/` |

---

## Team

Built by **Team Activ8** (SRTTC, Kamshet) for the **HackTheFuture Hackathon** (We Code Coders).

| Member | Focus |
| :--- | :--- |
| **Pranav Mahendrapant Vasankar** | Team Lead · Backend, AI pipeline, and cloud deployment |
| **Manasvi Prakash Waghmare** | Frontend UI/UX, interactive review workspace, and exports |

---

## Support

If BriefReady saved you time during project scoping, consider supporting ongoing development:

<p align="center">
  <a href="https://buymeacoffee.com/pranav_vasankar">
    <img alt="Buy Me A Coffee" src="https://img.shields.io/badge/Buy_Me_A_Coffee-pranav__vasankar-FFDD00?style=for-the-badge&amp;logo=buy-me-a-coffee&amp;logoColor=000000">
  </a>
</p>

---

## License

Licensed under the [MIT License](LICENSE). © 2026 Team Activ8.
