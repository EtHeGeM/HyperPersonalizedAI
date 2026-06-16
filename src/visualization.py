"""Visualization helpers for complaint-to-action analytics."""

from pathlib import Path

import matplotlib.pyplot as plt
import pandas as pd
import seaborn as sns


def ensure_dir(path: str | Path) -> Path:
    """Create a directory if it does not exist."""
    directory = Path(path)
    directory.mkdir(parents=True, exist_ok=True)
    return directory


def save_countplot(df: pd.DataFrame, column: str, title: str, filename: str, output_dir: str | Path = "outputs/charts") -> Path:
    """Save a horizontal count plot."""
    out = ensure_dir(output_dir) / filename
    order = df[column].value_counts().index
    plt.figure(figsize=(10, 6))
    sns.countplot(data=df, y=column, order=order, color="#2f80ed")
    plt.title(title)
    plt.xlabel("Customer count")
    plt.ylabel(column)
    plt.tight_layout()
    plt.savefig(out, dpi=160)
    plt.close()
    return out


def save_grouped_countplot(df: pd.DataFrame, y_col: str, hue_col: str, title: str, filename: str, output_dir: str | Path = "outputs/charts") -> Path:
    """Save grouped horizontal count plot."""
    out = ensure_dir(output_dir) / filename
    order = df[y_col].value_counts().index
    plt.figure(figsize=(11, 7))
    sns.countplot(data=df, y=y_col, hue=hue_col, order=order)
    plt.title(title)
    plt.xlabel("Customer count")
    plt.ylabel(y_col)
    plt.tight_layout()
    plt.savefig(out, dpi=160)
    plt.close()
    return out


def save_action_charts(df: pd.DataFrame, output_dir: str | Path = "outputs/charts") -> None:
    """Save required Next Best Action charts."""
    save_countplot(df, "next_best_action", "Next Best Action distribution", "action_type_distribution.png", output_dir)
    save_grouped_countplot(df, "complaint_category", "next_best_action", "Action by complaint category", "action_by_complaint_category.png", output_dir)
    save_countplot(df, "action_priority", "Action priority distribution", "action_priority_distribution.png", output_dir)
