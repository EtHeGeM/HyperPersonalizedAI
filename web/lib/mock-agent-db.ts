export type MockCustomerProfile = {
  customer_id: string;
  full_name: string;
  segment: string;
  tenure_months: number;
  arpu: number;
  products: string[];
  consent_status: boolean;
  preferred_channel: string;
  last_channel: string;
};

export type MockAnalysisResult = {
  customer_id: string;
  complaint_category: string;
  complaint_text: string;
  ivr_predicted_intent: string;
  sentiment_label: "negative" | "neutral" | "positive";
  urgency_level: "low" | "medium" | "high" | "critical";
  churn_risk_score: number;
  port_out_risk_score: number;
  campaign_fatigue_score: number;
  resolution_status: "resolved" | "unresolved" | "in_progress";
  product_propensity: {
    tv_plus: number;
    lifebox: number;
    paycell: number;
  };
};

export type MockContactEvent = {
  event_id: string;
  channel: string;
  occurred_at: string;
  summary: string;
  outcome: string;
};

export type MockRecommendation = {
  customer_id: string;
  next_best_action: string;
  action_priority: string;
  recommended_channel: string;
  reason_for_action: string;
  hidden_agent_action: string;
  what_not_to_do: string;
  trust_guardrail: string;
  success_metric: string;
};

export type MockCustomerRecord = {
  profile: MockCustomerProfile;
  analysis: MockAnalysisResult;
  contact_history: MockContactEvent[];
  recommendation: MockRecommendation;
};

