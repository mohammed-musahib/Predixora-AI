"""
Machine learning inference service for PREDIXORA AI.

Strictly enforces the exact 5-feature order used by the user's Google Colab
Random Forest model:
  1. Sensor_Temp_C
  2. Sensor_Vibration_mm
  3. Sensor_Voltage_V
  4. Temperature_Rolling_Mean_12h
  5. Vibration_Rolling_Std_12h

If model.pkl is unavailable, returns an explicit placeholder state
(is_placeholder=True) — never inventing accuracy or silently faking ML output.
"""

import json
import os
from typing import Any, Optional

import joblib
import pandas as pd

from app.core.config import get_settings

FEATURE_ORDER = [
    "Sensor_Temp_C",
    "Sensor_Vibration_mm",
    "Sensor_Voltage_V",
    "Temperature_Rolling_Mean_12h",
    "Vibration_Rolling_Std_12h",
]

BASE_BACKEND_DIR = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))


class MLService:
    def __init__(self) -> None:
        self.model: Any = None
        self.metadata: Optional[dict[str, Any]] = None
        self.load_error: Optional[str] = None
        self.loaded: bool = False
        self.reload()

    def _resolve_path(self, configured: str) -> str:
        if os.path.isabs(configured):
            return configured
        return os.path.join(BASE_BACKEND_DIR, configured)

    def reload(self) -> None:
        settings = get_settings()
        model_path = self._resolve_path(settings.MODEL_PATH)
        meta_path = self._resolve_path(settings.MODEL_METADATA_PATH)

        self.model = None
        self.metadata = None
        self.load_error = None
        self.loaded = False

        if os.path.exists(meta_path):
            try:
                with open(meta_path, "r", encoding="utf-8") as f:
                    self.metadata = json.load(f)
            except Exception as exc:  # pragma: no cover - defensive
                self.load_error = f"Failed to read model metadata: {exc}"

        if not os.path.exists(model_path):
            self.load_error = (
                f"Model file not found at '{model_path}'. "
                "Place your exported model.pkl in backend/ml/model.pkl or run `python ml/export_model.py`."
            )
            return

        try:
            self.model = joblib.load(model_path)
            self.loaded = True
        except Exception as exc:
            self.load_error = f"Failed to load model.pkl: {exc}"

    def get_status(self) -> dict[str, Any]:
        return {
            "loaded": self.loaded,
            "mode": "real_model" if self.loaded else "placeholder",
            "model_name": (self.metadata or {}).get("model_name", "RandomForestClassifier"),
            "model_version": (self.metadata or {}).get("model_version", "rf-colab-v1.0" if self.loaded else "placeholder-no-pkl"),
            "feature_order": FEATURE_ORDER,
            "target_column": "Failure_In_24_Hours",
            "load_error": self.load_error,
            "dataset_summary": (self.metadata or {}).get("dataset_summary"),
            "evaluation_at_default_threshold": (self.metadata or {}).get("evaluation_at_default_threshold"),
            "feature_importances": (self.metadata or {}).get("feature_importances", []),
            "feature_baselines": (self.metadata or {}).get("feature_baselines", {}),
            "honest_notes": (self.metadata or {}).get("honest_notes"),
        }

    def predict(
        self,
        *,
        sensor_temp_c: float,
        sensor_vibration_mm: float,
        sensor_voltage_v: float,
        temperature_rolling_mean_12h: float,
        vibration_rolling_std_12h: float,
        threshold: float = 0.50,
    ) -> dict[str, Any]:
        row = {
            "Sensor_Temp_C": float(sensor_temp_c),
            "Sensor_Vibration_mm": float(sensor_vibration_mm),
            "Sensor_Voltage_V": float(sensor_voltage_v),
            "Temperature_Rolling_Mean_12h": float(temperature_rolling_mean_12h),
            "Vibration_Rolling_Std_12h": float(vibration_rolling_std_12h),
        }

        if not self.loaded or self.model is None:
            return {
                "failure_in_24_hours": 0,
                "failure_probability": None,
                "risk_level": "unavailable",
                "threshold_used": threshold,
                "model_version": "placeholder-no-pkl",
                "is_placeholder": True,
                "message": self.load_error or "Model file model.pkl is not loaded.",
            }

        df = pd.DataFrame([row], columns=FEATURE_ORDER)
        if hasattr(self.model, "predict_proba"):
            proba = float(self.model.predict_proba(df)[0][1])
            pred = 1 if proba >= threshold else 0
        else:
            pred = int(self.model.predict(df)[0])
            proba = float(pred)

        if proba >= max(threshold, 0.50):
            risk_level = "critical"
        elif proba >= max(0.20, threshold * 0.5):
            risk_level = "warning"
        else:
            risk_level = "healthy"

        return {
            "failure_in_24_hours": pred,
            "failure_probability": round(proba, 6),
            "risk_level": risk_level,
            "threshold_used": threshold,
            "model_version": (self.metadata or {}).get("model_version", "rf-colab-v1.0"),
            "is_placeholder": False,
        }


ml_service = MLService()
