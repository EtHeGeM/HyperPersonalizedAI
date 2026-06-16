"""Prompt templates and deterministic Turkish communication examples."""

from pathlib import Path

import pandas as pd


PROMPT_TEMPLATES = {
    "agent_assist_prompt_template.txt": """Amaç: Telco çağrı merkezi agent'ı için güven temelli yanıt önerisi üret.

Girdiler:
- Şikayet özeti: {complaint_summary}
- Duygu durumu: {sentiment}
- Churn riski: {churn_risk}
- Müşteri değeri: {customer_value}
- Önerilen aksiyon: {recommended_action}
- Güven bariyeri: {trust_guardrail}

Çıktı:
1. Türkçe agent yanıt önerisi
2. Ton rehberi
3. Kullanılmaması gereken ifadeler
4. Gerekirse eskalasyon notu

Kurallar: Sahte aciliyet, korku dili, baskı ve gizli satış niyeti kullanma.""",
    "outbound_script_prompt_template.txt": """Amaç: Telco outbound araması için kısa ve saygılı konuşma akışı üret.

Girdiler:
- Müşteri profili: {customer_profile}
- Risk skorları: {risk_scores}
- Son şikayet: {last_complaint}
- Önerilen aksiyon: {recommended_action}
- Teklif kısıtları: {offer_constraints}

Çıktı:
1. Kısa açılış
2. Empati cümlesi
3. Problem teyidi
4. Uygunsa teklif önerisi
5. Kapanış

Kurallar: Şikayet çözülmeden satış baskısı yapma.""",
    "sms_push_prompt_template.txt": """Amaç: SMS veya push için kısa, açık, manipülatif olmayan Türkçe mesaj üret.

Girdiler:
- Müşteri profili: {customer_profile}
- Önerilen aksiyon: {recommended_action}
- Kampanya izni: {campaign_consent}
- Güven bariyeri: {trust_guardrail}

Çıktı: 160 karaktere yakın, net ve saygılı mesaj.

Kurallar: İzin yoksa pazarlama mesajı üretme. Faydayı ve koşulları açık belirt.""",
    "dealer_screen_prompt_template.txt": """Amaç: Bayi veya şube ekranı için kısa personel özeti üret.

Girdiler:
- Müşteri sinyalleri: {customer_signals}
- Son IVR niyeti: {last_ivr_intent}
- Son şikayet: {last_complaint}
- Ürün sahipliği: {product_ownership}
- Önerilen aksiyon: {recommended_action}

Çıktı:
1. Personel için müşteri bağlamı
2. Yap önerileri
3. Yapma önerileri

Kurallar: Hassas çıkarım yapma; yalnızca servis ve izinli pazarlama bağlamı kullan.""",
    "marcom_insight_prompt_template.txt": """Amaç: Marcom ekibi için segment içgörüsü ve kampanya açısı üret.

Girdiler:
- Segment özeti: {segment_summary}
- Baskın şikayet: {dominant_complaint}
- Baskın duygu: {dominant_sentiment}
- Ürün propensity: {product_propensity}
- Kanal davranışı: {channel_behavior}

Çıktı:
1. Tüketici içgörüsü
2. Önerilen kampanya açısı
3. Kaçınılması gereken riskli mesaj açıları

Kurallar: Korku dili, gizli ticari niyet ve aşırı kişiselleştirmeden kaçın.""",
}


def save_prompt_templates(output_dir: str | Path = "outputs/prompts") -> list[Path]:
    """Save Gemini-compatible prompt templates without calling any API."""
    directory = Path(output_dir)
    directory.mkdir(parents=True, exist_ok=True)
    paths = []
    for filename, content in PROMPT_TEMPLATES.items():
        path = directory / filename
        path.write_text(content, encoding="utf-8")
        paths.append(path)
    return paths


def build_generated_examples(df: pd.DataFrame, n: int = 15) -> pd.DataFrame:
    """Create deterministic Turkish example outputs for training."""
    examples = []
    sample = df.head(max(n, 20)).copy()
    for idx, row in sample.iterrows():
        channel = row["recommended_channel"]
        action = row["next_best_action"]
        examples.extend(
            [
                {
                    "example_type": "agent_assist_response",
                    "customer_id": row["customer_id"],
                    "recommended_action": action,
                    "generated_text_tr": f"Yaşadığınız konuyu anlıyorum. Önceliğimiz {row['complaint_category'].lower()} konusunu netleştirmek ve çözüm adımını sizinle açıkça paylaşmak.",
                    "trust_guardrail": row["trust_guardrail"],
                },
                {
                    "example_type": "sms_push_message",
                    "customer_id": row["customer_id"],
                    "recommended_action": action,
                    "generated_text_tr": f"{row['complaint_category']} talebiniz için destek adımınızı hazırladık. Detayları uygulamada şeffaf şekilde inceleyebilirsiniz.",
                    "trust_guardrail": "Kısa, açık, korku dili içermeyen mesaj.",
                },
                {
                    "example_type": "dealer_screen_summary",
                    "customer_id": row["customer_id"],
                    "recommended_action": action,
                    "generated_text_tr": f"Öncelik: {action}. Son kanal: {row['last_channel']}. Şikayet çözülmeden agresif satış önerme.",
                    "trust_guardrail": "Personel ekranında hassas çıkarım yok.",
                },
            ]
        )
        if len(examples) >= n:
            break
    return pd.DataFrame(examples[:n])


def fill_prompt_for_customer(template_name: str, row: pd.Series) -> str:
    """Fill one template with a customer's known fields for dashboard display."""
    template = PROMPT_TEMPLATES[template_name]
    return template.format(
        complaint_summary=row.get("complaint_text", ""),
        sentiment=row.get("sentiment_label", ""),
        churn_risk=row.get("churn_risk_score", ""),
        customer_value=row.get("customer_value_score", ""),
        recommended_action=row.get("next_best_action", ""),
        trust_guardrail=row.get("trust_guardrail", ""),
        customer_profile=f"{row.get('segment', '')}, ARPU {row.get('arpu', '')}",
        risk_scores=f"churn={row.get('churn_risk_score', '')}, port_out={row.get('port_out_risk_score', '')}",
        last_complaint=row.get("complaint_text", ""),
        offer_constraints=row.get("recommended_offer_type", ""),
        campaign_consent=row.get("consent_status", ""),
        customer_signals=f"fatigue={row.get('campaign_fatigue_score', '')}, urgency={row.get('urgency_level', '')}",
        last_ivr_intent=row.get("ivr_predicted_intent", ""),
        product_ownership=f"products={row.get('product_count', '')}, bundle={row.get('bundle_depth', '')}",
        segment_summary=row.get("segment", ""),
        dominant_complaint=row.get("complaint_category", ""),
        dominant_sentiment=row.get("sentiment_label", ""),
        product_propensity=f"superonline={row.get('propensity_superonline', '')}, tvplus={row.get('propensity_tvplus', '')}",
        channel_behavior=row.get("last_channel", ""),
    )
