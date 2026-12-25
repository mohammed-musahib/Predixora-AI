"""
Export the exact Random Forest predictive maintenance model from the user's
real IoT telemetry CSV using the same logic as predictive_maintenance_final.ipynb / run_project.py.

Usage:
    python ml/export_model.py
    python ml/export_model.py --data path/to/iot_sensor_telemetry.csv
"""

import argparse
import json
import os
from datetime import datetime, timezone

import joblib
import numpy as np
import pandas as pd
import sklearn
from sklearn.ensemble import RandomForestClassifier
from sklearn.metrics import (
    accuracy_score,
    classification_report,
    confusion_matrix,
    f1_score,
    precision_score,
    recall_score,
)

FEATURE_COLUMNS = [
    "Sensor_Temp_C",
    "Sensor_Vibration_mm",
    "Sensor_Voltage_V",
    "Temperature_Rolling_Mean_12h",
    "Vibration_Rolling_Std_12h",
]
TARGET_COLUMN = "Failure_In_24_Hours"

DEFAULT_CSV_CANDIDATES = [
    os.path.join(os.path.dirname(os.path.abspath(__file__)), "iot_sensor_telemetry.csv"),
    os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "data", "iot_sensor_telemetry.csv"),
]


def resolve_csv_path(explicit_path: str | None) -> str:
    candidate_explicit = explicit_path or os.environ.get("TELEMETRY_CSV_PATH")
    if candidate_explicit:
        if not os.path.exists(candidate_explicit):
            raise FileNotFoundError(f"Dataset CSV not found: {candidate_explicit}")
        return candidate_explicit
    for candidate in DEFAULT_CSV_CANDIDATES:
        if os.path.exists(candidate):
            return candidate
    raise FileNotFoundError(
        "Could not locate iot_sensor_telemetry.csv. "
        "Pass --data path/to/iot_sensor_telemetry.csv or set TELEMETRY_CSV_PATH."
    )


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--data", type=str, default=None, help="Path to iot_sensor_telemetry.csv")
    args = parser.parse_args()

    out_dir = os.path.dirname(os.path.abspath(__file__))
    csv_path = resolve_csv_path(args.data)

    # Exact preprocessing from run_project.py / Colab notebook
    df = pd.read_csv(csv_path)
    df.columns = df.columns.str.strip()
    raw_rows, raw_cols = df.shape

    df["Timestamp"] = pd.to_datetime(df["Timestamp"])
    df = df.sort_values(by="Timestamp").reset_index(drop=True)

    df["Temperature_Rolling_Mean_12h"] = df["Sensor_Temp_C"].rolling(window=12).mean()
    df["Vibration_Rolling_Std_12h"] = df["Sensor_Vibration_mm"].rolling(window=12).std()
    df = df.dropna().reset_index(drop=True)
    rows_after_rolling = len(df)

    df[TARGET_COLUMN] = df["Catastrophic_Failure"].shift(-24)
    df = df.iloc[:-24].copy().reset_index(drop=True)
    df = df.drop(columns=["Catastrophic_Failure"])

    X = df[FEATURE_COLUMNS]
    y = df[TARGET_COLUMN].astype(int)

    split_index = int(len(df) * 0.80)
    X_train, y_train = X.iloc[:split_index], y.iloc[:split_index]
    X_test, y_test = X.iloc[split_index:], y.iloc[split_index:]

    model = RandomForestClassifier(
        n_estimators=300,
        class_weight="balanced",
        random_state=42,
        min_samples_leaf=2,
        n_jobs=-1,
    )
    model.fit(X_train, y_train)
    y_pred = model.predict(X_test)
    y_proba = model.predict_proba(X_test)[:, 1]

    cm = confusion_matrix(y_test, y_pred).tolist()
    report = classification_report(y_test, y_pred, output_dict=True, zero_division=0)

    importances = [
        {"feature": feat, "importance": round(float(val), 6)}
        for feat, val in zip(FEATURE_COLUMNS, model.feature_importances_)
    ]
    importances.sort(key=lambda item: item["importance"], reverse=True)

    feature_baselines = {
        col: {
            "mean": round(float(X_train[col].mean()), 4),
            "std": round(float(X_train[col].std()), 4),
            "min": round(float(X[col].min()), 4),
            "max": round(float(X[col].max()), 4),
            "p95": round(float(X_train[col].quantile(0.95)), 4),
        }
        for col in FEATURE_COLUMNS
    }

    model_path = os.path.join(out_dir, "model.pkl")
    meta_path = os.path.join(out_dir, "model_metadata.json")
    joblib.dump(model, model_path)

    acc_val = float(accuracy_score(y_test, y_pred))
    prec_val = float(precision_score(y_test, y_pred, zero_division=0))
    rec_val = float(recall_score(y_test, y_pred, zero_division=0))
    f1_val = float(f1_score(y_test, y_pred, zero_division=0))
    tn, fp, fn, tp = int(cm[0][0]), int(cm[0][1]), int(cm[1][0]), int(cm[1][1])

    metadata = {
        "model_name": "RandomForestClassifier",
        "model_version": "rf-colab-v1.0",
        "source_dataset": os.path.basename(csv_path),
        "exported_at_utc": datetime.now(timezone.utc).isoformat(),
        "sklearn_version": sklearn.__version__,
        "pandas_version": pd.__version__,
        "numpy_version": np.__version__,
        "hyperparameters": {
            "n_estimators": 300,
            "class_weight": "balanced",
            "random_state": 42,
            "min_samples_leaf": 2,
        },
        "feature_order": FEATURE_COLUMNS,
        "target_column": TARGET_COLUMN,
        "dataset_summary": {
            "raw_rows": int(raw_rows),
            "raw_columns": int(raw_cols),
            "rows_after_rolling": int(rows_after_rolling),
            "final_rows": int(len(df)),
            "train_rows": int(len(X_train)),
            "test_rows": int(len(X_test)),
            "total_normal": int((y == 0).sum()),
            "total_failures": int((y == 1).sum()),
            "train_normal": int((y_train == 0).sum()),
            "train_failures": int((y_train == 1).sum()),
            "test_normal": int((y_test == 0).sum()),
            "test_failures": int((y_test == 1).sum()),
            "start_timestamp": str(df.iloc[0]["Timestamp"]),
            "train_end_timestamp": str(df.iloc[split_index - 1]["Timestamp"]),
            "test_start_timestamp": str(df.iloc[split_index]["Timestamp"]),
            "end_timestamp": str(df.iloc[-1]["Timestamp"]),
        },
        "evaluation_at_default_threshold": {
            "threshold": 0.5,
            "accuracy": acc_val,
            "precision_class_1": prec_val,
            "recall_class_1": rec_val,
            "f1_class_1": f1_val,
            "confusion_matrix": cm,
            "max_test_probability": round(float(y_proba.max()), 6),
            "classification_report": report,
        },
        "feature_importances": importances,
        "feature_baselines": feature_baselines,
        "honest_notes": (
            f"Evaluated on the chronological final 20% test split ({len(X_test):,} hours, "
            f"{int((y_test == 1).sum())} positive pre-failure events) using scikit-learn {sklearn.__version__}. "
            f"Confusion matrix: TN={tn}, FP={fp}, FN={fn}, TP={tp} "
            f"(precision={prec_val:.2f}, recall={rec_val:.2f}, F1={f1_val:.2f}, accuracy={acc_val:.4f}). "
            "Because only 12 positive examples appeared in training, evaluate alerts cautiously and validate with more failure records."
        ),
    }

    with open(meta_path, "w", encoding="utf-8") as f:
        json.dump(metadata, f, indent=2)

    print("Exported real model successfully!")
    print(f" - Model:    {model_path} ({os.path.getsize(model_path):,} bytes)")
    print(f" - Metadata: {meta_path}")
    print(f" - Features: {FEATURE_COLUMNS}")
    print(f" - Accuracy: {metadata['evaluation_at_default_threshold']['accuracy']:.6f}")
    print(f" - Recall:   {metadata['evaluation_at_default_threshold']['recall_class_1']:.4f}")
    print(f" - CM:       {cm}")
    print(f" - Max p(1): {metadata['evaluation_at_default_threshold']['max_test_probability']:.6f}")


if __name__ == "__main__":
    main()
