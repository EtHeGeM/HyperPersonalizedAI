import { NextRequest, NextResponse } from "next/server";
import OpenAI from "openai";
import { readCsv } from "@/lib/data";

export const dynamic = "force-dynamic";

const FLOW_INSTRUCTIONS = `Sen Telco çağrı merkezi için sonraki en iyi aksiyon karar asistanısın.
Müşterinin aramasıyla başlayan uçtan uca akışı çağrı merkezi temsilcisinin ekranında gösterilecek şekilde Türkçe üret.
Sadece geçerli JSON döndür. Markdown, açıklama veya kod bloğu yazma.

JSON şeması:
{
  "durum_ozeti": "Tek cümlelik net özet",
  "temsilci_acilisi": "Temsilcinin müşteriye söyleyebileceği doğal açılış",
  "ilk_yapilacaklar": ["En fazla 3 madde"],
  "risk_yorumu": "Kısa risk yorumu",
  "onerilen_aksiyon": "Türkçe aksiyon",
  "onerilen_kanal": "Türkçe kanal",
  "musteriye_soylenecek_yanit": "Müşteriye okunabilecek kısa yanıt",
  "yapilmamasi_gerekenler": ["En fazla 3 madde"],
  "guvenlik_kurali": "Türkçe guardrail",
  "basari_metriği": "Türkçe başarı metriği"
}

Kurallar:
- Şikayet çözülmeden satış baskısı yapma.
- İzin yoksa pazarlama mesajı önerme.
- Sahte aciliyet, korku dili ve hassas kişisel çıkarım kullanma.
- Ulusal kimlik numarası, açık adres, telefon numarası veya hassas kişisel veri istemeyi önerme.
- Kimlik doğrulama gerekiyorsa yalnızca "kurumun onaylı güvenli doğrulama adımı" gibi genel ifade kullan.
- Ticari niyet varsa şeffaf belirt.
- Yanıt kısa, uygulanabilir ve çağrı merkezi diline uygun olsun.`;

function displayAction(value: unknown) {
  const text = String(value ?? "");
  const map: Record<string, string> = {
    "Human Agent Escalation": "temsilci eskalasyonu",
    "Service Communication Only": "yalnızca servis iletişimi",
    "Technical Support": "teknik destek",
    "Digital Self-Service Guidance": "dijital self-servis yönlendirmesi",
    "Package Simplification": "paket sadeleştirme",
    "No Sales / Wait": "satış yok / bekle",
    "Cross-Sell": "çapraz satış",
    "Loyalty Recognition": "sadakat tanıma"
  };
  return map[text] ?? text;
}

function displayChannel(value: unknown) {
  const text = String(value ?? "");
  const map: Record<string, string> = {
    "Service channel only": "Yalnızca servis kanalı",
    "Service Channel Only": "Yalnızca servis kanalı",
    "Senior call center agent": "Kıdemli çağrı merkezi temsilcisi",
    "Call Center": "Çağrı merkezi",
    "Call Center + App Bill Detail": "Çağrı merkezi + uygulamada fatura detayı",
    "App or Call Center": "Mobil uygulama veya çağrı merkezi",
    "Mobile App": "Mobil uygulama",
    "Digital self-service": "Dijital self-servis"
  };
  return map[text] ?? text;
}

function displayGuardrail(value: unknown) {
  const text = String(value ?? "");
  const map: Record<string, string> = {
    "Suppress sales contact until trust recovers.": "Müşteri güveni toparlanana kadar satış teması yapma.",
    "Resolve the complaint before mentioning any commercial offer.": "Ticari tekliften önce şikayeti çöz.",
    "Marketing consent is missing; service communication only.": "Pazarlama izni yok; yalnızca servis iletişimi yap.",
    "Be transparent about price and conditions.": "Fiyat ve koşulları şeffaf anlat.",
    "Offer must be optional and transparent.": "Teklif opsiyonel ve şeffaf olmalı."
  };
  return map[text] ?? text;
}

function displayMetric(value: unknown) {
  const text = String(value ?? "");
  const map: Record<string, string> = {
    "Campaign fatigue reduction and opt-out prevention": "Kampanya yorgunluğunu azaltma ve iletişim izni kaybını önleme",
    "First call resolution and NPS recovery": "İlk çağrıda çözüm ve NPS toparlanması",
    "Complaint resolution before commercial engagement": "Ticari temastan önce şikayetin çözülmesi",
    "Bill dispute resolution": "Fatura itirazının çözüme bağlanması"
  };
  return map[text] ?? text;
}

function displayLabel(value: unknown) {
  const text = String(value ?? "");
  const map: Record<string, string> = {
    "App / digital channel problem": "uygulama / dijital kanal problemi",
    "Package confusion": "paket karmaşası",
    "Device installment issue": "cihaz taksit problemi",
    "Internet speed problem": "internet hız problemi",
    "Network issue": "şebeke problemi",
    "Payment / invoice issue": "ödeme / fatura problemi",
    "Customer service dissatisfaction": "müşteri hizmetleri memnuniyetsizliği",
    "Contract / commitment issue": "sözleşme / taahhüt problemi",
    "Roaming charge issue": "yurt dışı kullanım ücreti problemi",
    "Cancellation request": "iptal talebi",
    "TV / broadband service issue": "TV / geniş bant servis problemi",
    "Billing complaint": "fatura şikayeti"
  };
  return map[text] ?? text;
}

