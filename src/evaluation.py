"""Evaluation framework, reports, and case cards for NBA training."""

from pathlib import Path

import pandas as pd


def build_evaluation_framework() -> pd.DataFrame:
    """Create a scoring framework for Next Best Action governance."""
    rows = [
        ("churn_reduction_hypothesis", "Expected reduction in churn risk after correct action", "A/B test churn delta", "Needs experiment; not causal by model score alone"),
        ("complaint_resolution_rate", "Share of complaints closed after action", "Resolved complaints / total complaints", "Primary trust repair metric"),
        ("first_call_resolution", "Issue solved in first contact", "FCR rate", "Important for call center and IVR design"),
        ("nps_impact", "Change in customer recommendation sentiment", "Post-contact NPS delta", "Must be monitored by segment"),
        ("offer_acceptance_rate", "Acceptance among eligible, consented customers", "Accepted offers / eligible offers", "Should not be optimized at the expense of trust"),
        ("campaign_fatigue_reduction", "Reduction in over-contacting customers", "Opt-out and contact frequency trend", "Suppress sales when fatigue is high"),
        ("escalation_accuracy", "Correct human escalation decisions", "Accepted escalations / recommended escalations", "Avoid both under- and over-escalation"),
        ("wrong_action_risk", "Risk from selling when service recovery is needed", "Manual QA score", "Requires governance review"),
        ("trust_risk_score", "Potential customer trust damage", "Rule-based or QA rubric", "High-risk messages need approval"),
        ("business_value_score", "Balanced value of retained revenue and cost", "Retained ARPU - action cost", "Discounts must be root-cause based"),
    ]
    return pd.DataFrame(rows, columns=["metric", "definition", "measurement_approach", "governance_note"])


def build_case_cards(df: pd.DataFrame, n: int = 20) -> pd.DataFrame:
    """Create anonymized workshop-ready customer case cards."""
    cards = []
    sample = df.sort_values(["action_priority", "churn_risk_score"], ascending=[True, False]).head(n)
    for i, (_, row) in enumerate(sample.iterrows(), start=1):
        cards.append(
            {
                "case_id": f"CASE-{i:02d}",
                "customer_context": f"{row['segment']} segment, {row['tenure_months']} ay tenure, ARPU {row['arpu']:.0f}, consent={row['consent_status']}",
                "complaint_summary": row["complaint_text"],
                "key_signals": f"churn={row['churn_risk_score']:.2f}, port-out={row['port_out_risk_score']:.2f}, sentiment={row['sentiment_label']}, fatigue={row['campaign_fatigue_score']:.2f}, IVR={row['ivr_predicted_intent']}",
                "wrong_action_example": "Şikayet kök nedeni çözülmeden agresif satış veya gizli indirim baskısı yapmak.",
                "recommended_action": row["next_best_action"],
                "explanation": row["reason_for_action"],
                "suggested_prompt": "agent_assist_prompt_template.txt",
                "expected_discussion_point": "Önce güven tamiri mi, satış mı, eskalasyon mu?",
            }
        )
    return pd.DataFrame(cards)


def write_reports(output_dir: str | Path = "outputs/reports") -> None:
    """Write Turkish executive summary and workshop guide reports."""
    directory = Path(output_dir)
    directory.mkdir(parents=True, exist_ok=True)
    (directory / "executive_summary_tr.md").write_text(
        """# Yönetici Özeti

Bu proje, Telco şikayet verisini churn riski, port-out riski, IVR niyeti, ürün sahipliği, propensity skorları, kampanya yorgunluğu ve çözüm durumu ile birleştirerek Next Best Action kararlarına dönüştürür.

Ana prensip: Şikayet ve güven hasarı varken satış öncelik değildir. Önce problem anlaşılır, gerekirse insan agent'a eskale edilir, fatura veya paket netleştirilir, teknik sorun çözülür. Cross-sell yalnızca izin varsa, yorgunluk düşükse ve çözülmemiş şikayet yoksa önerilir.

Gemini veya kurumsal LLM araçları agent assist, outbound script, SMS/push, bayi ekran özeti ve marcom içgörüsü üretiminde destek olabilir. Ancak API çıktıları üretime alınmadan önce marka, hukuk, KVKK/izin ve kalite kontrollerinden geçmelidir.

Sınırlılıklar: Sentetik veri gerçek müşteri davranışını tam temsil etmez. Skorlar nedensellik kanıtı değildir. NBA etkisi A/B test, uplift modelleme ve operasyonel kalite metrikleriyle ölçülmelidir.
""",
        encoding="utf-8",
    )
    (directory / "training_workshop_guide.md").write_text(
        """# Eğitim Çalıştayı Rehberi

## Vaka Girişi
Eğitmen, katılımcılara Telco şirketlerinde skor üretmenin yeterli olmadığını; asıl değerin doğru aksiyonu, doğru kanal ve doğru tonla seçmek olduğunu anlatır.

## Egzersiz 1: Complaint First or Sales First?
Katılımcılar 5 müşteri kartı alır ve satış, destek, eskalasyon veya bekleme kararını verir.

Beklenen çıktı: Her grup kararını güven bariyeri ve başarı metriğiyle açıklar.

## Egzersiz 2: From IVR Intent to Agent Assist
Katılımcılar IVR niyeti, şikayet, churn riski ve duygu bilgisini agent yanıtına çevirir.

Beklenen çıktı: Empatik, kısa, şeffaf ve eskalasyon gereğini belirten agent metni.

## Egzersiz 3: Marcom Insight from Complaint Data
Katılımcılar segment seviyesindeki şikayet örüntülerinden kampanya veya etkinlik içgörüsü üretir.

Beklenen çıktı: Tüketici içgörüsü, önerilen kampanya açısı ve kaçınılacak mesajlar.

## Tartışma Soruları
- Yüksek propensity neden her zaman satış anlamına gelmez?
- İzin yoksa hangi iletişimler yapılabilir?
- Hangi durumda indirim kök nedeni gizler?
- Kampanya yorgunluğu nasıl yönetilir?

## Sık Yanlış Kararlar
- Negatif şikayet varken çapraz satış yapmak.
- Her yüksek churn müşterisine otomatik indirim vermek.
- İzin olmayan müşteriye pazarlama mesajı üretmek.
- Küçük segmentlerde oranları abartılı yorumlamak.

## Doğru Karar Mantığı
Önce şikayet kök nedeni ve duygu durumu anlaşılır. Güven hasarı varsa servis kurtarma ve insan eskalasyonu önceliklidir. Satış aksiyonları yalnızca izin, düşük yorgunluk ve çözülmüş problem koşullarında düşünülür.
""",
        encoding="utf-8",
    )
