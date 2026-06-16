"""EDA and marketing segmentation helpers for Telco churn analysis."""

from pathlib import Path

import matplotlib.pyplot as plt
import pandas as pd
import seaborn as sns


def ensure_output_dir(output_dir: str | Path = "outputs") -> Path:
    """Create and return the output directory."""
    path = Path(output_dir)
    path.mkdir(parents=True, exist_ok=True)
    return path


def churn_rate_table(df: pd.DataFrame, group_col: str) -> pd.DataFrame:
    """Calculate count and churn rate by a categorical or binned column."""
    table = (
        df.groupby(group_col, dropna=False)
        .agg(customers=("ChurnBinary", "size"), churn_rate=("ChurnBinary", "mean"))
        .reset_index()
        .sort_values("churn_rate", ascending=False)
    )
    table["churn_rate"] = table["churn_rate"].round(4)
    return table


def save_churn_bar(df: pd.DataFrame, group_col: str, title: str, filename: str, output_dir: str | Path = "outputs") -> Path:
    """Save a churn-rate bar chart for one grouping column."""
    output_path = ensure_output_dir(output_dir) / filename
    table = churn_rate_table(df, group_col)
    plt.figure(figsize=(9, 5))
    sns.barplot(data=table, x=group_col, y="churn_rate", color="#2f80ed")
    plt.title(title)
    plt.ylabel("Churn rate")
    plt.xlabel(group_col)
    plt.xticks(rotation=25, ha="right")
    plt.ylim(0, max(0.05, table["churn_rate"].max() * 1.2))
    plt.tight_layout()
    plt.savefig(output_path, dpi=160)
    plt.close()
    return output_path


def save_churn_distribution(df: pd.DataFrame, output_dir: str | Path = "outputs") -> Path:
    """Save churn count distribution chart."""
    output_path = ensure_output_dir(output_dir) / "churn_distribution.png"
    plt.figure(figsize=(6, 4))
    sns.countplot(data=df, x="Churn", palette=["#4f8f6f", "#c94f4f"], hue="Churn", legend=False)
    plt.title("Customer churn distribution")
    plt.xlabel("Churn")
    plt.ylabel("Customers")
    plt.tight_layout()
    plt.savefig(output_path, dpi=160)
    plt.close()
    return output_path


def save_distribution_by_churn(df: pd.DataFrame, value_col: str, filename: str, output_dir: str | Path = "outputs") -> Path:
    """Save a numeric distribution chart split by churn status."""
    output_path = ensure_output_dir(output_dir) / filename
    plt.figure(figsize=(8, 5))
    sns.histplot(data=df, x=value_col, hue="Churn", kde=True, bins=30, element="step")
    plt.title(f"{value_col} distribution by churn")
    plt.tight_layout()
    plt.savefig(output_path, dpi=160)
    plt.close()
    return output_path


def build_segment_summary(df: pd.DataFrame) -> pd.DataFrame:
    """Create practical churn segments with business interpretation and recommended actions."""
    segments = [
        ("New customers", df["tenure"].between(0, 6), "Early relationship is not yet habitual.", "Onboarding support journey and first 90-day satisfaction check."),
        ("Mid-tenure customers", df["tenure"].between(7, 24), "Customer has enough experience to compare value.", "Usage review and plan-fit recommendation."),
        ("Loyal customers", df["tenure"].gt(24), "Long relationship, but still sensitive to price and service quality.", "Recognition message and service quality reassurance."),
        ("High monthly charge customers", df["MonthlyCharges"].ge(df["MonthlyCharges"].quantile(0.75)), "High bill can create value-for-money concern.", "Transparent bill optimization and bundle review."),
        ("Month-to-month contract customers", df["Contract"].eq("Month-to-month"), "Low commitment makes switching easier.", "Flexible loyalty benefit without pressure."),
        ("Electronic check payment customers", df["PaymentMethod"].eq("Electronic check"), "Manual payment pattern may signal friction.", "Offer easy autopay setup with clear consent."),
        ("Fiber optic internet customers", df["InternetService"].eq("Fiber optic"), "Premium service customers may be sensitive to expectations.", "Proactive experience check and technical quality support."),
        ("Customers with no tech support", df["TechSupport"].eq("No"), "Lack of support may increase unresolved issues.", "Educational tech support bundle offer."),
        ("Customers with no online security", df["OnlineSecurity"].eq("No"), "Lower perceived digital protection.", "Security education and optional online security trial."),
    ]
    rows = []
    for name, mask, interpretation, action in segments:
        subset = df.loc[mask]
        rows.append(
            {
                "segment": name,
                "customers": int(len(subset)),
                "churn_rate": round(float(subset["ChurnBinary"].mean()), 4) if len(subset) else 0,
                "average_monthly_charge": round(float(subset["MonthlyCharges"].mean()), 2) if len(subset) else 0,
                "average_tenure": round(float(subset["tenure"].mean()), 2) if len(subset) else 0,
                "business_interpretation": interpretation,
                "recommended_marketing_action": action,
            }
        )
    return pd.DataFrame(rows).sort_values("churn_rate", ascending=False)
