import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy.exc import IntegrityError

logger = logging.getLogger("predixora.api")

from app.api.routes import (
    analytics,
    auth,
    dashboard,
    health,
    machines,
    predictions,
    reports,
    sensors,
    users,
)
from app.core.config import get_settings
from app.core.database import init_db
from app.services.ml_service import ml_service


@asynccontextmanager
async def lifespan(app: FastAPI):
    init_db()
    ml_service.reload()
    yield


def create_app() -> FastAPI:
    settings = get_settings()
    app = FastAPI(
        title=settings.APP_NAME,
        description=f"{settings.APP_TAGLINE} — Industrial IoT Predictive Maintenance REST API",
        version="1.0.0",
        lifespan=lifespan,
    )

    cors_kwargs = {
        "allow_origins": settings.cors_origins_list,
        "allow_credentials": True,
        "allow_methods": ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
        "allow_headers": ["Authorization", "Content-Type"],
    }
    if settings.cors_origin_regex_clean:
        cors_kwargs["allow_origin_regex"] = settings.cors_origin_regex_clean

    app.add_middleware(CORSMiddleware, **cors_kwargs)

    @app.exception_handler(IntegrityError)
    async def integrity_error_handler(request: Request, exc: IntegrityError):
        return JSONResponse(
            status_code=status.HTTP_409_CONFLICT,
            content={"detail": "A database constraint conflict occurred (duplicate record or invalid reference)."},
        )

    @app.exception_handler(Exception)
    async def unhandled_exception_handler(request: Request, exc: Exception):
        logger.exception("Unhandled error on %s %s", request.method, request.url.path)
        return JSONResponse(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            content={"detail": "An unexpected server error occurred. Please try again later."},
        )

    @app.get("/")
    def root():
        return {
            "name": settings.APP_NAME,
            "tagline": settings.APP_TAGLINE,
            "docs": "/docs",
            "health": "/api/health",
        }

    api_prefix = "/api"
    app.include_router(health.router, prefix=api_prefix)
    app.include_router(auth.router, prefix=api_prefix)
    app.include_router(users.router, prefix=api_prefix)
    app.include_router(dashboard.router, prefix=api_prefix)
    app.include_router(machines.router, prefix=api_prefix)
    app.include_router(sensors.router, prefix=api_prefix)
    app.include_router(predictions.router, prefix=api_prefix)
    app.include_router(analytics.router, prefix=api_prefix)
    app.include_router(reports.router, prefix=api_prefix)

    return app


app = create_app()
