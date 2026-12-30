import pytest
from sqlalchemy.engine import make_url

from app.core.config import Settings

_TEST_SECRET = "test-suite-secret-key-at-least-32-characters-long"


def _make_settings(url: str, env: str = "production") -> Settings:
    return Settings(
        _env_file=None,
        ENVIRONMENT=env,
        DATABASE_URL=url,
        JWT_SECRET_KEY=_TEST_SECRET,
    )


def test_psycopg_v3_url_normalized_to_psycopg2():
    url = "postgresql+psycopg://postgres.projref:p%40ss@aws-0-eu-west-2.pooler.supabase.com:5432/postgres"
    parsed = make_url(_make_settings(url).sqlalchemy_database_url)
    assert parsed.drivername == "postgresql+psycopg2"
    assert parsed.username == "postgres.projref"
    assert parsed.password == "p@ss"
    assert parsed.query.get("sslmode") == "require"


def test_raw_and_preencoded_special_password_chars_match():
    raw_pw = "p@ss#1:2/3?4%5&6+7! end"
    enc_pw = "p%40ss%231%3A2%2F3%3F4%255%266%2B7%21%20end"
    raw_norm = _make_settings(
        f"postgresql://postgres.projref:{raw_pw}@aws-0-eu-west-2.pooler.supabase.com:5432/postgres"
    ).sqlalchemy_database_url
    enc_norm = _make_settings(
        f"postgresql://postgres.projref:{enc_pw}@aws-0-eu-west-2.pooler.supabase.com:5432/postgres"
    ).sqlalchemy_database_url
    assert raw_norm == enc_norm
    parsed = make_url(raw_norm)
    assert parsed.drivername == "postgresql+psycopg2"
    assert parsed.password == raw_pw
    assert parsed.query.get("sslmode") == "require"


def test_postgres_legacy_scheme_and_ssl_rules():
    legacy = "postgres://postgres.projref:sec+psycopg@123@aws-0-eu-west-2.pooler.supabase.com:6543/postgres"
    parsed_legacy = make_url(_make_settings(legacy).sqlalchemy_database_url)
    assert parsed_legacy.drivername == "postgresql+psycopg2"
    assert parsed_legacy.password == "sec+psycopg@123"
    assert parsed_legacy.query.get("sslmode") == "require"

    explicit_ssl = "postgresql://postgres:pw@db.projref.supabase.co:5432/postgres?sslmode=verify-full"
    assert make_url(_make_settings(explicit_ssl).sqlalchemy_database_url).query.get("sslmode") == "verify-full"

    local_pg = "postgresql://dev:pw@localhost:5432/predixora"
    assert "sslmode" not in make_url(_make_settings(local_pg, env="development").sqlalchemy_database_url).query


def test_sqlite_dev_allowed_prod_rejected():
    assert _make_settings("sqlite:///./predixora_dev.db", env="development").sqlalchemy_database_url == (
        "sqlite:///./predixora_dev.db"
    )
    with pytest.raises(ValueError):
        _make_settings("sqlite:///./predixora_dev.db", env="production")
