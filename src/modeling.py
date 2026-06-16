"""Model training, evaluation, explainability, and risk scoring helpers."""

from pathlib import Path

import matplotlib.pyplot as plt
import numpy as np
import pandas as pd
import seaborn as sns
from sklearn.compose import ColumnTransformer
from sklearn.ensemble import GradientBoostingClassifier, RandomForestClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import (
    ConfusionMatrixDisplay,
    accuracy_score,
    classification_report,
    confusion_matrix,
    f1_score,
    precision_score,
    recall_score,
    roc_auc_score,
    roc_curve,
)
from sklearn.model_selection import train_test_split
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder, StandardScaler


def build_preprocessor(categorical_features: list[str], numerical_features: list[str]) -> ColumnTransformer:
    """Build sklearn preprocessing transformer."""
    return ColumnTransformer(
        transformers=[
            ("cat", OneHotEncoder(handle_unknown="ignore"), categorical_features),
            ("num", StandardScaler(), numerical_features),
        ]
    )


def candidate_models(random_state: int = 42) -> dict[str, object]:
    """Return candidate churn models."""
    models: dict[str, object] = {
        "Logistic Regression": LogisticRegression(max_iter=1000, class_weight="balanced", random_state=random_state),
        "Random Forest": RandomForestClassifier(n_estimators=300, min_samples_leaf=5, class_weight="balanced", random_state=random_state),
        "Gradient Boosting": GradientBoostingClassifier(random_state=random_state),
    }
    return models


def train_and_evaluate_models(
    X: pd.DataFrame,
    y: pd.Series,
    categorical_features: list[str],
    numerical_features: list[str],
    output_dir: str | Path = "outputs",
    random_state: int = 42,
) -> tuple[dict[str, Pipeline], pd.DataFrame, str, tuple[pd.DataFrame, pd.DataFrame, pd.Series, pd.Series]]:
    """Train candidate models and save model comparison, ROC, and confusion matrix charts."""
    Path(output_dir).mkdir(parents=True, exist_ok=True)
    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.25, stratify=y, random_state=random_state
    )
    preprocessor = build_preprocessor(categorical_features, numerical_features)
    pipelines: dict[str, Pipeline] = {}
    rows = []

    plt.figure(figsize=(7, 5))
    for name, model in candidate_models(random_state).items():
        pipe = Pipeline([("preprocess", preprocessor), ("model", model)])
        pipe.fit(X_train, y_train)
        y_pred = pipe.predict(X_test)
        y_prob = pipe.predict_proba(X_test)[:, 1]
        pipelines[name] = pipe
        rows.append(
            {
                "model": name,
                "accuracy": round(accuracy_score(y_test, y_pred), 4),
                "precision": round(precision_score(y_test, y_pred), 4),
                "recall": round(recall_score(y_test, y_pred), 4),
                "f1": round(f1_score(y_test, y_pred), 4),
                "roc_auc": round(roc_auc_score(y_test, y_prob), 4),
            }
        )
        fpr, tpr, _ = roc_curve(y_test, y_prob)
        plt.plot(fpr, tpr, label=f"{name}")

    comparison = pd.DataFrame(rows).sort_values(["roc_auc", "recall"], ascending=False)
    comparison.to_csv(Path(output_dir) / "model_comparison.csv", index=False)
    best_model_name = str(comparison.iloc[0]["model"])

    plt.plot([0, 1], [0, 1], linestyle="--", color="gray")
    plt.title("Model ROC curves")
    plt.xlabel("False positive rate")
    plt.ylabel("True positive rate")
    plt.legend()
    plt.tight_layout()
    plt.savefig(Path(output_dir) / "model_roc_curve.png", dpi=160)
    plt.close()

    best_pipe = pipelines[best_model_name]
    best_pred = best_pipe.predict(X_test)
    cm = confusion_matrix(y_test, best_pred)
    disp = ConfusionMatrixDisplay(confusion_matrix=cm, display_labels=["No churn", "Churn"])
    disp.plot(cmap="Blues", values_format="d")
    plt.title(f"Confusion matrix - {best_model_name}")
    plt.tight_layout()
    plt.savefig(Path(output_dir) / "confusion_matrix.png", dpi=160)
    plt.close()

    print(f"Best model: {best_model_name}")
    print(classification_report(y_test, best_pred, target_names=["No churn", "Churn"]))
    return pipelines, comparison, best_model_name, (X_train, X_test, y_train, y_test)


def get_feature_names(pipeline: Pipeline) -> list[str]:
    """Get feature names after preprocessing."""
    preprocessor = pipeline.named_steps["preprocess"]
    return preprocessor.get_feature_names_out().tolist()


def save_feature_importance(pipeline: Pipeline, output_dir: str | Path = "outputs", top_n: int = 15) -> pd.DataFrame:
    """Save feature importance or coefficient chart for a trained pipeline."""
    output_path = Path(output_dir) / "feature_importance.png"
    feature_names = get_feature_names(pipeline)
    model = pipeline.named_steps["model"]

    if hasattr(model, "feature_importances_"):
        values = model.feature_importances_
        importance_type = "importance"
    elif hasattr(model, "coef_"):
        values = model.coef_[0]
        importance_type = "coefficient"
    else:
        values = np.zeros(len(feature_names))
        importance_type = "importance"

    importance = pd.DataFrame({"feature": feature_names, importance_type: values})
    importance["absolute_value"] = importance[importance_type].abs()
    top = importance.sort_values("absolute_value", ascending=False).head(top_n)
    plt.figure(figsize=(9, 6))
    sns.barplot(data=top, y="feature", x=importance_type, color="#2f80ed")
    plt.title("Top churn model drivers")
    plt.tight_layout()
    plt.savefig(output_path, dpi=160)
    plt.close()
    return importance.sort_values("absolute_value", ascending=False)


def assign_risk_band(probability: float) -> str:
    """Convert churn probability into an interpretable risk band."""
    if probability < 0.30:
        return "Low Risk"
    if probability < 0.60:
        return "Medium Risk"
    if probability < 0.80:
        return "High Risk"
    return "Critical Risk"
