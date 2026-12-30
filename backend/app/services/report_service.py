"""
Real downloadable PDF report generator powered by ReportLab.
Produces clean, dark-header industrial PDF reports for fleet summaries and individual machines.
"""

import html
import io
from datetime import datetime, timezone
from typing import Iterable, Optional

from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle


PRIMARY = colors.HexColor("#0F172A")
ACCENT = colors.HexColor("#0284C7")
ALERT = colors.HexColor("#DC2626")
OK = colors.HexColor("#059669")
MUTED = colors.HexColor("#475569")
LIGHT_BG = colors.HexColor("#F1F5F9")
BORDER = colors.HexColor("#CBD5E1")


def _styles():
    base = getSampleStyleSheet()
    return {
        "brand": ParagraphStyle("brand", parent=base["Normal"], fontSize=9, textColor=ACCENT, spaceAfter=2, leading=11),
        "title": ParagraphStyle("title", parent=base["Heading1"], fontSize=20, textColor=PRIMARY, spaceAfter=4, leading=24),
        "sub": ParagraphStyle("sub", parent=base["Normal"], fontSize=9.5, textColor=MUTED, spaceAfter=12, leading=13),
        "h2": ParagraphStyle("h2", parent=base["Heading2"], fontSize=12.5, textColor=PRIMARY, spaceBefore=12, spaceAfter=6),
        "body": ParagraphStyle("body", parent=base["Normal"], fontSize=8.8, textColor=colors.HexColor("#1E293B"), leading=12.5),
        "cell": ParagraphStyle("cell", parent=base["Normal"], fontSize=7.8, textColor=colors.HexColor("#0F172A"), leading=10),
    }


