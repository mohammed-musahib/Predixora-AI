# PREDIXORA AI

**Predict Smarter. Maintain Better.**

An intelligent predictive maintenance platform that analyses hourly industrial IoT sensor data (`Sensor_Temp_C`, `Sensor_Vibration_mm`, `Sensor_Voltage_V`, and 12-hour rolling features) using machine learning to identify potential equipment failures within the next 24 hours (`Failure_In_24_Hours`).

---

## Project Overview

PREDIXORA AI combines a light industrial enterprise web interface, a FastAPI REST backend, PostgreSQL-compatible persistence, and a real serialized `RandomForestClassifier` trained on `iot_sensor_telemetry.csv`.

> **Transparency Note:** Manual entries and uploaded CSV logs are historical or operator-provided readings — **not** live IoT hardware streams. Evaluation metrics from the original Google Colab model are preserved unmodified (`99.85%` raw accuracy, `0.00` precision, **`0.00` recall warning**, `0.00` F1 at default `0.50` cutoff, CM `[[1990, 0], [3, 0]]`, max test probability `0.4795`).

---

## Features

- **Landing Page:** Asymmetric hero with custom SVG sample telemetry visualization, overview, capabilities, workflow, and tech stack.
- **Authentication:** User registration, login, logout, salted `bcrypt` password hashing, JWT bearer sessions, password visibility toggle, and protected routes.
- **Operations Dashboard:** Personalized greeting, live date, monitoring status, notifications popover, fleet KPIs, machine health breakdown, activity timeline, and operational summary.
- **Machine Management:** Add, edit, delete, inspect, search, and filter equipment by status (`healthy`, `warning`, `critical`, `offline`).
- **Sensor Monitoring:** Manual reading entry, CSV upload with client-side first-5-row preview and validation, server-side 12-hour rolling mean/std calculation, trend chart, and history table.
- **AI Prediction:** Dedicated 5-feature Random Forest inference (`Failure_In_24_Hours`), adjustable probability threshold, timestamped result card, maintenance recommendations, and persisted history.
- **Analytics:** Temperature, vibration (with 12h std), voltage (with `220 V` ref), and prediction history charts; exact 6-decimal Colab feature importance chart & table; confusion matrix; zero-recall warning banner; explicit real-vs-static data badges.
- **Model Diagnosis (`/diagnosis`):** Plain-language metric guide, strict 3-way chronological split verification, Validation Precision-Recall curve, interactive threshold sweep slider, top-8 test probabilities, 5-model honest comparison table, and small-sample limitation notes.
- **Reports:** Fleet and per-machine health summaries with real downloadable **ReportLab PDF** exports.
- **Profile & Settings:** Profile editing, password change (with visibility toggle), and logout.

---

## Technology Stack

| Layer | Technologies |
| --- | --- |
| **Frontend** | React 18, Vite 6, Tailwind CSS 3, Recharts, Lucide React, Manrope & Inter fonts |
| **Backend** | Python 3.12.10, FastAPI 0.115.6, SQLAlchemy 2.0.36, Pydantic v2, PyJWT, bcrypt, ReportLab |
| **Machine Learning** | `scikit-learn==1.6.1`, Pandas 2.2.3, NumPy 2.1.3, joblib (`RandomForestClassifier`, 300 trees) |
| **Database** | PostgreSQL (**Supabase** for production) / SQLite (local development) |
| **Deployment** | GitHub (source), Render (backend), Supabase (database), Vercel (frontend) |

---

## Project Structure

```text
predixora-ai/
├── .gitignore
├── README.md
├── render.yaml
├── backend/
│   ├── .env.example
│   ├── .python-version
│   ├── Dockerfile
│   ├── pytest.ini
│   ├── requirements.txt             # Production dependencies
│   ├── requirements-dev.txt         # Includes pytest + httpx for testing
│   ├── app/
│   │   ├── main.py                  # FastAPI entry point (app.main:app)
│   │   ├── core/                    # config.py, database.py, security.py
│   │   ├── models/                  # users, machines, sensor_readings, predictions
│   │   ├── schemas/                 # Pydantic request/response schemas
│   │   ├── services/                # ml_service, telemetry, recommendations, PDF reports
│   │   └── api/                     # deps.py + routes/
│   ├── ml/
│   │   ├── model.pkl                # Serialized Random Forest model (1.06 MB)
│   │   ├── model_metadata.json      # Exact evaluation metrics & feature importances
│   │   ├── model_diagnosis.json     # Leak-free validation PR curve & comparison results
│   │   ├── export_model.py          # Reproducible export script
│   │   ├── diagnose_and_compare.py  # Leak-free 3-way split diagnosis script
│   │   └── README.md
│   ├── scripts/
│   │   └── init_db.py               # Safe idempotent DB initializer & table verifier
│   ├── sql/
│   │   └── supabase_schema.sql      # PostgreSQL DDL for Supabase SQL Editor
│   └── tests/                       # Pytest integration suite
└── frontend/
    ├── .env.example
    ├── index.html
    ├── package.json
    ├── postcss.config.js
    ├── tailwind.config.js
    ├── vercel.json                  # SPA rewrite rules
    ├── vite.config.js               # Dev proxy (/api -> 127.0.0.1:8000)
    └── src/
        ├── App.jsx
        ├── index.css
        ├── main.jsx
        ├── services/api.js
        ├── context/                 # AuthContext, ToastContext
        ├── components/              # layout/, ui/, auth/, analytics/
        └── pages/                   # Landing, Auth, Dashboard, Machines, Sensors, Predict, Analytics, Diagnosis, Reports, Profile
```

