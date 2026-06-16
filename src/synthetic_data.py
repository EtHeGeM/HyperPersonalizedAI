"""Synthetic Telco complaint and customer signal generation."""

from __future__ import annotations

from pathlib import Path

import numpy as np
import pandas as pd


RANDOM_STATE = 42

COMPLAINT_SCENARIOS = {
    "Billing complaint": [
        "Son faturam beklediğimden yüksek geldi, detayını anlayamadım.",
        "Faturada ek ücret görünüyor, neden yansıtıldığını öğrenmek istiyorum.",
    ],
    "Network issue": [
        "Son günlerde bulunduğum bölgede şebeke çekmiyor ve aramalar kesiliyor.",
        "Mobil internet bağlantım sık sık kopuyor, iş görüşmelerimde sorun yaşıyorum.",
    ],
    "Internet speed problem": [
        "Ev internet hızım taahhüt edilen seviyenin çok altında.",
        "Akşam saatlerinde internet çok yavaşlıyor ve video izleyemiyorum.",
    ],
    "Package confusion": [
        "Paketimde hangi haklar olduğunu anlayamıyorum, uygulamada farklı görünüyor.",
        "Tarife değişikliği sonrası kullanım haklarım konusunda kafam karıştı.",
    ],
    "Contract / commitment issue": [
        "Taahhüt koşullarımı ve cayma bedelini net göremiyorum.",
        "Sözleşme yenileme detayları bana açık anlatılmadı.",
    ],
    "Roaming charge issue": [
        "Yurt dışı kullanım ücretim beklediğimden yüksek geldi.",
        "Roaming paketimin nasıl devreye girdiğini anlayamadım.",
    ],
    "Cancellation request": [
        "Hizmetimi iptal etmek istiyorum, süreç hakkında bilgi almak istiyorum.",
        "Başka operatöre geçmeyi düşünüyorum, iptal şartlarını öğrenmek istiyorum.",
    ],
    "Device installment issue": [
        "Cihaz taksitlerim faturada beklediğim gibi görünmüyor.",
        "Cihaz ödeme planım hakkında net bilgi alamıyorum.",
    ],
    "App / digital channel problem": [
        "Uygulamaya giriş yapamıyorum ve işlemlerimi tamamlayamıyorum.",
        "Dijital kanalda paket değişikliği sırasında hata alıyorum.",
    ],
    "Payment / invoice issue": [
        "Ödeme yaptığım halde faturam ödenmemiş görünüyor.",
        "Otomatik ödeme talimatım çalışmamış, destek istiyorum.",
    ],
    "TV / broadband service issue": [
        "TV yayınımda donma var ve internet hizmetim de stabil değil.",
        "Ev hizmetlerimde kesinti yaşıyorum, çözüm bekliyorum.",
    ],
    "Customer service dissatisfaction": [
        "Daha önce aradım ama sorunum çözülmedi, tekrar anlatmak zorunda kaldım.",
        "Müşteri hizmetleri sürecinde yeterince bilgilendirilmediğimi düşünüyorum.",
    ],
}


def _score(base: float, noise: float = 0.18, rng: np.random.Generator | None = None) -> float:
    generator = rng or np.random.default_rng(RANDOM_STATE)
    return float(np.clip(generator.normal(base, noise), 0, 1))