def generate_summary_pdf(
    *,
    user_name: str,
    user_email: str,
    machines: Iterable,
    predictions: Iterable,
    model_status: dict,
    title: str = "PREDIXORA AI — Fleet Health & Prediction Report",
    machine_scope: Optional[object] = None,
) -> bytes:
    buf = io.BytesIO()
    doc = SimpleDocTemplate(
        buf,
        pagesize=A4,
        leftMargin=14 * mm,
        rightMargin=14 * mm,
        topMargin=14 * mm,
        bottomMargin=14 * mm,
        title=title,
    )
    st = _styles()
    story = []

    now_str = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M UTC")
    safe_title = html.escape(title)
    safe_name = html.escape(user_name)
    safe_email = html.escape(user_email)
    safe_mode = html.escape(str(model_status.get("mode", "unknown")))
    safe_version = html.escape(str(model_status.get("model_version", "N/A")))
    story.append(Paragraph("PREDIXORA AI  ·  PREDICT SMARTER. MAINTAIN BETTER.", st["brand"]))
    story.append(Paragraph(safe_title, st["title"]))
    story.append(
        Paragraph(
            f"Prepared for: <b>{safe_name}</b> ({safe_email})  ·  Generated: {now_str}  ·  "
            f"Model mode: <b>{safe_mode}</b> ({safe_version})",
            st["sub"],
        )
    )

    machines_list = list(machines)
    preds_list = list(predictions)
    healthy = sum(1 for m in machines_list if m.status == "healthy")
    alerts = sum(1 for p in preds_list if p.failure_in_24_hours == 1)

    kpi_data = [
        ["Machines", "Healthy", "Total Predictions", "Failure Alerts (24h)"],
        [str(len(machines_list)), str(healthy), str(len(preds_list)), str(alerts)],
    ]
    kpi_tbl = Table(kpi_data, colWidths=[45 * mm, 45 * mm, 45 * mm, 45 * mm])
    kpi_tbl.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, 0), PRIMARY),
                ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                ("BACKGROUND", (0, 1), (-1, 1), LIGHT_BG),
                ("TEXTCOLOR", (0, 1), (-1, 1), PRIMARY),
                ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
                ("FONTNAME", (0, 1), (-1, 1), "Helvetica-Bold"),
                ("FONTSIZE", (0, 0), (-1, 0), 8),
                ("FONTSIZE", (0, 1), (-1, 1), 14),
                ("ALIGN", (0, 0), (-1, -1), "CENTER"),
                ("TOPPADDING", (0, 0), (-1, -1), 7),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 7),
                ("GRID", (0, 0), (-1, -1), 0.5, BORDER),
            ]
        )
    )
    story.append(kpi_tbl)
    story.append(Spacer(1, 8))

    if machine_scope is not None:
        story.append(Paragraph("Machine Details", st["h2"]))
        info_rows = [
            ["Name", machine_scope.name, "Asset Code", machine_scope.asset_code],
            ["Type", machine_scope.machine_type, "Status", machine_scope.status.upper()],
            ["Location", machine_scope.location or "—", "Description", machine_scope.description or "—"],
        ]
        info_tbl = Table(info_rows, colWidths=[28 * mm, 62 * mm, 28 * mm, 62 * mm])
        info_tbl.setStyle(
            TableStyle(
                [
                    ("BACKGROUND", (0, 0), (0, -1), LIGHT_BG),
                    ("BACKGROUND", (2, 0), (2, -1), LIGHT_BG),
                    ("FONTNAME", (0, 0), (0, -1), "Helvetica-Bold"),
                    ("FONTNAME", (2, 0), (2, -1), "Helvetica-Bold"),
                    ("FONTSIZE", (0, 0), (-1, -1), 8),
                    ("GRID", (0, 0), (-1, -1), 0.5, BORDER),
                    ("PADDING", (0, 0), (-1, -1), 5),
                ]
            )
        )
        story.append(info_tbl)
    else:
        story.append(Paragraph("Registered Machines", st["h2"]))
        if machines_list:
            m_rows = [["Asset Code", "Name", "Type", "Location", "Status"]]
            for m in machines_list[:30]:
                m_rows.append([m.asset_code, m.name, m.machine_type, m.location or "—", m.status.upper()])
            m_tbl = Table(m_rows, colWidths=[28 * mm, 46 * mm, 38 * mm, 44 * mm, 24 * mm], repeatRows=1)
            m_tbl.setStyle(
                TableStyle(
                    [
                        ("BACKGROUND", (0, 0), (-1, 0), PRIMARY),
                        ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                        ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
                        ("FONTSIZE", (0, 0), (-1, -1), 7.8),
                        ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, LIGHT_BG]),
                        ("GRID", (0, 0), (-1, -1), 0.4, BORDER),
                        ("PADDING", (0, 0), (-1, -1), 5),
                    ]
                )
            )
            story.append(m_tbl)
        else:
            story.append(Paragraph("No machines registered yet.", st["body"]))

    story.append(Paragraph("Recent Prediction History", st["h2"]))
    if preds_list:
        p_rows = [["Timestamp (UTC)", "Machine", "Temp / Vib / Volt", "Prob.", "Result", "Risk"]]
        for p in preds_list[:25]:
            ts = p.predicted_at.strftime("%Y-%m-%d %H:%M") if p.predicted_at else "—"
            prob_txt = f"{p.failure_probability * 100:.1f}%" if p.failure_probability is not None else "N/A"
            res_txt = "ALERT (1)" if p.failure_in_24_hours == 1 else "OK (0)"
            if p.is_placeholder:
                res_txt = "PLACEHOLDER"
            p_rows.append(
                [
                    ts,
                    getattr(p.machine, "asset_code", f"#{p.machine_id}"),
                    f"{p.sensor_temp_c:.1f}C / {p.sensor_vibration_mm:.2f}mm / {p.sensor_voltage_v:.1f}V",
                    prob_txt,
                    res_txt,
                    p.risk_level.upper(),
                ]
            )
        p_tbl = Table(p_rows, colWidths=[30 * mm, 24 * mm, 52 * mm, 20 * mm, 28 * mm, 26 * mm], repeatRows=1)
        p_tbl.setStyle(
            TableStyle(
                [
                    ("BACKGROUND", (0, 0), (-1, 0), PRIMARY),
                    ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                    ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
                    ("FONTSIZE", (0, 0), (-1, -1), 7.5),
                    ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, LIGHT_BG]),
                    ("GRID", (0, 0), (-1, -1), 0.4, BORDER),
                    ("PADDING", (0, 0), (-1, -1), 4.5),
                ]
            )
        )
        story.append(p_tbl)
    else:
        story.append(Paragraph("No predictions have been executed yet.", st["body"]))

    ev = model_status.get("evaluation_at_default_threshold") or {}
    if ev:
        story.append(Paragraph("Model Transparency & Evaluation Notes", st["h2"]))
        story.append(
            Paragraph(
                f"Source dataset: <b>{(model_status.get('dataset_summary') or {}).get('source_dataset', 'iot_sensor_telemetry.csv')}</b>  ·  "
                f"Test accuracy: <b>{ev.get('accuracy', 0) * 100:.2f}%</b>  ·  "
                f"Precision (class 1): <b>{ev.get('precision_class_1', 0):.2f}</b>  ·  "
                f"Recall (class 1): <b>{ev.get('recall_class_1', 0):.2f}</b>  ·  "
                f"F1 (class 1): <b>{ev.get('f1_class_1', 0):.2f}</b>",
                st["body"],
            )
        )
        notes = model_status.get("honest_notes")
        if notes:
            story.append(Spacer(1, 4))
            story.append(Paragraph(notes, st["body"]))

    story.append(Spacer(1, 10))
    story.append(
        Paragraph(
            "Disclaimer: Manual entries and CSV uploads are historical or operator-provided readings, not live IoT streaming hardware data. "
            "Always confirm model alerts with physical maintenance inspection.",
            st["sub"],
        )
    )

    doc.build(story)
    return buf.getvalue()
