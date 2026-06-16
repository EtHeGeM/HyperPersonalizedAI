"""Complaint text preprocessing, labeling, and summary analysis."""

from __future__ import annotations

import re
import string
from pathlib import Path

import pandas as pd


NEGATIVE_WORDS = ["yüksek", "çekmiyor", "kopuyor", "yavaş", "iptal", "sorun", "hata", "çözülmedi", "şikayet", "beklediğimden"]
ANGER_WORDS = ["iptal", "çözülmedi", "tekrar", "şikayet"]
CONFUSION_WORDS = ["anlayamadım", "kafam", "net", "farklı", "detay"]


def clean_text(value: object, remove_punctuation: bool = True) -> str:
    """Clean complaint text using lightweight deterministic rules."""
    text = "" if pd.isna(value) else str(value)
    text = text.lower()
    text = re.sub(r"\s+", " ", text).strip()
    if remove_punctuation:
        translation = str.maketrans("", "", string.punctuation)
        text = text.translate(translation)
    return text


def preprocess_text_fields(df: pd.DataFrame) -> pd.DataFrame:
    """Clean complaint and agent note fields and create combined_text."""
    out = df.copy()
    for col in ["complaint_text", "agent_note"]:
        if col not in out.columns:
            out[col] = ""
        out[f"clean_{col}"] = out[col].apply(clean_text)
    out["combined_text"] = (out["clean_complaint_text"] + " " + out["clean_agent_note"]).str.strip()
    return out


def infer_sentiment_emotion_urgency(df: pd.DataFrame) -> pd.DataFrame:
    """Infer sentiment, emotion, and urgency when labels are missing."""
    out = df.copy()

    def sentiment(text: str) -> str:
        score = sum(word in text for word in NEGATIVE_WORDS)
        return "negative" if score >= 2 else "neutral" if score == 1 else "positive"

    def emotion(text: str) -> str:
        if any(word in text for word in ANGER_WORDS):
            return "anger"
        if any(word in text for word in CONFUSION_WORDS):
            return "confusion"
        if any(word in text for word in NEGATIVE_WORDS):
            return "frustration"
        return "neutral"

    if "sentiment_label" not in out.columns:
        out["sentiment_label"] = out["combined_text"].apply(sentiment)
    if "emotion_label" not in out.columns:
        out["emotion_label"] = out["combined_text"].apply(emotion)
    if "urgency_level" not in out.columns:
        out["urgency_level"] = out["sentiment_label"].map({"negative": "high", "neutral": "medium", "positive": "low"}).fillna("medium")
    return out


def add_risk_bands(df: pd.DataFrame) -> pd.DataFrame:
    """Add churn, port-out, complaint, and fatigue risk bands."""
    out = df.copy()
    for col in ["churn_risk_score", "port_out_risk_score", "complaint_risk_score", "campaign_fatigue_score"]:
        band_col = col.replace("_score", "_band")
        out[band_col] = pd.cut(
            out[col],
            bins=[-0.01, 0.30, 0.60, 0.80, 1.0],
            labels=["Low", "Medium", "High", "Critical"],
        ).astype(str)
    return out


def complaint_category_summary(df: pd.DataFrame) -> pd.DataFrame:
    """Summarize complaint categories with business-relevant metrics."""
    summary = (
        df.groupby("complaint_category")
        .agg(
            customer_count=("customer_id", "count"),
            average_churn_risk=("churn_risk_score", "mean"),
            average_port_out_risk=("port_out_risk_score", "mean"),
            unresolved_rate=("resolution_status", lambda s: (s == "unresolved").mean()),
            escalation_rate=("escalation_flag", "mean"),
            average_arpu=("arpu", "mean"),
        )
        .reset_index()
        .sort_values("customer_count", ascending=False)
    )
    for col in ["average_churn_risk", "average_port_out_risk", "unresolved_rate", "escalation_rate", "average_arpu"]:
        summary[col] = summary[col].round(4)
    return summary


def sentiment_emotion_summary(df: pd.DataFrame) -> pd.DataFrame:
    """Summarize sentiment and emotion combinations."""
    summary = (
        df.groupby(["sentiment_label", "emotion_label", "urgency_level"])
        .agg(
            customer_count=("customer_id", "count"),
            average_churn_risk=("churn_risk_score", "mean"),
            average_port_out_risk=("port_out_risk_score", "mean"),
            escalation_rate=("escalation_flag", "mean"),
        )
        .reset_index()
        .sort_values("customer_count", ascending=False)
    )
    for col in ["average_churn_risk", "average_port_out_risk", "escalation_rate"]:
        summary[col] = summary[col].round(4)
    return summary


def save_table(df: pd.DataFrame, path: str | Path) -> Path:
    """Save a CSV table with parent directories."""
    output_path = Path(path)
    output_path.parent.mkdir(parents=True, exist_ok=True)
    df.to_csv(output_path, index=False)
    return output_path