def generate_synthetic_complaints(n_rows: int = 1200, random_state: int = RANDOM_STATE) -> pd.DataFrame:
    """Generate a realistic anonymous Telco complaint dataset."""
    rng = np.random.default_rng(random_state)
    categories = list(COMPLAINT_SCENARIOS)
    category_probs = np.array([0.14, 0.12, 0.11, 0.10, 0.08, 0.05, 0.08, 0.06, 0.08, 0.08, 0.05, 0.05])
    category_probs = category_probs / category_probs.sum()

    rows: list[dict[str, object]] = []
    for i in range(n_rows):
        category = str(rng.choice(categories, p=category_probs))
        complaint_text = str(rng.choice(COMPLAINT_SCENARIOS[category]))
        sentiment_base = {
            "Cancellation request": 0.82,
            "Customer service dissatisfaction": 0.78,
            "Network issue": 0.68,
            "Billing complaint": 0.66,
            "Internet speed problem": 0.65,
        }.get(category, 0.52)
        negative_intensity = _score(sentiment_base, 0.16, rng)
        sentiment_label = "negative" if negative_intensity > 0.58 else "neutral" if negative_intensity > 0.35 else "positive"
        emotion_label = str(
            rng.choice(
                ["anger", "frustration", "confusion", "disappointment", "neutral", "satisfaction"],
                p=[0.18, 0.27, 0.18, 0.18, 0.16, 0.03],
            )
        )
        if sentiment_label == "positive":
            emotion_label = "satisfaction"

        unresolved = rng.random() < (0.42 + negative_intensity * 0.25)
        urgency_score = np.clip(negative_intensity + (0.18 if category in ["Cancellation request", "Network issue"] else 0) + (0.12 if unresolved else 0), 0, 1)
        urgency_level = "critical" if urgency_score >= 0.82 else "high" if urgency_score >= 0.62 else "medium" if urgency_score >= 0.36 else "low"

        tenure = int(rng.integers(1, 96))
        arpu = round(float(np.clip(rng.normal(420, 170), 90, 1250)), 2)
        segment = str(rng.choice(["Mass", "Affluent", "Youth", "Family", "SME-like"], p=[0.42, 0.18, 0.14, 0.20, 0.06]))
        value_score = float(np.clip((arpu / 1250) * 0.65 + (tenure / 96) * 0.35, 0, 1))
        port_intent = category in ["Cancellation request", "Contract / commitment issue"]
        churn_risk = _score(0.30 + negative_intensity * 0.45 + (0.16 if unresolved else 0), 0.12, rng)
        port_out_risk = _score(0.22 + (0.38 if port_intent else 0) + negative_intensity * 0.26, 0.13, rng)
        fatigue = _score(0.22 + rng.integers(0, 5) * 0.11, 0.12, rng)

        has_mobile = True
        has_superonline = bool(rng.random() < 0.42)
        has_tvplus = bool(rng.random() < 0.25)
        has_lifebox = bool(rng.random() < 0.20)
        has_paycell = bool(rng.random() < 0.32)
        has_fizy = bool(rng.random() < 0.22)
        has_bip = bool(rng.random() < 0.36)
        has_gameplus = bool(rng.random() < 0.13)
        has_cyber = bool(rng.random() < 0.16)
        product_count = sum([has_mobile, has_superonline, has_tvplus, has_lifebox, has_paycell, has_fizy, has_bip, has_gameplus, has_cyber])

        rows.append(
            {
                "customer_id": f"CUST-{i + 1:06d}",
                "tenure_months": tenure,
                "segment": segment,
                "region_type": str(rng.choice(["Metropolitan", "Urban", "Suburban", "Rural"], p=[0.36, 0.34, 0.20, 0.10])),
                "arpu": arpu,
                "customer_value_score": round(value_score, 4),
                "contract_type": str(rng.choice(["Month-to-month", "12-month", "24-month"], p=[0.48, 0.30, 0.22])),
                "consent_status": bool(rng.random() < 0.78),
                "churn_risk_score": round(churn_risk, 4),
                "port_out_risk_score": round(port_out_risk, 4),
                "complaint_risk_score": round(float(np.clip(negative_intensity + (0.15 if unresolved else 0), 0, 1)), 4),
                "campaign_fatigue_score": round(fatigue, 4),
                "has_mobile": has_mobile,
                "has_superonline": has_superonline,
                "has_tvplus": has_tvplus,
                "has_lifebox": has_lifebox,
                "has_paycell": has_paycell,
                "has_fizy": has_fizy,
                "has_bip": has_bip,
                "has_gameplus": has_gameplus,
                "has_cyber_security_package": has_cyber,
                "product_count": product_count,
                "bundle_depth": "deep" if product_count >= 5 else "medium" if product_count >= 3 else "shallow",
                "propensity_tvplus": round(_score(0.62 if not has_tvplus else 0.22, 0.18, rng), 4),
                "propensity_lifebox": round(_score(0.58 if not has_lifebox else 0.20, 0.18, rng), 4),
                "propensity_paycell": round(_score(0.54 if not has_paycell else 0.18, 0.17, rng), 4),
                "propensity_superonline": round(_score(0.60 if not has_superonline else 0.16, 0.18, rng), 4),
                "propensity_gameplus": round(_score(0.48 if not has_gameplus and segment in ["Youth", "Family"] else 0.18, 0.18, rng), 4),
                "propensity_cyber_security": round(_score(0.56 if not has_cyber else 0.20, 0.18, rng), 4),
                "last_channel": str(rng.choice(["Call Center", "IVR", "Mobile App", "Dealer", "SMS", "Web"], p=[0.38, 0.18, 0.22, 0.10, 0.07, 0.05])),
                "last_ivr_path": str(rng.choice(["Billing", "Technical Support", "Package Change", "Cancellation", "Payment", "Other"])),
                "ivr_predicted_intent": str(rng.choice(["bill_question", "technical_issue", "cancel_intent", "package_change", "payment_problem", "product_info"])),
                "dealer_last_screen": str(rng.choice(["Package Change", "Invoice Detail", "Device Installment", "Customer 360", "No Dealer Visit"])),
                "app_last_event": str(rng.choice(["bill_view", "package_view", "speed_test", "payment_attempt", "support_ticket", "offer_view"])),
                "inbound_call_count_30d": int(rng.poisson(1.4 + negative_intensity)),
                "outbound_call_count_30d": int(rng.poisson(0.7 + fatigue)),
                "unresolved_interactions_30d": int(rng.poisson(0.4 + (1.2 if unresolved else 0))),
                "complaint_text": complaint_text,
                "agent_note": f"Müşteri {category.lower()} konusunda destek bekliyor. Çözüm durumu: {'açık' if unresolved else 'kapalı'}.",
                "complaint_category": category,
                "sentiment_label": sentiment_label,
                "emotion_label": emotion_label,
                "urgency_level": urgency_level,
                "resolution_status": "unresolved" if unresolved else "resolved",
                "escalation_flag": bool(urgency_level in ["high", "critical"] and unresolved),
                "last_offer_category": str(rng.choice(["None", "Discount", "TV+", "Lifebox", "Superonline", "Paycell", "Device"], p=[0.28, 0.20, 0.12, 0.10, 0.12, 0.10, 0.08])),
                "previous_offer_response": str(rng.choice(["accepted", "rejected", "ignored", "not_offered"], p=[0.16, 0.26, 0.30, 0.28])),
                "offer_acceptance_probability": round(_score(0.42 - fatigue * 0.22 + value_score * 0.15, 0.15, rng), 4),
                "recommended_existing_offer": str(rng.choice(["Bill review", "Package simplification", "Tech support visit", "Loyalty benefit", "TV+ trial", "No offer"])),
            }
        )
    return pd.DataFrame(rows)


def ensure_synthetic_dataset(path: str | Path = "data/processed/synthetic_complaint_signals.csv", n_rows: int = 1200) -> pd.DataFrame:
    """Generate and save synthetic data for repeatable training use."""
    df = generate_synthetic_complaints(n_rows=n_rows)
    output_path = Path(path)
    output_path.parent.mkdir(parents=True, exist_ok=True)
    df.to_csv(output_path, index=False)
    return df
