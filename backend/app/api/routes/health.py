from fastapi import APIRouter, Depends
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.database import get_db
from app.services.ml_service import ml_service

router = APIRouter(tags=["Health & Model"])


@router.get("/health")
def health_check(db: Session = Depends(get_db)):
    settings = get_settings()
    db_ok = True
    try:
        db.execute(text("SELECT 1"))
    except Exception:
        db_ok = False

    dialect = db.bind.dialect.name if db.bind is not None else "unknown"
    return {
        "status": "ok" if db_ok else "degraded",
        "service": settings.APP_NAME,
        "tagline": settings.APP_TAGLINE,
        "environment": settings.ENVIRONMENT,
        "database_connected": db_ok,
        "database_dialect": dialect,
        "model_mode": "real_model" if ml_service.loaded else "placeholder",
        "model_loaded": ml_service.loaded,
    }


@router.get("/model/status")
def model_status():
    return ml_service.get_status()
