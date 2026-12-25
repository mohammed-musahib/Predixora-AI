"""
Generate grounded maintenance recommendations based on actual prediction output
and the feature baselines computed from the real telemetry training split.
"""

from typing import Optional


def build_recommendation(
    *,
    failure_in_24_hours: int,
    failure_probability: Optional[float],
    is_placeholder: bool,
    sensor_temp_c: float,
    sensor_vibration_mm: float,
    sensor_voltage_v: float,
    temperature_rolling_mean_12h: float,
    vibration_rolling_std_12h: float,
    baselines: Optional[dict] = None,
) -> str:
    if is_placeholder:
        return (
            "PLACEHOLDER MODE: backend/ml/model.pkl is not loaded, so no ML prediction was executed. "
            "Add your exported Random Forest model.pkl file and restart the backend to enable real inference."
        )

    flags: list[str] = []
    temp_p95 = ((baselines or {}).get("Sensor_Temp_C") or {}).get("p95", 78.0)
    vib_p95 = ((baselines or {}).get("Sensor_Vibration_mm") or {}).get("p95", 2.0)
    tmean_p95 = ((baselines or {}).get("Temperature_Rolling_Mean_12h") or {}).get("p95", 72.0)
    vstd_p95 = ((baselines or {}).get("Vibration_Rolling_Std_12h") or {}).get("p95", 0.5)

    if sensor_vibration_mm >= vib_p95:
        flags.append("Elevated vibration — inspect bearings, alignment, and mounting bolts.")
    if temperature_rolling_mean_12h >= tmean_p95:
        flags.append("Sustained 12-hour heating trend — check lubrication, airflow, and cooling fan.")
    elif sensor_temp_c >= temp_p95:
        flags.append("High instantaneous temperature spike — verify motor load and ambient cooling.")
    if vibration_rolling_std_12h >= vstd_p95:
        flags.append("Rising 12-hour vibration variance — watch for intermittent mechanical looseness.")
    if sensor_voltage_v < 205 or sensor_voltage_v > 235:
        flags.append("Supply voltage outside typical 205–235 V band — inspect power feed stability.")

    prob_pct = f"{failure_probability * 100:.1f}%" if failure_probability is not None else "N/A"

    if failure_in_24_hours == 1:
        lead = (
            f"ALERT: Potential failure flagged within 24 hours (model probability: {prob_pct}). "
            "Schedule an immediate physical inspection and plan controlled shutdown if readings remain high."
        )
    elif failure_probability is not None and failure_probability >= 0.20:
        lead = (
            f"WATCH: Below alert threshold but elevated model probability ({prob_pct}). "
            "Increase inspection frequency and review the next 12-hour sensor trend."
        )
    else:
        lead = (
            f"NORMAL: No failure predicted within 24 hours (model probability: {prob_pct}). "
            "Continue routine monitoring on vibration and 12-hour rolling temperature averages."
        )

    if flags:
        return lead + " Notes: " + " ".join(flags)
    return lead
