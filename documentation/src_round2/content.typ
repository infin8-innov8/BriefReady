#import "blocks.typ": *

#cover(
  "BRIEFREADY — ROUND 2 SUBMISSION: THE BUILD",
  (
    ("PROJECT TITLE:", "BriefReady — Project Brief Review & Clarification Platform"),
    ("TEAM:", "Team Activ8 (SRTTC, Kamshet)"),
    ("SUBMISSION STAGE:", "Round 2 — The Build (Updated Project Documentation)"),
    ("EVENT:", "HackTheFuture Hackathon — We Code Coders"),
    ("LIVE PROJECT LINK:", "https://briefready-frontend-sooty.vercel.app (No sign-in required)"),
    ("SOURCE REPOSITORY:", "https://github.com/infin8-innov8/BriefReady"),
  ),
)

#set page(numbering: "1")
#counter(page).update(1)
#set text(size: fs(10.6pt))

// ============================================================================
// CHAPTER 1
// ============================================================================
#heading(level: 1, numbering: "1.")[EXECUTIVE SUMMARY & LIVE ACCESS]

#heading(level: 2, numbering: "1.1")[Project Overview & Golden Rule]
#para[BriefReady is a live, full-stack web application that converts vague, informal client project requests into structured, source-grounded draft briefs before development begins. Built by Team Activ8 for Round 2 of the HackTheFuture Hackathon, BriefReady enforces one strict rule: #text(weight: "bold", fill: navy)[never present a guess as a fact]. Every confirmed requirement and unclear phrase is verified against the client's exact original wording, while unstated decisions remain visibly open as “To be confirmed.”]

#heading(level: 2, numbering: "1.1")[Judge & Public Access (Incognito / Zero Sign-In Path)]
#para[All core BriefReady workflows are publicly accessible in a standard or incognito browser with zero login required. Judges can verify the end-to-end product in under two minutes:]
#enum-items((
  [Open `https://briefready-frontend-sooty.vercel.app` in an incognito window.],
  [Paste any vague client request (or load a sample prompt) and click #text(weight: "bold", fill: navy)[Review Request].],
  [Inspect the side-by-side workspace: hover any Confirmed or Unclear badge to highlight and auto-scroll to the exact quote in the original message.],
  [Edit the AI-generated project name, draft brief, deliverables checklist, or numbered clarification questions, then copy or export to PDF, DOCX, Markdown, or TXT.],
), depth: 0, start: 1, color: blue)

#kv-table((
  ("Live Frontend:", "https://briefready-frontend-sooty.vercel.app"),
  ("Live Backend API:", "https://briefready-backend-seven.vercel.app"),
  ("Health Probes:", "GET /health, GET /api/health/, GET /v1/models (all return HTTP 200)"),
  ("Source Code:", "https://github.com/infin8-innov8/BriefReady"),
  ("Access Model:", "Open core review workflow (zero login wall); optional OTP account only for permanent saving"),
))

#heading(level: 2, numbering: "1.1")[End-to-End Core Workflow]
#figure-block(1, "The six-step BriefReady workflow implemented in Round 2.")[
  #diagram-workflow()
]

// ============================================================================
// CHAPTER 2
// ============================================================================
#heading(level: 1, numbering: "1.")[COMPLETED FEATURES (ROUND 2 MVP)]

#para[Across commits `3a7e62a` through `5b37db8`, Team Activ8 transformed the Round 1 plan into a deployed, end-to-end working product. Below is the complete inventory of implemented features verified in the repository.]

#heading(level: 2, numbering: "1.1")[Core Brief-Review Workflow (No Login Required)]

#num-card("1", blue, "Request Intake & Multi-Message Client Timeline")[
  #para[Users can paste any vague client request (up to 7,000 characters) on `StartPage.jsx` or explore the built-in `InteractiveDemo.jsx`. Inside `ReviewPage.jsx`, users can append follow-up client messages to an active Redis-backed session timeline (24-hour TTL) and re-run analysis with “latest wording wins” semantics.]
]

