# ML Model Artifact Directory

PREDIXORA AI uses the **exact Random Forest classifier** trained from your real `iot_sensor_telemetry.csv` dataset with these 5 input features in this exact order:

1. `Sensor_Temp_C`
2. `Sensor_Vibration_mm`
3. `Sensor_Voltage_V`
4. `Temperature_Rolling_Mean_12h`
5. `Vibration_Rolling_Std_12h`

Target variable: `Failure_In_24_Hours`

## Exporting / Replacing `model.pkl`

### Option A: Regenerate from your local CSV
```bash
python ml/export_model.py --data /path/to/iot_sensor_telemetry.csv
```

### Option B: Bring your own Google Colab `model.pkl`
In your Colab notebook after `model.fit(X_train, y_train)`, run:
```python
import joblib
joblib.dump(model, "model.pkl")
from google.colab import files
files.download("model.pkl")
```
Then place `model.pkl` right inside `backend/ml/model.pkl` and restart the FastAPI backend.

> **Important:** Make sure the `scikit-learn` version in `backend/requirements.txt` matches the version used to pickle the model, otherwise joblib may raise incompatibility warnings or errors.

## Safe Placeholder Mode
If `model.pkl` is missing or unreadable, the backend stays online and marks `/api/model/status` as `mode: "placeholder"`. Any prediction returned in that state is clearly tagged `is_placeholder: true` so simulated fallback behavior is never mistaken for real model inference.
