"""Data loading utilities for Telco training analytics projects."""

from pathlib import Path
from typing import Optional

import pandas as pd


DATA_URL = "https://raw.githubusercontent.com/IBM/telco-customer-churn-on-icp4d/master/data/Telco-Customer-Churn.csv"
FALLBACK_FILENAME = "WA_Fn-UseC_-Telco-Customer-Churn.csv"
COMPLAINT_FILENAME = "telecom_agent_customer_interactions.csv"


def load_telco_data(url: str = DATA_URL, local_path: Optional[str | Path] = None) -> pd.DataFrame:
    """Load the public Telco churn dataset from URL or local fallback."""
    errors: list[str] = []
    try:
        df = pd.read_csv(url)
        if df.empty:
            raise ValueError("Loaded dataframe is empty.")
        print(f"Loaded churn dataset from URL: {url}")
        return df
    except Exception as exc:  # noqa: BLE001
        errors.append(f"URL load failed: {exc}")

    candidates: list[Path] = []
    if local_path is not None:
        candidates.append(Path(local_path))
    candidates.extend([Path(FALLBACK_FILENAME), Path("data") / FALLBACK_FILENAME])
    for candidate in candidates:
        if candidate.exists():
            df = pd.read_csv(candidate)
            if df.empty:
                raise ValueError(f"Loaded local file is empty: {candidate}")
            print(f"Loaded churn dataset from local file: {candidate}")
            return df
    raise FileNotFoundError("Could not load Telco churn dataset. " + " | ".join(errors))


def load_complaint_data(raw_dir: str | Path = "data/raw", filename: str = COMPLAINT_FILENAME) -> pd.DataFrame | None:
    """Load a real complaint CSV if available; return None when it is missing."""
    path = Path(raw_dir) / filename
    if not path.exists():
        print(f"Real complaint dataset not found at {path}. Synthetic data will be generated.")
        return None
    df = pd.read_csv(path)
    if df.empty:
        raise ValueError(f"Complaint dataset is empty: {path}")
    print(f"Loaded complaint dataset from {path}")
    return df


def save_dataset_snapshot(df: pd.DataFrame, path: str | Path) -> Path:
    """Save a dataframe snapshot and create parent directories."""
    output_path = Path(path)
    output_path.parent.mkdir(parents=True, exist_ok=True)
    df.to_csv(output_path, index=False)
    return output_path


def profile_dataframe(df: pd.DataFrame) -> dict[str, object]:
    """Return basic dataframe profile information for notebook display."""
    return {
        "shape": df.shape,
        "columns": list(df.columns),
        "dtypes": df.dtypes.astype(str).to_dict(),
        "missing_values": df.isna().sum().to_dict(),
        "duplicate_rows": int(df.duplicated().sum()),
    }