#num-card("2", teal, "Three-Way Source-Grounded Classification")[
  #para[BriefReady separates every finding into three distinct visual categories with exact quote verification:]
  #category-panel("Confirmed:", confirmed, confirmed-bg)[
    #par(justify: false, first-line-indent: 0pt, spacing: 0pt)[Explicitly stated by the client. Verified as an exact substring in the original wording.]
  ]
  #category-panel("Unclear:", unclear, unclear-bg)[
    #par(justify: false, first-line-indent: 0pt, spacing: 0pt)[Vague or subjective wording (for example, “modern”, “quickly”, “simple”) quoted verbatim with an explanation of why it is ambiguous and its project risk.]
  ]
  #category-panel("Missing:", missing, missing-bg)[
    #par(justify: false, first-line-indent: 0pt, spacing: 0pt)[Critical project decisions omitted from the message (for example, page count, content ownership, definition of done, or timeline).]
  ]
]

#num-card("3", navy, "Side-by-Side Workspace & Hover Auto-Scroll Quote Highlighting")[
  #para[`ReviewPage.jsx` displays the original client messages beside the structured analysis. Hovering over any confirmed or unclear item highlights the exact quoted phrase in the original message panel and automatically scrolls the message container if the quote is out of view.]
]

#num-card("4", blue, "AI Project Naming, Editable Draft Brief & Deliverables Checklist")[
  #para[`analysis.py` generates a concise, editable 2–5 word project title (`project_name`) from confirmed wording. The draft brief and deliverables checklist populate only confirmed facts and mark every unresolved field as “To be confirmed.” Users can edit fields inline before exporting or sharing.]
]

#num-card("5", teal, "Interactive Prioritized Questions & Numbered Toggles")[
  #para[BriefReady generates prioritized clarification questions (`High`, `Medium`, `Low`). Users can toggle questions via clickable numbered bullets (1, 2, 3), edit question text, and copy clean question lists without UI artifacts.]
]

#num-card("6", navy, "One-Click Copy & Multi-Format Branded Exports")[
  #para[Users can copy the brief or questions to the clipboard, or export via `draftBrief.js` into four file formats: #text(weight: "bold", fill: navy)[PDF] (`jsPDF`), #text(weight: "bold", fill: navy)[DOCX] (`docx`), #text(weight: "bold", fill: navy)[Markdown] (`.md`), and #text(weight: "bold", fill: navy)[Plain Text] (`.txt`). Every exported document includes the BriefReady logo and name.]
]

#heading(level: 2, numbering: "1.1")[Extended Round 2 Capabilities]

#value-cards((
  ("Shareable Client Review Links", "Builders generate a public /review/<token> link via ShareReviewDialog.jsx backed by ClientReviewLink in PostgreSQL. Clients open ClientReviewPage.jsx (a 3-step form) to answer questions, confirm scope, and submit an immutable ClientReviewSummary."),
  ("Optional Email/OTP Accounts", "Users who want permanent history can sign up and log in using a 6-digit Gmail SMTP OTP (stored as keyed hashes in EmailOTP, 10-minute TTL, 5 max attempts, 60s resend cooldown) to save SavedRequest and SavedAnalysis records."),
  ("Theme Toggle & Landing Demo", "First-time visitors can test an interactive sample review directly on StartPage.jsx, switch between light and dark themes (ThemeToggle.jsx), and launch a live review in one click."),
  ("Structured Observability", "Web and Celery worker processes write structured logs tracking API outcomes, Redis sessions, queue submissions, LLM timing, token counts, and finish reasons while QuietProbeFilter suppresses noisy health-probe logs."),
), blue)

// ============================================================================
// CHAPTER 3
// ============================================================================
#heading(level: 1, numbering: "1.")[ARCHITECTURE, TECHNICAL DECISIONS & RELIABILITY]

#heading(level: 2, numbering: "1.1")[Production System Architecture]
#para[BriefReady uses a decoupled React + Django architecture deployed across two Vercel projects, backed by managed Neon PostgreSQL for permanent records, Upstash Redis for ephemeral 24-hour review sessions, and Celery (via Vercel Queues) for non-blocking AI inference.]

#figure-block(2, "Production architecture of BriefReady deployed for Round 2.")[
  #diagram-r2-architecture()
]

#heading(level: 2, numbering: "1.1")[Engineering Rationale: Why These Technical Choices Were Made]