function buildDeterministicJourney(customer: Record<string, unknown>, transcript: string) {
  const unresolved = customer.resolution_status === "unresolved";
  const noConsent = customer.consent_status === false;
  const action = String(customer.next_best_action ?? "Digital Self-Service Guidance");

  return {
    call_summary: transcript || customer.complaint_text,
    ivr_intent: customer.ivr_predicted_intent,
    customer_360: {
      churn_risk_score: customer.churn_risk_score,
      port_out_risk_score: customer.port_out_risk_score,
      sentiment_label: customer.sentiment_label,
      urgency_level: customer.urgency_level,
      campaign_fatigue_score: customer.campaign_fatigue_score,
      consent_status: customer.consent_status,
      product_count: customer.product_count
    },
    decision_path: [
      "Müşteri çağrı merkezini aradı ve IVR niyeti yakalandı.",
      "Şikayet metni ve temsilci notu müşteri 360 sinyalleriyle birleştirildi.",
      "Ayrılma riski, operatör değiştirme riski, duygu, aciliyet, çözüm durumu ve kampanya yorgunluğu değerlendirildi.",
      noConsent
        ? "Müşteri pazarlama izni vermediği için sadece servis iletişimi seçildi."
        : unresolved
          ? "Çözülmemiş şikayet olduğu için satıştan önce çözüm/eskalasyon önceliklendirildi."
          : "Çözüm durumu ve izin bilgisine göre güvenli aksiyon seçildi."
    ],
    next_best_action: action,
    recommended_channel: displayChannel(customer.recommended_channel),
    trust_guardrail: displayGuardrail(customer.trust_guardrail),
    agent_response:
      action === "Human Agent Escalation"
        ? "Yaşadığınız sorunu anlıyorum. Önce bu konuyu netleştirip çözüm adımını birlikte ilerleteceğim; şu aşamada size satış teklifiyle gelmeyeceğim."
        : `${displayLabel(customer.complaint_category)} konunuz için en uygun sonraki adım ${displayAction(action)}. Koşulları ve seçenekleri açık şekilde paylaşacağım.`,
    success_metric: displayMetric(customer.success_metric)
  };
}

function buildFormattedFallback(customer: Record<string, unknown>, journey: ReturnType<typeof buildDeterministicJourney>) {
  const action = displayAction(journey.next_best_action);
  const channel = displayChannel(journey.recommended_channel);
  const guardrail = displayGuardrail(journey.trust_guardrail);
  const metric = displayMetric(journey.success_metric);

  return {
    durum_ozeti: `${displayLabel(customer.complaint_category)} için müşteri temsilci desteği bekliyor.`,
    temsilci_acilisi: journey.agent_response,
    ilk_yapilacaklar: [
      "Müşterinin talebini önceki temaslarla birlikte özetle.",
      "Çözüm durumunu ve izin bilgisini kontrol et.",
      "Aksiyonu net, kısa ve baskısız şekilde paylaş."
    ],
    risk_yorumu: "Aksiyon, duygu durumu, çözüm durumu, izin ve kampanya yorgunluğu birlikte değerlendirilerek seçildi.",
    onerilen_aksiyon: action,
    onerilen_kanal: channel,
    musteriye_soylenecek_yanit: journey.agent_response,
    yapilmamasi_gerekenler: [guardrail],
    guvenlik_kurali: guardrail,
    basari_metriği: metric
  };
}

function parseAiRecommendation(text: string, fallback: ReturnType<typeof buildFormattedFallback>) {
  try {
    const cleaned = text.replace(/^```json\s*/i, "").replace(/^```\s*/i, "").replace(/\s*```$/i, "").trim();
    const parsed = JSON.parse(cleaned);
    return { ...fallback, ...parsed };
  } catch {
    return {
      ...fallback,
      durum_ozeti: "OpenAI yapılandırılmış JSON döndürmedi; ham çıktı aşağıya alındı.",
      musteriye_soylenecek_yanit: text
    };
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as {
      customerId?: string;
      transcript?: string;
      useOpenAI?: boolean;
    };

    if (!body.customerId) {
      return NextResponse.json({ error: "customerId zorunlu" }, { status: 400 });
    }

    const rows = await readCsv("next_best_action_recommendations.csv");
    const customer = rows.find((row) => row.customer_id === body.customerId);
    if (!customer) {
      return NextResponse.json({ error: "Müşteri bulunamadı" }, { status: 404 });
    }

    const journey = buildDeterministicJourney(customer, body.transcript ?? "");
    const fallbackRecommendation = buildFormattedFallback(customer, journey);

    if (!body.useOpenAI) {
      return NextResponse.json({ mode: "rules", customer, journey, ai_recommendation: fallbackRecommendation });
    }

    if (!process.env.OPENAI_API_KEY) {
      return NextResponse.json({
        mode: "rules",
        customer,
        journey,
        ai_recommendation: fallbackRecommendation,
        warning: "OPENAI_API_KEY tanımlı değil. Yalnızca kural tabanlı akış döndürüldü."
      });
    }

    const client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
    const response = await client.responses.create({
      model: process.env.OPENAI_MODEL ?? "gpt-5-mini",
      instructions: FLOW_INSTRUCTIONS,
      input: `Müşteri çağrı transkripti:
${body.transcript || customer.complaint_text}

Müşteri sinyalleri:
${JSON.stringify(customer, null, 2)}

Kural tabanlı karar sinyali:
${JSON.stringify(journey, null, 2)}

Türkçeleştirilmiş fallback öneri:
${JSON.stringify(fallbackRecommendation, null, 2)}

Bu girdilere göre temsilcinin ekranında gösterilecek iyi yazılmış, doğal ve formatlı JSON çıktısını üret.`,
      max_output_tokens: 1400,
      reasoning: { effort: "low" }
    });

    const aiText = response.output_text?.trim();
    return NextResponse.json({
      mode: "openai",
      customer,
      journey,
      ai_recommendation: aiText ? parseAiRecommendation(aiText, fallbackRecommendation) : fallbackRecommendation
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Bilinmeyen akış route hatası";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
