# BriefReady

Turn vague client requests into clear, source-grounded project briefs. BriefReady keeps the
client's exact wording visible, separates confirmed facts from unclear phrases and missing
decisions, and suggests prioritised questions to ask before quoting a price.

## Stack

- **Frontend:** React 18, Vite 6, Tailwind CSS 4, Phosphor Icons, Fontsource fonts
- **Backend:** Django 5.2, OpenAI Python SDK, NVIDIA NIM (`nvidia/nemotron-3.5-super-vl-120b-a12b`)
- **Database:** SQLite for Django defaults (the analysis endpoints do not persist client requests)

## Project Structure

```text
BriefReady/
├── BriefReady/          Django project, analysis engine, and API views
├── .frontendcode/       React/Vite frontend
├── documentation/       Project planning and presentation materials
├── requirements.txt     Python dependencies
├── .env.example         Required environment variables (copy to .env)
└── manage.py            Django entry point
```

## Local Setup

### Backend

```bash
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
python manage.py runserver
```

The API runs at `http://127.0.0.1:8000`.

### Frontend

```bash
cd .frontendcode
npm install
cp .env.example .env
npm run dev
```

The frontend runs at `http://127.0.0.1:5173`. In development it calls
`http://127.0.0.1:8000` by default. Set `VITE_API_URL` to override the backend URL.

## Environment Variables

- `LLM_API_KEY`: NVIDIA NIM API key (required)
- `LLM_API_BASE_URL`: defaults to `https://integrate.api.nvidia.com/v1`
- `LLM_MODEL`: defaults to `nvidia/nemotron-3.5-super-vl-120b-a12b`
- `CORS_ALLOWED_ORIGINS`: optional comma-separated list of extra frontend origins
- `VITE_API_URL`: frontend backend base URL for deployment

Never commit `.env` files or API keys.

## API Endpoints

- `GET /api/health/` — health check; reports whether the LLM key is configured
- `POST /api/analyze/` — accepts `{ "text": "client request" }` and returns a normalized analysis

## Golden Rule

BriefReady never presents a guess as a fact. Unclear or unstated requirements stay marked as
**To be confirmed**, and confirmed/unclear findings are validated against the exact original
client wording before they are returned.