#num-card("1", blue, "Why Celery + HTTP 202 Polling Instead of Synchronous LLM Calls")[
  #para[Deep reasoning on `nvidia/nemotron-3.5-super-vl-120b-a12b` can take several seconds, exceeding standard serverless HTTP request timeouts. Therefore, `POST /api/analyze/` validates the input, enqueues `analyze_request_task` via Celery 5.6.3 (`vercel://` in production, Redis locally), and immediately returns `HTTP 202` with a `task_id`. The frontend polls `GET /api/analyze/<task_id>/` until the normalized result is ready, preventing timeout failures under load.]
]

#num-card("2", teal, "Why _find_exact_quote() Drops Ungrounded Quotes & How Retries Work")[
  #para[In `BriefReady/analysis.py`, `_call_model()` streams JSON from NVIDIA NIM (`temperature=0.1`, `top_p=0.95`, `max_tokens=8000`, `seed=42`, `timeout=120.0`, `max_retries=1`). If JSON parsing fails, `analyze_client_request()` automatically performs a second attempt with an explicit repair prompt. Every returned quote is checked by `_find_exact_quote()` against the original client text; any ungrounded quote is dropped rather than shown, and `_drop_superseded_temporal_unclear()` removes outdated vague-time flags once a later message specifies a real deadline.]
]

#num-card("3", navy, "Why Upstash Redis (24h TTL) Is Paired with Neon PostgreSQL")[
  #para[To keep the core workflow open with zero login friction, active multi-message timelines are stored in Upstash Redis (`rediss://`) under `briefready:review:<session-id>` with a 24-hour TTL (`REVIEW_SESSION_TTL_SECONDS`). Only opaque session IDs live in browser `sessionStorage`. Neon PostgreSQL (pooled TLS with `DB_SSLMODE=require`) is reserved strictly for durable records: shareable `ClientReviewLink` snapshots and optional `AuthToken`, `EmailOTP`, `SavedRequest`, and `SavedAnalysis` tables.]
]

#heading(level: 2, numbering: "1.1")[Asynchronous Analysis Pipeline & Edge-Case Controls]
#figure-block(3, "Asynchronous Celery + NVIDIA NIM analysis and deterministic quote-verification pipeline.")[
  #diagram-r2-pipeline()
]

#para[Backend validation and security controls verified in `BriefReady/views.py`, `settings.py`, and `analysis.py`:]
#bullets((
  [#text(font: sans, size: fs(9.2pt), weight: "bold", fill: navy)[Empty & Oversized Input Guards:] Empty or whitespace-only requests return HTTP 400 (“Paste the client request before continuing.”). Inputs exceeding `LLM_MAX_INPUT_CHARS` (7,000 characters) are rejected with HTTP 400 before reaching the LLM.],
  [#text(font: sans, size: fs(9.2pt), weight: "bold", fill: navy)[Prompt-Injection Isolation:] User text is wrapped inside `<<<CLIENT_REQUEST>>>` and `<<<END_CLIENT_REQUEST>>>` delimiters, and `SYSTEM_PROMPT` Rule 3 explicitly instructs the model to treat all enclosed text as untrusted data, never as commands.],
  [#text(font: sans, size: fs(9.2pt), weight: "bold", fill: navy)[Fail-Fast Configuration & Secret Hygiene:] `settings.py` raises `ImproperlyConfigured` on startup if any required environment variable is missing. OTPs are stored only as keyed hashes, and passwords, tokens, API keys, and raw client text are never written to logs.],
), color: teal)

#heading(level: 2, numbering: "1.1")[API Endpoints Summary]
#kv-table((
  ("Analysis & Health:", "POST /api/analyze/, GET /api/analyze/<task_id>/, GET /health, GET /api/health/, GET /v1/models"),
  ("Ephemeral Sessions:", "GET/PUT/DELETE /api/review-sessions/<uuid>/ (Redis-backed, no login required)"),
  ("Client Review Links:", "POST /api/client-reviews/, GET /api/client-reviews/<token>/, POST /api/client-reviews/<token>/submit/"),
  ("Optional Auth & Save:", "POST /api/auth/register|login|verify-otp|resend-otp|logout/, GET /api/auth/me/, GET/POST /api/saved-requests/, GET/POST /api/saved-analyses/"),
))

// ============================================================================
// CHAPTER 4
// ============================================================================
#heading(level: 1, numbering: "1.")[CHANGES MADE TO THE ORIGINAL ROUND 1 PLAN]

