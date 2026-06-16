"""Customer signal segmentation for complaint-to-action analytics."""

from __future__ import annotations

import pandas as pd


def _dominant(series: pd.Series) -> str:
    return str(series.mode(dropna=True).iloc[0]) if not series.mode(dropna=True).empty else "Unknown"


def build_customer_signal_segments(df: pd.DataFrame) -> pd.DataFrame:
    """Create practical Telco segments from risk, complaint, IVR, and product signals."""
    definitions = [
        ("High churn + negative complaint", (df["churn_risk_score"] >= 0.60) & (df["sentiment_label"] == "negative"), "Repair trust before any sales action."),
        ("High churn + high customer value", (df["churn_risk_score"] >= 0.60) & (df["customer_value_score"] >= 0.65), "Senior retention review and root-cause diagnosis."),
        ("High port-out + cancellation intent", (df["port_out_risk_score"] >= 0.60) & (df["ivr_predicted_intent"].eq("cancel_intent")), "Human save desk escalation."),
        ("High propensity + low complaint risk", (df.filter(like="propensity_").max(axis=1) >= 0.70) & (df["complaint_risk_score"] < 0.35), "Permission-based soft cross-sell."),
        ("High fatigue + negative sentiment", (df["campaign_fatigue_score"] >= 0.60) & (df["sentiment_label"] == "negative"), "No sales; reduce contact pressure."),
        ("New customer + unresolved complaint", (df["tenure_months"] <= 6) & (df["resolution_status"] == "unresolved"), "Onboarding recovery and first-call resolution."),
        ("Loyal high-value + billing complaint", (df["tenure_months"] >= 36) & (df["customer_value_score"] >= 0.65) & (df["complaint_category"].str.contains("Billing", case=False)), "Bill explanation and package simplification."),
        ("IVR billing path + invoice complaint", (df["last_ivr_path"].eq("Billing")) & (df["complaint_category"].isin(["Billing complaint", "Payment / invoice issue"])), "Improve IVR bill explanation journey."),
        ("Dealer package-change + package confusion", (df["dealer_last_screen"].eq("Package Change")) & (df["complaint_category"].eq("Package confusion")), "Dealer screen clarity and package summary."),
        ("Multi-product + service dissatisfaction", (df["product_count"] >= 4) & (df["complaint_category"].eq("Customer service dissatisfaction")), "Service recovery for valuable multi-product relationship."),
    ]
    rows: list[dict[str, object]] = []
    for name, mask, priority in definitions:
        subset = df.loc[mask]
        rows.append(
            {
                "segment_name": name,
                "customer_count": int(len(subset)),
                "average_churn_risk": round(float(subset["churn_risk_score"].mean()), 4) if len(subset) else 0,
                "average_port_out_risk": round(float(subset["port_out_risk_score"].mean()), 4) if len(subset) else 0,
                "average_arpu": round(float(subset["arpu"].mean()), 2) if len(subset) else 0,
                "dominant_complaint_category": _dominant(subset["complaint_category"]) if len(subset) else "None",
                "dominant_sentiment": _dominant(subset["sentiment_label"]) if len(subset) else "None",
                "dominant_channel": _dominant(subset["last_channel"]) if len(subset) else "None",
                "recommended_business_priority": priority,
            }
        )
    return pd.DataFrame(rows).sort_values(["customer_count", "average_churn_risk"], ascending=False)
