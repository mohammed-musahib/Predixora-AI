# PREDIXORA AI

**Predict Smarter. Maintain Better.**

An AI-powered predictive maintenance platform that analyses hourly IoT sensor readings (`Sensor_Temp_C`, `Sensor_Vibration_mm`, `Sensor_Voltage_V`, and 12-hour rolling features) to estimate the risk of industrial machine failure within the next 24 hours (`Failure_In_24_Hours`).

---

## Architecture Overview

- **Frontend (`/frontend`):** React 18, Vite 6, Tailwind CSS, Recharts, Lucide React
- **Backend (`/backend`):** Python 3.12, FastAPI, SQLAlchemy 2, Pydantic v2, PyJWT, bcrypt, ReportLab
- **ML Pipeline (`/backend/ml`):** Exact `RandomForestClassifier` (300 trees, `class_weight='balanced'`, `min_samples_leaf=2`, chronological 80/20 split) serialized under `scikit-learn==1.6.1`, plus leak-free validation diagnosis in `model_diagnosis.json`
- **Database:** PostgreSQL (**Supabase** in production via `DATABASE_URL` + `/backend/sql/supabase_schema.sql`), with local SQLite dev support in `backend/.env`

> **Data Honesty Note:** Manual entries and uploaded CSV logs are historical / operator-provided readings, **not** live hardware IoT streams. Model evaluation metrics are preserved unmodified (`99.85%` raw accuracy, `0.00` recall at default `0.50` cutoff, CM `[[1990, 0], [3, 0]]`, max test probability `0.4795`).

---

## Local Development Setup

### 1. Backend (FastAPI + ML)

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\activate
pip install -r requirements-dev.txt

copy .env.example .env
# Generate a strong JWT secret and paste into backend/.env:
python -c "import secrets; print(secrets.token_urlsafe(48))"

# Initialize / verify DB tables safely (never drops data)
python scripts/init_db.py

# Run API server (Swagger docs: http://127.0.0.1:8000/docs)
uvicorn app.main:app --reload --port 8000
```

### 2. Run Backend Tests

```powershell
cd backend
.\.venv\Scripts\pytest.exe
```

### 3. Frontend (React + Vite)

```powershell
cd frontend
npm install
npm run dev
```

Open **http://localhost:5173** (Vite proxies `/api` to `http://127.0.0.1:8000` in dev only).

---

## Production Deployment Checklist

### Step 1 — Database: Supabase PostgreSQL
1. Create a new project in [Supabase](https://supabase.com).
2. Open **SQL Editor** and run `backend/sql/supabase_schema.sql` (SQLAlchemy also creates tables idempotently on startup).
3. Copy your PostgreSQL URI from **Project Settings → Database → Connection string**:
   - **Direct connection (port 5432):** keep `DB_USE_NULL_POOL=false`
   - **Transaction Pooler (port 6543):** set `DB_USE_NULL_POOL=true`
   - SSL (`sslmode=require`) is automatically enforced by `backend/app/core/config.py` for Supabase hosts.
4. *(Optional)* Verify connectivity and tables from your local terminal without touching SQLite:
   ```powershell
   $env:DATABASE_URL="postgresql://..."
   $env:ENVIRONMENT="production"
   $env:JWT_SECRET_KEY="<32+-char-secret>"
   python backend/scripts/init_db.py
   ```

### Step 2 — Source Code: GitHub
1. Confirm `.env`, `backend/.env`, `*.db`, `*.pem`, `*.key`, `backend/.venv/`, and `frontend/node_modules/` are **not** staged (all excluded by `.gitignore`).
2. Confirm `backend/ml/model.pkl`, `backend/ml/model_metadata.json`, and `backend/ml/model_diagnosis.json` **are** committed.
3. Push `predixora-ai` to your GitHub repository.

### Step 3 — Backend: Render
1. Go to [Render](https://render.com) → **New → Blueprint** (auto-reads `render.yaml`), or create a **Web Service** manually:
   - **Root Directory:** `backend`
   - **Runtime:** Python (`3.12.10` pinned in `backend/.python-version`)
   - **Build Command:** `pip install -r requirements.txt`
   - **Start Command:** `uvicorn app.main:app --host 0.0.0.0 --port $PORT`
   - **Health Check Path:** `/api/health`
2. Set environment variables on Render:
   - `ENVIRONMENT` = `production`
   - `DATABASE_URL` = your Supabase PostgreSQL URI
   - `DB_USE_NULL_POOL` = `false` (or `true` if using Supabase Transaction Pooler port `6543`)
   - `JWT_SECRET_KEY` = generated strong 32+ char secret (production startup fails loudly if missing or weak)
   - `CORS_ORIGINS` = exact Vercel production URL (e.g. `https://predixora-ai.vercel.app`)
   - `CORS_ORIGIN_REGEX` = *(optional)* `^https://predixora-ai.*\.vercel\.app$` for Vercel preview deployments
3. Confirm `https://<your-render-service>.onrender.com/api/health` returns `"status": "ok"`, `"database_dialect": "postgresql"`, and `"model_loaded": true`.

### Step 4 — Frontend: Vercel
1. Go to [Vercel](https://vercel.com) → **Add New Project** → import your GitHub repo.
2. Set **Root Directory** to `frontend`.
3. Confirm Framework Preset is **Vite**, Build Command `npm run build`, Output Directory `dist`.
4. Add Environment Variable:
   - `VITE_API_BASE_URL` = `https://<your-render-service>.onrender.com` *(no trailing slash needed — stripped automatically)*
5. `frontend/vercel.json` handles SPA route rewrites (`/dashboard`, `/analytics`, etc.) automatically.
6. After deploy, update Render's `CORS_ORIGINS` to include the final Vercel URL if it differs, then test registration, machine creation, CSV upload, AI prediction, analytics charts, and PDF download end to end.