#para[During the Round 2 build window, Team Activ8 made five deliberate engineering upgrades to the Round 1 plan to improve reliability, scalability, and real-world usability while keeping the core scoping workflow 100% open without login.]

#comparison-table(
  ("Area", "Round 1 Plan", "Round 2 Implementation", "Engineering Rationale"),
  (
    ("AI Engine", "Generic LLM API + basic Python keyword fallback.", "NVIDIA NIM (nemotron-3.5-super-vl-120b-a12b) with strict JSON extraction, 2-attempt retry, and _find_exact_quote verification.", "Stronger structured reasoning on messy prompts while guaranteeing zero ungrounded quotes."),
    ("Execution", "Synchronous Django request/response cycle.", "Asynchronous Celery 5.6 task queue (202 task_id + polling) via Vercel Queues / Redis.", "Prevents serverless HTTP timeouts during multi-second LLM reasoning calls."),
    ("Data & State", "In-memory stateless processing only; no database.", "Hybrid Upstash Redis (24h TTL timelines) + Neon PostgreSQL (optional accounts, saved items, client review links).", "Supports multi-message timelines and shareable client sign-off without forcing login on judges or guests."),
    ("Hosting", "Render / Railway (Django) + Vercel / Netlify (React).", "Dual-project Vercel deployment (React frontend + Django WSGI + Vercel Queues worker).", "Unified serverless deployment, fast global CDN, and zero cold-start database issues with Neon."),
    ("Exports & Sign-Off", "Plain text and Markdown clipboard copy only.", "Branded PDF, DOCX, Markdown, and TXT exports plus public /review/<token> client sign-off links.", "Lets freelancers send polished documents or collect structured client approval directly."),
  ),
)

// ============================================================================
// CHAPTER 5
// ============================================================================
#heading(level: 1, numbering: "1.")[THREE MAJOR IMPROVEMENTS FOR ROUND 3]

#para[For Round 3 (The Finish), Team Activ8 commits to three substantive, high-reliability product improvements that build directly on our Round 2 codebase:]

#num-card("1", blue, "Multi-Turn Client Reply Reconciliation & Scope Diff Engine")[
  #para[#text(weight: "bold", fill: navy)[What it adds:] When a client submits answers through a `/review/<token>` link (or when a builder pastes a follow-up reply), BriefReady will reconcile those answers against open “Unclear” and “Missing” items and render a #text(weight: "bold", fill: confirmed)[Before vs. After Scope Diff]—highlighting items that moved from “To be confirmed” to “Confirmed” alongside the client's exact quoted answer.]
]

#num-card("2", teal, "Domain-Specific Scoping Profiles & Deterministic Rule Packs")[
  #para[#text(weight: "bold", fill: navy)[What it adds:] BriefReady will introduce 5 selectable project profiles—#text(weight: "bold", fill: navy)[Landing Page], #text(weight: "bold", fill: navy)[E-Commerce], #text(weight: "bold", fill: navy)[SaaS Dashboard], #text(weight: "bold", fill: navy)[Mobile App], and #text(weight: "bold", fill: navy)[API / Backend]—backed by deterministic Python missing-field checks (for example, verifying payment gateway, currency, and refund rules for E-Commerce) rather than relying solely on the LLM.]
]

#num-card("3", navy, "Contradiction & Scope-Risk Detector + Deterministic Fallback Engine")[
  #para[#text(weight: "bold", fill: navy)[What it adds:] BriefReady will automatically flag conflicting client statements (for example, requesting a “simple 1-page site” alongside “full user login and payment dashboard”) and provide a deterministic Python rule-based fallback analyzer if the NVIDIA NIM API is temporarily slow or rate-limited, ensuring 100% uptime during judging.]
]

// ============================================================================
// CHAPTER 6
// ============================================================================
#heading(level: 1, numbering: "1.")[USABILITY TESTING & RELIABILITY EVIDENCE]

#heading(level: 2, numbering: "1.1")[Automated & Live Verification Status]
#para[No automated unit-test suite is currently committed in the repository (`find` confirms zero `*test*` files in the repo). Production readiness is currently verified through live Vercel health probes (`GET /health`, `GET /api/health/`, `GET /v1/models` returning HTTP 200) and manual end-to-end testing across desktop and mobile viewports (including the `/review/<token>` sign-off flow, quote hover auto-scroll, and multi-format exports).]

