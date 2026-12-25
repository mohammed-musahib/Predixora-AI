-- PREDIXORA AI — PostgreSQL / Supabase Schema
-- Run this in Supabase SQL Editor if you want to inspect or pre-create tables manually.
-- SQLAlchemy also creates these tables automatically on startup.

CREATE TABLE IF NOT EXISTS users (
    id SERIAL PRIMARY KEY,
    full_name VARCHAR(120) NOT NULL,
    email VARCHAR(255) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    role VARCHAR(40) NOT NULL DEFAULT 'engineer',
    organization VARCHAR(160),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS ix_users_email ON users (email);

CREATE TABLE IF NOT EXISTS machines (
    id SERIAL PRIMARY KEY,
    owner_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    name VARCHAR(140) NOT NULL,
    asset_code VARCHAR(80) NOT NULL,
    machine_type VARCHAR(100) NOT NULL DEFAULT 'Industrial Motor',
    location VARCHAR(160),
    status VARCHAR(32) NOT NULL DEFAULT 'healthy',
    description TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_machines_owner_asset_code UNIQUE (owner_id, asset_code)
);

CREATE INDEX IF NOT EXISTS ix_machines_owner_id ON machines (owner_id);

CREATE TABLE IF NOT EXISTS sensor_readings (
    id SERIAL PRIMARY KEY,
    machine_id INTEGER NOT NULL REFERENCES machines(id) ON DELETE CASCADE,
    recorded_at TIMESTAMPTZ NOT NULL,
    sensor_temp_c DOUBLE PRECISION NOT NULL,
    sensor_vibration_mm DOUBLE PRECISION NOT NULL,
    sensor_voltage_v DOUBLE PRECISION NOT NULL,
    temperature_rolling_mean_12h DOUBLE PRECISION,
    vibration_rolling_std_12h DOUBLE PRECISION,
    source VARCHAR(32) NOT NULL DEFAULT 'manual',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS ix_sensor_readings_machine_time
    ON sensor_readings (machine_id, recorded_at DESC);

CREATE TABLE IF NOT EXISTS predictions (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    machine_id INTEGER NOT NULL REFERENCES machines(id) ON DELETE CASCADE,
    sensor_reading_id INTEGER REFERENCES sensor_readings(id) ON DELETE SET NULL,
    sensor_temp_c DOUBLE PRECISION NOT NULL,
    sensor_vibration_mm DOUBLE PRECISION NOT NULL,
    sensor_voltage_v DOUBLE PRECISION NOT NULL,
    temperature_rolling_mean_12h DOUBLE PRECISION NOT NULL,
    vibration_rolling_std_12h DOUBLE PRECISION NOT NULL,
    failure_in_24_hours INTEGER NOT NULL,
    failure_probability DOUBLE PRECISION,
    risk_level VARCHAR(24) NOT NULL,
    threshold_used DOUBLE PRECISION NOT NULL DEFAULT 0.50,
    model_version VARCHAR(64) NOT NULL,
    is_placeholder BOOLEAN NOT NULL DEFAULT FALSE,
    recommendation TEXT NOT NULL,
    predicted_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS ix_predictions_user_time
    ON predictions (user_id, predicted_at DESC);

CREATE INDEX IF NOT EXISTS ix_predictions_machine_time
    ON predictions (machine_id, predicted_at DESC);
