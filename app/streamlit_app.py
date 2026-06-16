"""Streamlit dashboard for the Complaint-to-Action Telco training project."""

from pathlib import Path

import pandas as pd
import streamlit as st


PROJECT_ROOT = Path(__file__).resolve().parents[1]
TABLE_DIR = PROJECT_ROOT / "outputs" / "tables"
PROMPT_DIR = PROJECT_ROOT / "outputs" / "prompts"


st.set_page_config(page_title="Complaint-to-Action Telco NBA", layout="wide")
st.title("Complaint-to-Action Analytics Pipeline")
st.caption("Trust-based Telco Next Best Action training dashboard")


def read_csv(name: str) -> pd.DataFrame:
    """Read a required output table."""
    path = TABLE_DIR / name
    if not path.exists():
        st.warning(f"Missing table: {path}")
        return pd.DataFrame()
    return pd.read_csv(path)


nba = read_csv("next_best_action_recommendations.csv")
segments = read_csv("customer_signal_segments.csv")
category_summary = read_csv("complaint_category_summary.csv")
sentiment_summary = read_csv("sentiment_emotion_summary.csv")
case_cards = read_csv("final_training_case_cards.csv")

tabs = st.tabs(["Overview", "Complaint Analytics", "Customer Segments", "Next Best Action", "Prompt Templates"])

with tabs[0]:
    if not nba.empty:
        c1, c2, c3, c4 = st.columns(4)
        c1.metric("Total customers", f"{len(nba):,}")
        c2.metric("Avg churn risk", f"{nba['churn_risk_score'].mean():.1%}")
        c3.metric("Avg port-out risk", f"{nba['port_out_risk_score'].mean():.1%}")
        c4.metric("Unresolved complaints", f"{(nba['resolution_status'] == 'unresolved').mean():.1%}")
        col1, col2 = st.columns(2)
        col1.bar_chart(nba["complaint_category"].value_counts())
        col2.bar_chart(nba["sentiment_label"].value_counts())

with tabs[1]:
    st.subheader("Complaint Category Summary")
    st.dataframe(category_summary, use_container_width=True)
    st.subheader("Sentiment / Emotion Summary")
    st.dataframe(sentiment_summary, use_container_width=True)
    if not nba.empty:
        col1, col2 = st.columns(2)
        col1.bar_chart(nba["urgency_level"].value_counts())
        col2.bar_chart(nba["emotion_label"].value_counts())

with tabs[2]:
    st.subheader("Customer Signal Segments")
    st.dataframe(segments, use_container_width=True)
    st.subheader("Workshop Case Cards")
    st.dataframe(case_cards, use_container_width=True)

with tabs[3]:
    if not nba.empty:
        risk_bands = sorted(nba["churn_risk_band"].dropna().unique())
        categories = sorted(nba["complaint_category"].dropna().unique())
        sentiments = sorted(nba["sentiment_label"].dropna().unique())
        col1, col2, col3 = st.columns(3)
        selected_risk = col1.multiselect("Churn risk band", risk_bands, default=risk_bands)
        selected_category = col2.multiselect("Complaint category", categories, default=categories)
        selected_sentiment = col3.multiselect("Sentiment", sentiments, default=sentiments)
        filtered = nba[
            nba["churn_risk_band"].isin(selected_risk)
            & nba["complaint_category"].isin(selected_category)
            & nba["sentiment_label"].isin(selected_sentiment)
        ]
        st.dataframe(
            filtered[
                [
                    "customer_id",
                    "complaint_category",
                    "sentiment_label",
                    "churn_risk_score",
                    "port_out_risk_score",
                    "next_best_action",
                    "action_priority",
                    "recommended_channel",
                    "trust_guardrail",
                ]
            ].head(500),
            use_container_width=True,
        )

with tabs[4]:
    prompt_files = sorted(PROMPT_DIR.glob("*.txt"))
    if prompt_files:
        selected_prompt = st.selectbox("Prompt template", prompt_files, format_func=lambda p: p.name)
        st.text_area("Template", selected_prompt.read_text(encoding="utf-8"), height=360)
    if not nba.empty:
        customer_id = st.selectbox("Select customer for context", nba["customer_id"].head(200))
        row = nba[nba["customer_id"] == customer_id].iloc[0]
        st.json(
            {
                "customer_id": row["customer_id"],
                "complaint": row["complaint_text"],
                "sentiment": row["sentiment_label"],
                "churn_risk": row["churn_risk_score"],
                "recommended_action": row["next_best_action"],
                "trust_guardrail": row["trust_guardrail"],
            }
        )