---

## Local Setup Instructions

### 1. Backend Setup (FastAPI + ML)

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\activate
pip install -r requirements-dev.txt

copy .env.example .env
# Generate a strong JWT secret and paste it into backend/.env:
python -c "import secrets; print(secrets.token_urlsafe(48))"

# Safely initialize/verify database tables (never drops existing data)
python scripts/init_db.py
```

**Start Backend:**
```powershell
cd backend
.\.venv\Scripts\uvicorn.exe app.main:app --reload --port 8000
```
- API root: `http://127.0.0.1:8000`
- Swagger UI: `http://127.0.0.1:8000/docs`
- Health check: `http://127.0.0.1:8000/api/health`

**Run Backend Tests:**
```powershell
cd backend
.\.venv\Scripts\pytest.exe
```

### 2. Frontend Setup (React + Vite)

```powershell
cd frontend
npm install
```

**Start Frontend:**
```powershell
cd frontend
npm run dev
```
- Web app: `http://localhost:5173` (Vite proxies `/api` to `http://127.0.0.1:8000` in development).

**Build Frontend for Production:**
```powershell
cd frontend
npm run build
```

---

## Environment Variables

### Backend (`backend/.env` locally, Render env vars in production)

| Variable | Required | Default / Example | Description |
| --- | --- | --- | --- |
| `ENVIRONMENT` | Yes | `development` / `production` | Enables strict production validation for JWT secret & Postgres URL |
| `DATABASE_URL` | Yes (prod) | `sqlite:///./predixora_dev.db` | Supabase PostgreSQL URI in production (`sslmode=require` auto-added for Supabase hosts) |
| `DB_USE_NULL_POOL` | No | `false` | Set `true` when using Supabase Transaction Pooler (port `6543`) |
| `JWT_SECRET_KEY` | Yes (prod) | 32+ char random string | Used to sign JWT tokens; startup fails in production if weak/default |
| `JWT_ALGORITHM` | No | `HS256` | JWT signing algorithm |
| `JWT_EXPIRE_MINUTES` | No | `1440` | Token expiry in minutes (24 hours default) |
| `CORS_ORIGINS` | Yes (prod) | `https://your-app.vercel.app` | Comma-separated exact allowed origins (trailing slashes stripped) |
| `CORS_ORIGIN_REGEX` | No | *(empty)* | Optional regex for Vercel preview URLs |
| `MODEL_PATH` | No | `ml/model.pkl` | Path to serialized Random Forest model relative to `backend/` |
| `MODEL_METADATA_PATH` | No | `ml/model_metadata.json` | Path to evaluation metadata JSON relative to `backend/` |
| `DEFAULT_FAILURE_THRESHOLD` | No | `0.50` | Default probability threshold for binary failure alerts |

### Frontend (`frontend/.env` locally, Vercel env vars in production)

| Variable | Required | Example | Description |
| --- | --- | --- | --- |
| `VITE_API_BASE_URL` | Yes (prod) | `https://predixora-ai-api.onrender.com` | Base URL of the deployed FastAPI backend (leave empty locally to use Vite dev proxy) |

---

## Deployment Checklist (GitHub → Supabase → Render → Vercel)

1. **Supabase:** Create a project, run `backend/sql/supabase_schema.sql` in **SQL Editor**, and copy your PostgreSQL URI.
2. **GitHub:** Push this repository (verify `.env`, `*.db`, `*.csv`, `.venv/`, and `node_modules/` are ignored).
3. **Render:** Create a Blueprint from `render.yaml` (or Web Service with root `backend`, build `pip install -r requirements.txt`, start `uvicorn app.main:app --host 0.0.0.0 --port $PORT`, health check `/api/health`) and configure env vars.
4. **Vercel:** Import repo with root `frontend`, set `VITE_API_BASE_URL` to your Render backend URL, and deploy (`frontend/vercel.json` handles SPA routing).
5. **Final check:** Update Render's `CORS_ORIGINS` to match the final Vercel URL and verify auth, CSV upload, prediction, analytics, diagnosis, and PDF export end to end.
