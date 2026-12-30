from sqlalchemy import create_engine, event
from sqlalchemy.orm import DeclarativeBase, sessionmaker
from sqlalchemy.pool import NullPool

from app.core.config import get_settings

settings = get_settings()
db_url = settings.sqlalchemy_database_url

connect_args = {}
engine_kwargs: dict = {"pool_pre_ping": True}

if db_url.startswith("sqlite"):
    connect_args["check_same_thread"] = False
elif settings.DB_USE_NULL_POOL:
    # Recommended for Supabase Transaction Pooler (port 6543) to avoid stale pooled connections
    engine_kwargs["poolclass"] = NullPool
else:
    # Sized conservatively for Supabase Session Pooler (port 5432) limits
    engine_kwargs["pool_size"] = 5
    engine_kwargs["max_overflow"] = 5
    engine_kwargs["pool_recycle"] = 300

engine = create_engine(db_url, connect_args=connect_args, **engine_kwargs)

# Enforce foreign key constraints in SQLite during local development/tests
if db_url.startswith("sqlite"):
    @event.listens_for(engine, "connect")
    def _set_sqlite_pragma(dbapi_connection, connection_record):
        cursor = dbapi_connection.cursor()
        cursor.execute("PRAGMA foreign_keys=ON")
        cursor.close()


SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


class Base(DeclarativeBase):
    pass


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def init_db() -> None:
    # Ensure all ORM models are registered before create_all
    from app.models import machine, prediction, sensor_reading, user  # noqa: F401
    Base.metadata.create_all(bind=engine)
