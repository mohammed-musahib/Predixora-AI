"""
Idempotent database initialization & schema verification script for PREDIXORA AI.

Works with both Supabase PostgreSQL (production) and SQLite (local dev).
Does NOT drop, truncate, or modify any existing rows.

Usage:
    python scripts/init_db.py
"""

import os
import sys

from sqlalchemy import inspect, text

BACKEND_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if BACKEND_DIR not in sys.path:
    sys.path.insert(0, BACKEND_DIR)

from app.core.config import get_settings  # noqa: E402
from app.core.database import engine, init_db  # noqa: E402

EXPECTED_TABLES = ["users", "machines", "sensor_readings", "predictions"]


def main() -> None:
    settings = get_settings()
    dialect = engine.dialect.name
    print(f"Environment: {settings.ENVIRONMENT}")
    print(f"Database dialect: {dialect}")

    # Verify connectivity without logging credentials
    with engine.connect() as conn:
        conn.execute(text("SELECT 1"))
    print("Database connectivity: OK")

    init_db()
    inspector = inspect(engine)
    existing = set(inspector.get_table_names())
    missing = [t for t in EXPECTED_TABLES if t not in existing]
    if missing:
        raise RuntimeError(f"Expected tables missing after init_db: {missing}")

    print("Verified tables:", ", ".join(EXPECTED_TABLES))
    print("Database initialization completed safely (no existing data modified).")


if __name__ == "__main__":
    main()
