"""Cleaning and feature engineering helpers for Telco churn analysis."""

from __future__ import annotations

from dataclasses import dataclass

import numpy as np
import pandas as pd
from pandas.api.types import is_numeric_dtype

from src.complaint_analysis import preprocess_text_fields


@dataclass
class PreparedData:
    """Container for cleaned data and model feature metadata."""

    cleaned: pd.DataFrame
    customer_ids: pd.Series
    feature_frame: pd.DataFrame
    target: pd.Series
    categorical_features: list[str]
    numerical_features: list[str]


def clean_telco_data(df: pd.DataFrame) -> pd.DataFrame:
    """Clean raw Telco churn data without mutating the input dataframe."""
    required = {"customerID", "TotalCharges", "Churn", "tenure", "MonthlyCharges"}
    missing = required.difference(df.columns)
    if missing:
        raise ValueError(f"Missing required columns: {sorted(missing)}")

    cleaned = df.copy()
    cleaned["TotalCharges"] = pd.to_numeric(cleaned["TotalCharges"], errors="coerce")
    missing_total = int(cleaned["TotalCharges"].isna().sum())
    if missing_total:
        print(f"TotalCharges missing after numeric conversion: {missing_total}. Filling with 0 for zero-tenure accounts.")
        cleaned["TotalCharges"] = cleaned["TotalCharges"].fillna(0)

    cleaned["ChurnBinary"] = cleaned["Churn"].map({"Yes": 1, "No": 0})
    if cleaned["ChurnBinary"].isna().any():
        bad_values = cleaned.loc[cleaned["ChurnBinary"].isna(), "Churn"].unique().tolist()
        raise ValueError(f"Unexpected Churn values: {bad_values}")

    return cleaned


def add_engineered_features(df: pd.DataFrame) -> pd.DataFrame:
    """Add business-oriented engineered features used for segmentation and modeling."""
    featured = df.copy()
    featured["tenure_group"] = pd.cut(
        featured["tenure"],
        bins=[-0.1, 6, 24, np.inf],
        labels=["New 0-6 months", "Mid 7-24 months", "Loyal 24+ months"],
    ).astype(str)
    featured["monthly_charge_group"] = pd.cut(
        featured["MonthlyCharges"],
        bins=[-np.inf, 35, 70, np.inf],
        labels=["Low charge", "Medium charge", "High charge"],
    ).astype(str)
    featured["has_security_services"] = np.where(featured["OnlineSecurity"].eq("Yes"), 1, 0)
    featured["has_support_services"] = np.where(featured["TechSupport"].eq("Yes"), 1, 0)

    service_columns = [
        "PhoneService",
        "MultipleLines",
        "OnlineSecurity",
        "OnlineBackup",
        "DeviceProtection",
        "TechSupport",
        "StreamingTV",
        "StreamingMovies",
    ]
    available_service_columns = [col for col in service_columns if col in featured.columns]
    featured["num_services"] = featured[available_service_columns].eq("Yes").sum(axis=1)
    featured["is_month_to_month"] = np.where(featured["Contract"].eq("Month-to-month"), 1, 0)
    featured["is_auto_payment"] = np.where(
        featured["PaymentMethod"].isin(["Bank transfer (automatic)", "Credit card (automatic)"]),
        1,
        0,
    )
    featured["estimated_customer_value"] = featured["tenure"] * featured["MonthlyCharges"]
    return featured


def identify_feature_types(df: pd.DataFrame, target_col: str = "ChurnBinary") -> tuple[list[str], list[str]]:
    """Identify categorical and numerical model columns after excluding identifiers and target leakage."""
    excluded = {"customerID", "Churn", target_col}
    feature_cols = [col for col in df.columns if col not in excluded]
    numerical = [col for col in feature_cols if is_numeric_dtype(df[col])]
    categorical = [col for col in feature_cols if col not in numerical]
    return categorical, numerical


def prepare_model_data(df: pd.DataFrame) -> PreparedData:
    """Clean data, add engineered features, and split into model inputs and target."""
    cleaned = add_engineered_features(clean_telco_data(df))
    categorical, numerical = identify_feature_types(cleaned)
    feature_frame = cleaned[categorical + numerical]
    return PreparedData(
        cleaned=cleaned,
        customer_ids=cleaned["customerID"],
        feature_frame=feature_frame,
        target=cleaned["ChurnBinary"].astype(int),
        categorical_features=categorical,
        numerical_features=numerical,
    )


def prepare_complaint_text_data(df: pd.DataFrame) -> pd.DataFrame:
    """Prepare complaint and agent text fields for the complaint-to-action pipeline."""
    return preprocess_text_fields(df)