const MOCK_CUSTOMERS: MockCustomerRecord[] = [
  {
    profile: {
      customer_id: "MOCK-1001",
      full_name: "Ece Yilmaz",
      segment: "Yüksek değerli",
      tenure_months: 74,
      arpu: 412,
      products: ["Mobil Hat", "Fiber İnternet", "TV+"],
      consent_status: true,
      preferred_channel: "Çağrı Merkezi",
      last_channel: "Mobil Uygulama"
    },
    analysis: {
      customer_id: "MOCK-1001",
      complaint_category: "İnternet hız problemi",
      complaint_text: "Akşam saatlerinde internet çok yavaşlıyor ve önceki destek kaydım çözülmedi.",
      ivr_predicted_intent: "technical_issue",
      sentiment_label: "negative",
      urgency_level: "high",
      churn_risk_score: 0.84,
      port_out_risk_score: 0.58,
      campaign_fatigue_score: 0.71,
      resolution_status: "unresolved",
      product_propensity: { tv_plus: 0.42, lifebox: 0.31, paycell: 0.18 }
    },
    contact_history: [
      {
        event_id: "EVT-9001",
        channel: "Mobil Uygulama",
        occurred_at: "2026-05-29T18:42:00+03:00",
        summary: "Hız testi başlatıldı, uygulama teknik destek makalesine yönlendirdi.",
        outcome: "Dijital kanalda çözülmedi"
      },
      {
        event_id: "EVT-9002",
        channel: "Çağrı Merkezi",
        occurred_at: "2026-05-31T20:15:00+03:00",
        summary: "Müşteri hız probleminin devam ettiğini bildirdi.",
        outcome: "Teknik kayıt açıldı"
      },
      {
        event_id: "EVT-9003",
        channel: "SMS",
        occurred_at: "2026-06-01T10:05:00+03:00",
        summary: "Teknik ekip incelemesi için kayıt numarası paylaşıldı.",
        outcome: "Müşteri geri dönüş saatinin netleşmesini istedi"
      },
      {
        event_id: "EVT-9004",
        channel: "Çağrı Merkezi",
        occurred_at: "2026-06-02T19:36:00+03:00",
        summary: "Müşteri aynı sorunu tekrar anlattığını, önceki kayıtların görülmediğini söyledi.",
        outcome: "Güven kaybı oluştu, kıdemli temsilci geri araması istendi"
      }
    ],
    recommendation: {
      customer_id: "MOCK-1001",
      next_best_action: "Kıdemli temsilciye eskalasyon + teknik çözüm",
      action_priority: "Kritik",
      recommended_channel: "Kıdemli teknik çağrı merkezi temsilcisi",
      reason_for_action: "Çözülmemiş teknik şikayet, negatif duygu ve yüksek ayrılma riski satış yerine servis onarımı gerektirir.",
      hidden_agent_action: "Önce aktif arıza kaydını devral, teknik kontrol başlat ve net geri dönüş zamanı ver.",
      what_not_to_do: "İnternet sorunu çözülmeden TV+, ek paket veya taahhüt yenileme teklifi yapma.",
      trust_guardrail: "Müşteriye baştan anlattırma; önceki temasları gördüğünü söyle ve çözüm sorumluluğunu al.",
      success_metric: "İlk çağrıda çözüm veya 24 saat içinde teknik geri dönüş"
    }
  },
  {
    profile: {
      customer_id: "MOCK-1002",
      full_name: "Mert Kaya",
      segment: "Ana kitle",
      tenure_months: 28,
      arpu: 196,
      products: ["Mobil Hat"],
      consent_status: false,
      preferred_channel: "SMS",
      last_channel: "IVR"
    },
    analysis: {
      customer_id: "MOCK-1002",
      complaint_category: "Fatura şikayeti",
      complaint_text: "Son faturam beklediğimden yüksek geldi, detayını anlayamadım.",
      ivr_predicted_intent: "bill_question",
      sentiment_label: "neutral",
      urgency_level: "medium",
      churn_risk_score: 0.52,
      port_out_risk_score: 0.24,
      campaign_fatigue_score: 0.36,
      resolution_status: "in_progress",
      product_propensity: { tv_plus: 0.21, lifebox: 0.28, paycell: 0.49 }
    },
    contact_history: [
      {
        event_id: "EVT-9011",
        channel: "IVR",
        occurred_at: "2026-06-01T09:20:00+03:00",
        summary: "Fatura detay menüsü dinlendi, temsilciye bağlanma seçildi.",
        outcome: "Temsilci talep edildi"
      },
      {
        event_id: "EVT-9012",
        channel: "Çağrı Merkezi",
        occurred_at: "2026-06-01T09:34:00+03:00",
        summary: "Müşteri fatura farkının hangi kalemden geldiğini sordu.",
        outcome: "Fatura detay dökümü incelenecek notu alındı"
      },
      {
        event_id: "EVT-9013",
        channel: "E-posta",
        occurred_at: "2026-06-02T11:12:00+03:00",
        summary: "Fatura kalemlerinin yazılı açıklaması istendi.",
        outcome: "Servis bilgilendirme yanıtı bekleniyor"
      }
    ],
    recommendation: {
      customer_id: "MOCK-1002",
      next_best_action: "Fatura açıklaması + yalnızca servis iletişimi",
      action_priority: "Yüksek",
      recommended_channel: "Çağrı Merkezi",
      reason_for_action: "Pazarlama izni yok; fatura kalemleri sade ve şeffaf açıklanmalı.",
      hidden_agent_action: "Fatura farkını kalem kalem açıkla, gerekirse itiraz kaydı aç.",
      what_not_to_do: "Kampanya, ek ürün veya ticari teklif önerme.",
      trust_guardrail: "İzin yoksa yalnızca hizmet ve çözüm iletişimi yap.",
      success_metric: "Fatura itirazının ilk temasta netleştirilmesi"
    }
  },
  {
    profile: {
      customer_id: "MOCK-1003",
      full_name: "Selin Demir",
      segment: "Genç segment",
      tenure_months: 15,
      arpu: 148,
      products: ["Mobil Hat", "Paycell"],
      consent_status: true,
      preferred_channel: "Mobil Uygulama",
      last_channel: "Bayi"
    },
    analysis: {
      customer_id: "MOCK-1003",
      complaint_category: "Paket karmaşası",
      complaint_text: "Tarife değişikliği sonrası kullanım haklarım konusunda kafam karıştı.",
      ivr_predicted_intent: "package_change",
      sentiment_label: "positive",
      urgency_level: "low",
      churn_risk_score: 0.22,
      port_out_risk_score: 0.12,
      campaign_fatigue_score: 0.18,
      resolution_status: "resolved",
      product_propensity: { tv_plus: 0.33, lifebox: 0.72, paycell: 0.66 }
    },
    contact_history: [
      {
        event_id: "EVT-9021",
        channel: "Bayi",
        occurred_at: "2026-05-25T14:05:00+03:00",
        summary: "Paket içeriği anlatıldı, müşteri uygulamada detayları görmek istedi.",
        outcome: "Çözüldü"
      },
      {
        event_id: "EVT-9022",
        channel: "Mobil Uygulama",
        occurred_at: "2026-05-26T16:22:00+03:00",
        summary: "Müşteri kalan kullanım haklarını uygulamada görüntüledi.",
        outcome: "Self-servis işlem tamamlandı"
      },
      {
        event_id: "EVT-9023",
        channel: "Push",
        occurred_at: "2026-05-27T12:40:00+03:00",
        summary: "Paket değişikliği bilgilendirmesi gönderildi.",
        outcome: "Müşteri bilgilendirmeyi açtı"
      }
    ],
    recommendation: {
      customer_id: "MOCK-1003",
      next_best_action: "Dijital self-servis yönlendirmesi + düşük baskılı Lifebox önerisi",
      action_priority: "Düşük",
      recommended_channel: "Mobil Uygulama",
      reason_for_action: "Sorun çözülmüş, duygu pozitif ve Lifebox eğilimi yüksek; düşük baskılı önerim uygun.",
      hidden_agent_action: "Önce paket haklarını uygulamada göster, sonra opsiyonel Lifebox faydasını sorarsa anlat.",
      what_not_to_do: "Teklifi zorunlu veya süresi hemen dolacak gibi sunma.",
      trust_guardrail: "Teklif opsiyonel ve şeffaf olmalı.",
      success_metric: "Self-servis tamamlama ve düşük şikayet tekrar oranı"
    }
  }
];

function waitForMockDb() {
  return new Promise((resolve) => setTimeout(resolve, 120));
}

export async function listMockCustomers() {
  await waitForMockDb();
  return MOCK_CUSTOMERS.map(({ profile, analysis, recommendation }) => ({
    customer_id: profile.customer_id,
    full_name: profile.full_name,
    segment: profile.segment,
    complaint_category: analysis.complaint_category,
    sentiment_label: analysis.sentiment_label,
    churn_risk_score: analysis.churn_risk_score,
    port_out_risk_score: analysis.port_out_risk_score,
    consent_status: profile.consent_status,
    next_best_action: recommendation.next_best_action
  }));
}

export async function getMockCustomerProfile(customerId: string) {
  await waitForMockDb();
  return MOCK_CUSTOMERS.find((record) => record.profile.customer_id === customerId)?.profile ?? null;
}

export async function getMockAnalysisResult(customerId: string) {
  await waitForMockDb();
  return MOCK_CUSTOMERS.find((record) => record.analysis.customer_id === customerId)?.analysis ?? null;
}

export async function getMockContactHistory(customerId: string) {
  await waitForMockDb();
  return MOCK_CUSTOMERS.find((record) => record.profile.customer_id === customerId)?.contact_history ?? [];
}

export async function getMockRecommendation(customerId: string) {
  await waitForMockDb();
  return MOCK_CUSTOMERS.find((record) => record.recommendation.customer_id === customerId)?.recommendation ?? null;
}