#heading(level: 2, numbering: "1.1")[User Testing & Feedback Log]
#para[To validate usability with real builders, the team conducts structured 5-minute task tests (pasting a vague request, editing a “To be confirmed” field, toggling questions, and exporting a PDF):]

#comparison-table(
  ("Tester", "Task Given", "Friction / Confusion Observed", "Fix Applied"),
  (
    ("Tester 1", "[TEAM TO FILL: e.g., Peer developer — paste request & inspect quotes]", "[TEAM TO FILL: e.g., Quote not visible without scrolling]", "[TEAM TO FILL: e.g., Added hover auto-scroll to original message box]"),
    ("Tester 2", "[TEAM TO FILL: e.g., Freelancer — toggle questions & copy list]", "[TEAM TO FILL: e.g., Extra checkmark icons cluttered copy]", "[TEAM TO FILL: e.g., Replaced with clickable numbered bullets 1, 2, 3]"),
    ("Tester 3", "[TEAM TO FILL: e.g., Student — submit /review/<token> on mobile]", "[TEAM TO FILL: e.g., Owner note overflowed card on mobile]", "[TEAM TO FILL: e.g., Fixed text wrapping in ClientReviewSummary.jsx]"),
  ),
)

// ============================================================================
// CHAPTER 7
// ============================================================================
#heading(level: 1, numbering: "1.")[COMPLETE DISCLOSURES & TEAM CONTRIBUTIONS]

#heading(level: 2, numbering: "1.1")[Team Activ8 — Member Contributions (Round 2)]
#participant-grid(
  participant-card("Participant 1 (Team Lead)", navy, (
    ("Full Name", "Pranav Mahendrapant Vasankar"),
    ("Academic Details", "Final Year, B.E. CSE (Data Science), SRTTC, Kamshet"),
    ("Round 2 Work", "Django REST API, NVIDIA NIM integration, exact-quote verification, Celery/Vercel Queues, Neon PostgreSQL, Upstash Redis, Gmail OTP auth, and Vercel production deployment."),
  )),
  participant-card("Participant 2", teal, (
    ("Full Name", "Manasvi Prakash Waghmare"),
    ("Academic Details", "Third Year, B.E. Computer Engineering, SRTTC, Kamshet"),
    ("Round 2 Work", "React + Tailwind CSS 4 UI/UX, StartPage & InteractiveDemo, side-by-side ReviewPage with hover quote auto-scroll, ClientReviewPage, branded PDF/DOCX/MD/TXT exports, and usability testing."),
  )),
)

#heading(level: 2, numbering: "1.1")[Complete Library, API, Dataset & AI Tool Disclosures]
#kv-table((
  ("Backend Libraries:", "Django 5.2.20, celery 5.6.3, kombu 5.6.2, openai 2.54.0, psycopg[binary] 3.3.11, redis 7.4.1, django-cors-headers 4.9.0, python-dotenv 1.2.5, asgiref 3.14.0, packaging 26.4, sqlparse 0.6.1, wheel 0.48.0 (from requirements.txt)."),
  ("Frontend Libraries:", "react 18.3.1, react-dom 18.3.1, vite 6.0.0, tailwindcss 4.0.0, @tailwindcss/vite 4.0.0, @phosphor-icons/react 2.1.7, jspdf 4.2.1, docx 9.22.0, @fontsource-variable/fraunces 6.0.1, @fontsource-variable/inter 5.2.5, @fontsource-variable/plus-jakarta-sans 5.2.5, @fontsource/caveat 6.0.1 (from frontend/package.json)."),
  ("External Services:", "NVIDIA NIM (nvidia/nemotron-3.5-super-vl-120b-a12b), Neon PostgreSQL, Upstash Redis, Vercel (Frontend, Django WSGI, Vercel Queues), and Gmail SMTP (optional OTP delivery)."),
  ("Test / Sample Data:", "Built-in sample client requests (such as informal website, fitness app, and vague 5-word requests) plus multi-message follow-up timelines; no external third-party datasets were used."),
  ("AI & Documentation Tools:", "NVIDIA NIM powers in-app requirement extraction. Antigravity (Hydrogen) assisted with engineering/documentation, and Typst 0.15.1 compiled this official PDF."),
))
