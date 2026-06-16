import OpenAI from "openai";
import {
  getAgentAnalysisResult,
  getAgentContactHistory,
  getAgentCustomerProfile,
  getAgentRecommendation,
  listAgentCustomersFromSources
} from "@/lib/csv-agent-db";
import {
  MockAnalysisResult,
  MockContactEvent,
  MockCustomerProfile,
  MockRecommendation
} from "@/lib/mock-agent-db";

export type AgentStep = {
  id: string;
  agent: string;
  status: "completed" | "skipped";
  summary: string;
  evidence: Record<string, unknown>;
};

export type AgentToolCall = {
  tool: string;
  arguments: Record<string, unknown>;
  output: unknown;
};

export type AgentChatMessage = {
  role: "user" | "assistant";
  content: string;
};

export type ActivationPlan = {
  contact_policy: {
    marketing_allowed: boolean;
    service_only: boolean;
    sales_suppressed: boolean;
    reasons: string[];
    allowed_channels: string[];
    blocked_channels: string[];
  };
  triggers: {
    trigger_id: string;
    event: string;
    channel: string;
    timing: string;
    purpose: string;
    status: "ready" | "blocked" | "review_required";
    reason: string;
  }[];
  prompts: {
    prompt_id: string;
    channel: string;
    purpose: string;
    system_prompt: string;
    user_prompt: string;
    draft_text_tr: string;
    guardrail: string;
    status: "ready" | "blocked" | "review_required";
  }[];
  activation_jobs: {
    job_id: string;
    trigger_id: string;
    tool_name: string;
    payload: Record<string, unknown>;
    status: "created" | "blocked" | "review_required";
  }[];
  compliance: {
    approved: boolean;
    review_required: boolean;
    blocked_reasons: string[];
    reviewer_note: string;
  };
};

export type AgentRunResult = {
  run_id: string;
  mode: "rules" | "openai" | "tool_calling";
  customer: MockCustomerProfile;
  analysis: MockAnalysisResult;
  contact_history: MockContactEvent[];
  steps: AgentStep[];
  ui_payload: {
    customer_profile: MockCustomerProfile;
    analysis_result: MockAnalysisResult;
    contact_history: MockContactEvent[];
    recommendation: MockRecommendation;
    agent_panel: {
      primary_action: string;
      priority: string;
      channel: string;
      opening_line: string;
      next_internal_action: string;
      warning: string;
      trust_guardrail: string;
      success_metric: string;
    };
  };
  final_recommendation: {
    next_best_action: string;
    action_priority: string;
    recommended_channel: string;
    agent_opening: string;
    hidden_agent_action: string;
    customer_message: string;
    what_not_to_do: string;
    trust_guardrail: string;
    success_metric: string;
  };
  activation_plan?: ActivationPlan;
  tool_calls?: AgentToolCall[];
  ai_synthesis?: string;
  warning?: string;
};

export type AgentChatResult = AgentRunResult & {
  chat: {
    answer: string;
    used_openai: boolean;
    messages: AgentChatMessage[];
    grounded_context: {
      customer_id: string;
      churn_risk_band: string;
      port_out_risk_band: string;
      latest_contact: MockContactEvent | null;
      contact_policy: ActivationPlan["contact_policy"];
    };
  };
};

function riskBand(score: number) {
  if (score >= 0.8) return "Kritik";
  if (score >= 0.6) return "Yüksek";
  if (score >= 0.3) return "Orta";
  return "Düşük";
}

function sourceLabel(customerId: string) {
  return customerId.startsWith("MOCK-") ? "mock veritabanı" : "CSV NBA dataset";
}

function buildAgentOpening(analysis: MockAnalysisResult, recommendation: MockRecommendation) {
  if (recommendation.next_best_action.toLocaleLowerCase("tr-TR").includes("eskalasyon")) {
    return "Yaşadığınız süreci görüyorum. Önce açık kalan kaydı ve teknik çözüm adımını devralacağım; şu anda size satış teklifiyle gelmeyeceğim.";
  }
  if (!recommendation.next_best_action.toLocaleLowerCase("tr-TR").includes("öneri")) {
    return `${analysis.complaint_category} konunuz için önce kayıtları kontrol edip size net çözüm adımını aktaracağım.`;
  }
  return "Önce mevcut talebinizin çözüldüğünü teyit edeceğim; uygunsa yalnızca opsiyonel faydayı şeffaf şekilde paylaşacağım.";
}

function buildUiPayload(
  profile: MockCustomerProfile,
  analysis: MockAnalysisResult,
  contactHistory: MockContactEvent[],
  recommendation: MockRecommendation
): AgentRunResult["ui_payload"] {
  return {
    customer_profile: profile,
    analysis_result: analysis,
    contact_history: contactHistory,
    recommendation,
    agent_panel: {
      primary_action: recommendation.next_best_action,
      priority: recommendation.action_priority,
      channel: recommendation.recommended_channel,
      opening_line: buildAgentOpening(analysis, recommendation),
      next_internal_action: recommendation.hidden_agent_action,
      warning: recommendation.what_not_to_do,
      trust_guardrail: recommendation.trust_guardrail,
      success_metric: recommendation.success_metric
    }
  };
}

function buildAutomationSteps(input: {
  customerId: string;
  transcript: string;
  profile: MockCustomerProfile;
  analysis: MockAnalysisResult;
  contactHistory: MockContactEvent[];
  recommendation: MockRecommendation;
  uiPayload: AgentRunResult["ui_payload"];
}): AgentStep[] {
  const source = sourceLabel(input.customerId);
  return [
    {
      id: "profile-db",
      agent: "Müşteri Profili Çekme Ajanı",
      status: "completed",
      summary: `${source} üzerinden müşteri kimliği, segment, ürün ve izin bilgileri çekildi.`,
      evidence: {
        sorgu: input.customerId.startsWith("MOCK-")
          ? `SELECT * FROM customer_profile WHERE customer_id = '${input.customerId}'`
          : `CSV next_best_action_recommendations.csv WHERE customer_id = '${input.customerId}'`,
        donen_alanlar: ["ad_soyad", "segment", "urunler", "izin_durumu", "tercih_edilen_kanal"],
        kayit: input.profile
      }
    },
    {
      id: "analysis-db",
      agent: "Analiz Sonucu Çekme Ajanı",
      status: "completed",
      summary: `${source} üzerinden müşteriye ait risk, sentiment, IVR ve şikayet analizleri çekildi.`,
      evidence: {
        sorgu: input.customerId.startsWith("MOCK-")
          ? `SELECT * FROM analysis_results WHERE customer_id = '${input.customerId}'`
          : `CSV risk/sentiment/ivr columns WHERE customer_id = '${input.customerId}'`,
        risk_bandı: {
          ayrilma_riski: riskBand(input.analysis.churn_risk_score),
          operator_degistirme_riski: riskBand(input.analysis.port_out_risk_score),
          kampanya_yorgunlugu: riskBand(input.analysis.campaign_fatigue_score)
        },
        kayit: input.analysis
      }
    },
    {
      id: "history-db",
      agent: "Temas Geçmişi Çekme Ajanı",
      status: "completed",
      summary: `${source} üzerinden son kanal temasları ve sonuçları arayüz için toplandı.`,
      evidence: {
        sorgu: input.customerId.startsWith("MOCK-")
          ? `SELECT * FROM contact_history WHERE customer_id = '${input.customerId}' ORDER BY occurred_at DESC`
          : `CSV channel/app/dealer/contact columns WHERE customer_id = '${input.customerId}'`,
        bulunan_temas_sayisi: input.contactHistory.length,
        son_temas: input.contactHistory[0] ?? null,
        cagri_notu: input.transcript || null
      }
    },
    {
      id: "recommendation-db",
      agent: "Öneri Kaydı Çekme Ajanı",
      status: "completed",
      summary: `${source} üzerinden NBA, kanal, guardrail ve başarı metriği çekildi.`,
      evidence: {
        sorgu: input.customerId.startsWith("MOCK-")
          ? `SELECT * FROM recommendations WHERE customer_id = '${input.customerId}'`
          : `CSV NBA decision columns WHERE customer_id = '${input.customerId}'`,
        kayit: input.recommendation
      }
    },
    {
      id: "payload-builder",
      agent: "Arayüz Paketi Hazırlama Ajanı",
      status: "completed",
      summary: "Profil, analiz, temas geçmişi ve öneri kayıtları tek bir arayüz veri paketine dönüştürüldü.",
      evidence: {
        arayuz_bolumleri: ["müşteri profili", "analiz sonucu", "temas geçmişi", "öneri kaydı", "temsilci paneli"],
        temsilci_paneli: input.uiPayload.agent_panel
      }
    },
    {
      id: "guardrail",
      agent: "Arayüz Güvenlik Kontrol Ajanı",
      status: "completed",
      summary: "Arayüze aktarılacak çıktı consent, çözülmemiş şikayet ve satış baskısı riskine göre kontrol edildi.",
      evidence: {
        izin_durumu: input.profile.consent_status ? "İzin var" : "İzin yok",
        cozum_durumu: input.analysis.resolution_status,
        duygu: input.analysis.sentiment_label,
        yapilmamasi_gereken: input.recommendation.what_not_to_do,
        arayuze_hazir: true
      }
    }
  ];
}

function buildFinalRecommendation(analysis: MockAnalysisResult, recommendation: MockRecommendation) {
  return {
    next_best_action: recommendation.next_best_action,
    action_priority: recommendation.action_priority,
    recommended_channel: recommendation.recommended_channel,
    agent_opening: buildAgentOpening(analysis, recommendation),
    hidden_agent_action: recommendation.hidden_agent_action,
    customer_message: `${analysis.complaint_category} konunuz için kayıtlarınızı kontrol ettim. Önceliğim çözüm adımını netleştirmek ve sonraki aksiyonu açık şekilde paylaşmak.`,
    what_not_to_do: recommendation.what_not_to_do,
    trust_guardrail: recommendation.trust_guardrail,
    success_metric: recommendation.success_metric
  };
}

function latestUserMessage(messages: AgentChatMessage[]) {
  return [...messages].reverse().find((message) => message.role === "user")?.content.trim() ?? "";
}

function compactChatHistory(messages: AgentChatMessage[]) {
  return messages
    .slice(-8)
    .map((message) => `${message.role === "user" ? "Kullanıcı" : "Asistan"}: ${message.content}`)
    .join("\n");
}

function buildDeterministicChatAnswer(input: {
  question: string;
  profile: MockCustomerProfile;
  analysis: MockAnalysisResult;
  contactHistory: MockContactEvent[];
  recommendation: MockRecommendation;
  activationPlan: ActivationPlan;
}) {
  const latestContacts = input.contactHistory.slice(0, 3);
  const priorContactText = latestContacts.length
    ? latestContacts
        .map((contact) => `${contact.channel} kanalındaki "${contact.summary}" notunu`)
        .join(", ")
    : "önceki temas kaydı görünmediği için bu görüşmedeki bilgilerinizi";
  const solutionPromise =
    input.analysis.resolution_status === "resolved"
      ? "çözümün sizin tarafınızda da tamamlandığını teyit edeceğim"
      : input.analysis.urgency_level === "high" || input.analysis.urgency_level === "critical"
        ? "açık kaydı öncelikli olarak devralıp teknik kontrol ve net geri dönüş zamanını paylaşacağım"
        : "kaydınızı kontrol edip net çözüm adımını paylaşacağım";

  return [
    `Merhaba, ben Eren. ${input.analysis.complaint_category} konunuzla ilgili önceki görüşmelerinizi inceledim; ${priorContactText} görüyorum.`,
    `Sizi tekrar aynı detayları anlatmak zorunda bırakmadan ${solutionPromise}.`,
    `${input.recommendation.what_not_to_do.toLocaleLowerCase("tr-TR").includes("kampanya") || input.analysis.resolution_status !== "resolved"
      ? "Bu aşamada size kampanya ya da ek ürün teklifiyle gelmeyeceğim; önce mevcut talebinizi sonuçlandıracağım."
      : "Talebiniz netleştikten sonra yalnızca ihtiyacınız olursa seçenekleri şeffaf şekilde paylaşırım."}`,
    "Şimdi kaydınızı kontrol ediyorum; size uygulanacak adımı ve beklenen dönüş zamanını açıkça aktaracağım."
  ].join("\n");
}

async function buildOpenAIChatAnswer(input: {
  messages: AgentChatMessage[];
  profile: MockCustomerProfile;
  analysis: MockAnalysisResult;
  contactHistory: MockContactEvent[];
  recommendation: MockRecommendation;
  activationPlan: ActivationPlan;
}) {
  const client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
  const model = process.env.OPENAI_MODEL ?? "gpt-5-mini";
  const response = await client.responses.create({
    model,
    instructions: `Sen Eren adlı Turkcell tarzı telco müşteri temsilcisisin.
Yalnızca müşteriye doğrudan söylenecek temsilci yanıtını yaz. Analiz, churn skoru, port-out riski, guardrail, politika, tool, veri tabanı veya iç aksiyon başlığı yazma.
Sadece verilen müşteri profili, önceki iletişim geçmişi, şikayet durumu ve öneri kaydına dayan.
Türkçe, kısa, empatik ve birinci tekil şahısla konuş. Gerekirse "Merhaba, ben Eren" diye başla.
İzin yoksa veya şikayet çözülmemişse pazarlama mesajı, kampanya ya da satış önerisi verme; önce servis çözümünü sahiplen.
Müşteriye aynı konuyu baştan anlattırma; önceki temasları gördüğünü doğal şekilde belirt. Gizli düşünce zinciri yazma.`,
    input: JSON.stringify(
      {
        chat_history: compactChatHistory(input.messages),
        customer_profile: input.profile,
        analysis_result: input.analysis,
        contact_history: input.contactHistory,
        recommendation: input.recommendation,
        activation_plan: input.activationPlan,
        requested_output:
          "Yalnızca müşteriye söylenecek kısa temsilci yanıtını üret. İç değerlendirme, skor, politika veya arka plan aksiyonunu yazma."
      },
      null,
      2
    ),
    max_output_tokens: 900,
    reasoning: { effort: "low" }
  });

  return response.output_text?.trim();
}

export async function getAgentCustomerIndex() {
  return listAgentCustomersFromSources();
}

function buildContactPolicy(profile: MockCustomerProfile, analysis: MockAnalysisResult, recommendation: MockRecommendation): ActivationPlan["contact_policy"] {
  const reasons: string[] = [];
  const blockedChannels: string[] = [];
  const allowedChannels: string[] = [];
  const unresolved = analysis.resolution_status !== "resolved";
  const negative = analysis.sentiment_label === "negative";
  const fatigueHigh = analysis.campaign_fatigue_score >= 0.6;

  if (!profile.consent_status) {
    reasons.push("Pazarlama izni yok; yalnızca servis iletişimi yapılabilir.");
    blockedChannels.push("sms_marketing", "push_marketing", "digital_ad", "outbound_sales_call");
  }
  if (unresolved) {
    reasons.push("Şikayet çözülmemiş; satış ve reklam tetiklemeleri bastırılır.");
    blockedChannels.push("digital_ad", "cross_sell_push", "outbound_sales_call");
  }
  if (negative) {
    reasons.push("Duygu negatif; önce güven tamiri ve çözüm dili kullanılmalı.");
  }
  if (fatigueHigh) {
    reasons.push("Kampanya yorgunluğu yüksek; outbound satış baskısı engellenir.");
    blockedChannels.push("outbound_sales_call", "bulk_sms", "retargeting_ad");
  }
  if (recommendation.what_not_to_do) {
    reasons.push(`NBA guardrail: ${recommendation.what_not_to_do}`);
  }

  const marketingAllowed = profile.consent_status && !unresolved && !negative && !fatigueHigh;
  if (marketingAllowed) {
    allowedChannels.push("app_inbox", "push", "sms", "digital_ad", "outbound_call_if_needed");
    reasons.push("Pazarlama aktivasyonu izinli; düşük baskılı, şeffaf ve opsiyonel teklif yapılabilir.");
  } else {
    allowedChannels.push("service_call", "app_inbox_service", "agent_assist");
  }

  return {
    marketing_allowed: marketingAllowed,
    service_only: !marketingAllowed,
    sales_suppressed: !marketingAllowed,
    reasons,
    allowed_channels: [...new Set(allowedChannels)],
    blocked_channels: [...new Set(blockedChannels)]
  };
}

function strongestPropensity(analysis: MockAnalysisResult) {
  return Object.entries(analysis.product_propensity).sort((a, b) => b[1] - a[1])[0] ?? ["none", 0];
}

function buildActivationTriggers(
  profile: MockCustomerProfile,
  analysis: MockAnalysisResult,
  recommendation: MockRecommendation,
  policy: ActivationPlan["contact_policy"]
): ActivationPlan["triggers"] {
  const [product, propensity] = strongestPropensity(analysis);
  const serviceTrigger = {
    trigger_id: `TRG-${profile.customer_id}-SERVICE`,
    event: analysis.resolution_status === "resolved" ? "post_resolution_followup" : "unresolved_complaint_detected",
    channel: recommendation.recommended_channel,
    timing: analysis.urgency_level === "high" || analysis.urgency_level === "critical" ? "immediate" : "same_business_day",
    purpose: recommendation.next_best_action,
    status: "ready" as const,
    reason: recommendation.reason_for_action
  };

  const triggers: ActivationPlan["triggers"] = [serviceTrigger];
  const marketingTrigger = {
    trigger_id: `TRG-${profile.customer_id}-MKT-${product.toUpperCase()}`,
    event: `high_propensity_${product}_${Math.round(propensity * 100)}pct`,
    channel: profile.preferred_channel === "Mobil Uygulama" ? "push" : "sms_or_app_inbox",
    timing: "after_service_resolution_confirmation",
    purpose: `${product} için opsiyonel birebir fayda mesajı`,
    status: policy.marketing_allowed ? ("ready" as const) : ("blocked" as const),
    reason: policy.marketing_allowed
      ? "İzin, düşük yorgunluk ve çözülmüş şikayet koşulları sağlandı."
      : "Pazarlama tetiklemesi guardrail nedeniyle bastırıldı."
  };
  triggers.push(marketingTrigger);

  const adTrigger = {
    trigger_id: `TRG-${profile.customer_id}-AD`,
    event: "one_to_one_ad_audience_candidate",
    channel: "digital_ad",
    timing: "next_eligible_campaign_window",
    purpose: "Birebir reklam hedeflemesi için güvenli kreatif brief",
    status: policy.marketing_allowed ? ("review_required" as const) : ("blocked" as const),
    reason: policy.marketing_allowed
      ? "Reklam kreatifi marka/hukuk onayı gerektirir."
      : "Dijital reklam tetiklemesi izin veya çözüm guardrail nedeniyle bastırıldı."
  };
  triggers.push(adTrigger);

  return triggers;
}

function buildActivationPrompts(
  profile: MockCustomerProfile,
  analysis: MockAnalysisResult,
  recommendation: MockRecommendation,
  policy: ActivationPlan["contact_policy"],
  triggers: ActivationPlan["triggers"]
): ActivationPlan["prompts"] {
  const [product, propensity] = strongestPropensity(analysis);
  const serviceDraft =
    analysis.resolution_status === "resolved"
      ? `${analysis.complaint_category} konunuzun çözüldüğünü teyit etmek ve ihtiyaç olursa destek olmak için buradayız.`
      : `${analysis.complaint_category} konunuzda önce açık kaydı kontrol edip çözüm adımını netleştireceğiz. Şu aşamada satış teklifi sunmayacağız.`;
  const marketingDraft = `${product} seçeneğini kullanımınıza uygun olabilecek opsiyonel bir fayda olarak inceleyebilirsiniz. Koşullar açıkça paylaşılır; karar tamamen size aittir.`;
  const adDraft = `${product} için sade, fayda odaklı ve baskısız kreatif: ihtiyacınıza uygunsa seçenekleri uygulamada karşılaştırın.`;

  return triggers.map((trigger) => {
    const isMarketing = trigger.trigger_id.includes("-MKT-") || trigger.trigger_id.includes("-AD");
    const status = isMarketing && !policy.marketing_allowed ? "blocked" : trigger.status;
    return {
      prompt_id: `PRM-${trigger.trigger_id}`,
      channel: trigger.channel,
      purpose: trigger.purpose,
      system_prompt: `Sen Telco CRM iletişim asistanısın. Türkçe, kısa, şeffaf, manipülatif olmayan ve müşteri güvenini önceleyen metin üret. Hassas kişisel çıkarım yapma. Ticari niyet varsa açık belirt.`,
      user_prompt: JSON.stringify(
        {
          customer_id: profile.customer_id,
          segment: profile.segment,
          consent_status: profile.consent_status,
          complaint_category: analysis.complaint_category,
          sentiment_label: analysis.sentiment_label,
          resolution_status: analysis.resolution_status,
          churn_risk_score: analysis.churn_risk_score,
          campaign_fatigue_score: analysis.campaign_fatigue_score,
          recommended_action: recommendation.next_best_action,
          strongest_propensity: { product, propensity },
          channel: trigger.channel,
          purpose: trigger.purpose,
          forbidden: recommendation.what_not_to_do,
          guardrail: recommendation.trust_guardrail
        },
        null,
        2
      ),
      draft_text_tr: trigger.trigger_id.includes("-AD") ? adDraft : isMarketing ? marketingDraft : serviceDraft,
      guardrail: isMarketing ? "Pazarlama izni, çözüm durumu ve kampanya yorgunluğu uygun değilse üretme/gönderme." : recommendation.trust_guardrail,
      status
    };
  });
}

function buildActivationJobs(triggers: ActivationPlan["triggers"], prompts: ActivationPlan["prompts"]): ActivationPlan["activation_jobs"] {
  return triggers.map((trigger) => {
    const prompt = prompts.find((item) => item.prompt_id === `PRM-${trigger.trigger_id}`);
    const toolName =
      trigger.channel === "digital_ad"
        ? "mock_ad_audience_activation"
        : trigger.channel.toLocaleLowerCase("tr-TR").includes("call") || trigger.channel.toLocaleLowerCase("tr-TR").includes("çağrı")
          ? "mock_outbound_call_queue"
          : "mock_message_queue";
    return {
      job_id: `JOB-${trigger.trigger_id}`,
      trigger_id: trigger.trigger_id,
      tool_name: toolName,
      payload: {
        channel: trigger.channel,
        timing: trigger.timing,
        purpose: trigger.purpose,
        prompt_id: prompt?.prompt_id,
        draft_text_tr: prompt?.draft_text_tr
      },
      status: trigger.status === "blocked" || prompt?.status === "blocked" ? "blocked" : trigger.status === "review_required" ? "review_required" : "created"
    };
  });
}

function buildActivationCompliance(
  policy: ActivationPlan["contact_policy"],
  prompts: ActivationPlan["prompts"],
  jobs: ActivationPlan["activation_jobs"]
): ActivationPlan["compliance"] {
  const blockedReasons = [
    ...policy.reasons.filter((reason) => reason.includes("bastırılır") || reason.includes("izin yok") || reason.includes("yüksek")),
    ...prompts.filter((prompt) => prompt.status === "blocked").map((prompt) => `${prompt.channel} prompt blocked: ${prompt.guardrail}`)
  ];
  const reviewRequired = jobs.some((job) => job.status === "review_required");
  const createdMarketingJob = jobs.some((job) => job.status === "created" && String(job.tool_name).includes("message"));
  return {
    approved: blockedReasons.length === 0 || (!createdMarketingJob && policy.service_only),
    review_required: reviewRequired,
    blocked_reasons: [...new Set(blockedReasons)],
    reviewer_note: reviewRequired
      ? "Reklam/kreatif aktivasyonu marka, hukuk ve KVKK/izin kontrolünden sonra çalıştırılmalı."
      : policy.service_only
        ? "Sadece servis iletişimi veya agent assist aktivasyonu çalıştırıldı."
        : "Kişiselleştirilmiş pazarlama tetiklemeleri düşük baskılı ve izinli koşulda çalıştırılabilir."
  };
}

function buildActivationPlan(
  profile: MockCustomerProfile,
  analysis: MockAnalysisResult,
  recommendation: MockRecommendation
): ActivationPlan {
  const contactPolicy = buildContactPolicy(profile, analysis, recommendation);
  const triggers = buildActivationTriggers(profile, analysis, recommendation, contactPolicy);
  const prompts = buildActivationPrompts(profile, analysis, recommendation, contactPolicy, triggers);
  const activationJobs = buildActivationJobs(triggers, prompts);
  const compliance = buildActivationCompliance(contactPolicy, prompts, activationJobs);
  return {
    contact_policy: contactPolicy,
    triggers,
    prompts,
    activation_jobs: activationJobs,
    compliance
  };
}

const AGENT_TOOLS = [
  {
    type: "function",
    name: "get_customer_profile",
    description: "Mock veya CSV NBA dataset kaynağından müşteri profilini getirir.",
    parameters: {
      type: "object",
      additionalProperties: false,
      properties: {
        customerId: { type: "string", description: "Müşteri kimliği, örn. MOCK-1001 veya CUST-000001" }
      },
      required: ["customerId"]
    },
    strict: true
  },
  {
    type: "function",
    name: "get_analysis_result",
    description: "Mock veya CSV kaynağından risk, sentiment, IVR ve şikayet analizini getirir.",
    parameters: {
      type: "object",
      additionalProperties: false,
      properties: {
        customerId: { type: "string" }
      },
      required: ["customerId"]
    },
    strict: true
  },
  {
    type: "function",
    name: "get_contact_history",
    description: "Mock veya CSV sinyallerinden son temas geçmişini getirir.",
    parameters: {
      type: "object",
      additionalProperties: false,
      properties: {
        customerId: { type: "string" }
      },
      required: ["customerId"]
    },
    strict: true
  },
  {
    type: "function",
    name: "get_recommendation",
    description: "Mock veya CSV NBA kaynağından öneri, kanal, guardrail ve başarı metriğini getirir.",
    parameters: {
      type: "object",
      additionalProperties: false,
      properties: {
        customerId: { type: "string" }
      },
      required: ["customerId"]
    },
    strict: true
  },
  {
    type: "function",
    name: "build_agent_payload",
    description: "Profil, analiz, temas geçmişi ve öneriyi temsilci ekranı veri paketine dönüştürür.",
    parameters: {
      type: "object",
      additionalProperties: false,
      properties: {
        customerId: { type: "string" },
        transcript: { type: "string" }
      },
      required: ["customerId", "transcript"]
    },
    strict: true
  },
  {
    type: "function",
    name: "run_guardrail_check",
    description: "İzin, çözülmemiş şikayet, satış baskısı ve güven bariyeri kontrollerini yapar.",
    parameters: {
      type: "object",
      additionalProperties: false,
      properties: {
        customerId: { type: "string" }
      },
      required: ["customerId"]
    },
    strict: true
  },
  {
    type: "function",
    name: "determine_contact_policy",
    description: "Müşteri bazında pazarlama, servis-only, engellenen kanallar ve nedenlerini belirler.",
    parameters: {
      type: "object",
      additionalProperties: false,
      properties: {
        customerId: { type: "string" }
      },
      required: ["customerId"]
    },
    strict: true
  },
  {
    type: "function",
    name: "build_activation_triggers",
    description: "Birebir SMS/push/reklam/arama tetikleyicilerini ve engellenen tetikleri üretir.",
    parameters: {
      type: "object",
      additionalProperties: false,
      properties: {
        customerId: { type: "string" }
      },
      required: ["customerId"]
    },
    strict: true
  },
  {
    type: "function",
    name: "generate_channel_prompts",
    description: "Her kanal için prompt, kullanıcı bağlamı, taslak metin ve guardrail üretir.",
    parameters: {
      type: "object",
      additionalProperties: false,
      properties: {
        customerId: { type: "string" }
      },
      required: ["customerId"]
    },
    strict: true
  },
  {
    type: "function",
    name: "create_mock_activation_jobs",
    description: "Tetikleyici ve promptları mock queue/ad/call activation job kayıtlarına dönüştürür; gerçek gönderim yapmaz.",
    parameters: {
      type: "object",
      additionalProperties: false,
      properties: {
        customerId: { type: "string" }
      },
      required: ["customerId"]
    },
    strict: true
  },
  {
    type: "function",
    name: "run_activation_compliance_check",
    description: "Birebir reklam, metin ve arama tetiklerini final izin, şikayet ve manipülasyon guardrail kontrolünden geçirir.",
    parameters: {
      type: "object",
      additionalProperties: false,
      properties: {
        customerId: { type: "string" }
      },
      required: ["customerId"]
    },
    strict: true
  }
];

const REQUIRED_AGENT_TOOL_NAMES = [
  "get_customer_profile",
  "get_analysis_result",
  "get_contact_history",
  "get_recommendation",
  "build_agent_payload",
  "run_guardrail_check",
  "determine_contact_policy",
  "build_activation_triggers",
  "generate_channel_prompts",
  "create_mock_activation_jobs",
  "run_activation_compliance_check"
];

function parseToolArguments(raw: string): Record<string, unknown> {
  try {
    const parsed = JSON.parse(raw || "{}");
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
  } catch {
    return {};
  }
}

async function loadAgentBundle(customerId: string, transcript: string) {
  const [profile, analysis, contactHistory, recommendation] = await Promise.all([
    getAgentCustomerProfile(customerId),
    getAgentAnalysisResult(customerId),
    getAgentContactHistory(customerId),
    getAgentRecommendation(customerId)
  ]);

  if (!profile || !analysis || !recommendation) {
    throw new Error("Müşteri verisi bulunamadı");
  }

  const uiPayload = buildUiPayload(profile, analysis, contactHistory, recommendation);
  const activationPlan = buildActivationPlan(profile, analysis, recommendation);
  const steps = buildAutomationSteps({
    customerId,
    transcript,
    profile,
    analysis,
    contactHistory,
    recommendation,
    uiPayload
  });
  const finalRecommendation = buildFinalRecommendation(analysis, recommendation);

  return { profile, analysis, contactHistory, recommendation, uiPayload, steps, finalRecommendation, activationPlan };
}

async function executeAgentTool(name: string, args: Record<string, unknown>, fallbackCustomerId: string, transcript: string) {
  const customerId = String(args.customerId ?? fallbackCustomerId);
  if (name === "get_customer_profile") {
    return getAgentCustomerProfile(customerId);
  }
  if (name === "get_analysis_result") {
    return getAgentAnalysisResult(customerId);
  }
  if (name === "get_contact_history") {
    return getAgentContactHistory(customerId);
  }
  if (name === "get_recommendation") {
    return getAgentRecommendation(customerId);
  }
  if (name === "build_agent_payload") {
    const bundle = await loadAgentBundle(customerId, String(args.transcript ?? transcript));
    return bundle.uiPayload;
  }
  if (name === "run_guardrail_check") {
    const bundle = await loadAgentBundle(customerId, transcript);
    return {
      consent_status: bundle.profile.consent_status,
      resolution_status: bundle.analysis.resolution_status,
      sentiment_label: bundle.analysis.sentiment_label,
      what_not_to_do: bundle.recommendation.what_not_to_do,
      trust_guardrail: bundle.recommendation.trust_guardrail,
      approved_for_agent_screen: true,
      marketing_allowed: bundle.profile.consent_status && bundle.analysis.resolution_status === "resolved"
    };
  }
  if (name === "determine_contact_policy") {
    const bundle = await loadAgentBundle(customerId, transcript);
    return bundle.activationPlan.contact_policy;
  }
  if (name === "build_activation_triggers") {
    const bundle = await loadAgentBundle(customerId, transcript);
    return bundle.activationPlan.triggers;
  }
  if (name === "generate_channel_prompts") {
    const bundle = await loadAgentBundle(customerId, transcript);
    return bundle.activationPlan.prompts;
  }
  if (name === "create_mock_activation_jobs") {
    const bundle = await loadAgentBundle(customerId, transcript);
    return bundle.activationPlan.activation_jobs;
  }
  if (name === "run_activation_compliance_check") {
    const bundle = await loadAgentBundle(customerId, transcript);
    return bundle.activationPlan.compliance;
  }
  return { error: `Bilinmeyen tool: ${name}` };
}

async function completeRequiredToolCalls(input: {
  toolCalls: AgentToolCall[];
  customerId: string;
  transcript: string;
}) {
  const called = new Set(input.toolCalls.map((call) => call.tool));
  for (const toolName of REQUIRED_AGENT_TOOL_NAMES) {
    if (called.has(toolName)) continue;
    const args =
      toolName === "build_agent_payload"
        ? { customerId: input.customerId, transcript: input.transcript }
        : { customerId: input.customerId };
    const output = await executeAgentTool(toolName, args, input.customerId, input.transcript);
    input.toolCalls.push({ tool: toolName, arguments: args, output });
  }
}

async function runToolCallingAgent(input: {
  customerId: string;
  transcript: string;
  objective: string;
  baseResult: AgentRunResult;
}): Promise<AgentRunResult> {
  const client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
  const toolCalls: AgentToolCall[] = [];
  const model = process.env.OPENAI_MODEL ?? "gpt-5-mini";

  const inputItems: any[] = [
    {
      role: "user",
      content: [
        {
          type: "input_text",
          text: JSON.stringify(
            {
              objective: input.objective,
              customerId: input.customerId,
              transcript: input.transcript,
              required_workflow: REQUIRED_AGENT_TOOL_NAMES,
              output_language: "tr",
              output_format:
                "Denetlenebilir Türkçe operasyon özeti yaz. Hangi tool verilerinin kullanıldığını, temsilci ekranına hangi aksiyonun aktarılacağını, hangi reklam/metin/arama tetiklerinin oluşturulduğunu ve hangi guardrail nedeniyle çalıştırıldığını ya da engellendiğini belirt."
            },
            null,
            2
          )
        }
      ]
    }
  ];

  for (let turn = 0; turn < 4; turn += 1) {
    const response = await client.responses.create({
      model,
      instructions: `Sen Telco CX için çalışan bir tool-calling agentsın.
	Veri uydurma. Müşteri profilini, analiz sonucunu, temas geçmişini, öneri kaydını ve guardrail sonucunu sadece verilen tool'ları çağırarak al.
	Reklam, SMS/push, outbound arama ve agent assist tetiklerini yine tool'larla oluştur; gerçek gönderim yapma, mock activation job üret.
	Final yanıt yazmadan önce required_workflow içindeki bütün tool'ları çağır.
	Gizli düşünce zinciri yazma. Final yanıtta kısa, denetlenebilir ve temsilci ekranına uygun Türkçe özet ver.
İzin yoksa pazarlama önerme. Çözülmemiş negatif şikayette satış baskısı yapma. Guardrail tarafından blocked dönen işi çalıştırılmış gibi anlatma.`,
      input: inputItems,
      tools: AGENT_TOOLS as any,
      max_output_tokens: 1400,
      reasoning: { effort: "low" }
    });

    inputItems.push(...(response.output as any[]));

    const functionCalls = (response.output as any[]).filter((item) => item.type === "function_call");
    if (!functionCalls.length) {
      await completeRequiredToolCalls({
        toolCalls,
        customerId: input.customerId,
        transcript: input.transcript
      });
      return {
        ...input.baseResult,
        mode: "tool_calling",
        tool_calls: toolCalls,
        ai_synthesis: response.output_text?.trim() || "Tool-calling agent final metin üretmedi; deterministic veri kaynağı çıktısı kullanılmalıdır."
      };
    }

    for (const call of functionCalls) {
      const args = parseToolArguments(call.arguments);
      const output = await executeAgentTool(call.name, args, input.customerId, input.transcript);
      toolCalls.push({ tool: call.name, arguments: args, output });
      inputItems.push({
        type: "function_call_output",
        call_id: call.call_id,
        output: JSON.stringify(output)
      });
    }
  }

  await completeRequiredToolCalls({
    toolCalls,
    customerId: input.customerId,
    transcript: input.transcript
  });

  return {
    ...input.baseResult,
    mode: "tool_calling",
    tool_calls: toolCalls,
    warning: "Tool-calling agent maksimum tur sayısına ulaştı; deterministic veri kaynağı çıktısı döndürüldü."
  };
}

export async function runAgentOrchestration(input: {
  customerId: string;
  transcript?: string;
  useOpenAI?: boolean;
  objective?: string;
}): Promise<AgentRunResult> {
  const transcript = input.transcript ?? "";
  const bundle = await loadAgentBundle(input.customerId, transcript);
  const runId = `agent-run-${Date.now()}`;

  const baseResult: AgentRunResult = {
    run_id: runId,
    mode: "rules",
    customer: bundle.profile,
    analysis: bundle.analysis,
    contact_history: bundle.contactHistory,
    steps: bundle.steps,
    ui_payload: bundle.uiPayload,
    final_recommendation: bundle.finalRecommendation,
    activation_plan: bundle.activationPlan
  };

  if (!input.useOpenAI) {
    return baseResult;
  }

  if (!process.env.OPENAI_API_KEY) {
    return {
      ...baseResult,
      warning: "OPENAI_API_KEY tanımlı değil. OpenAI özeti olmadan deterministic veri kaynağı otomasyon sonucu döndürüldü."
    };
  }

  return runToolCallingAgent({
    customerId: input.customerId,
    transcript,
    objective: input.objective ?? "CSV/mock veri kaynağı kayıtlarını arayüze aktar ve temsilci için güvenli aksiyon üret.",
    baseResult
  });
}

export async function runAgentChatbot(input: {
  customerId: string;
  messages: AgentChatMessage[];
  useOpenAI?: boolean;
  objective?: string;
}): Promise<AgentChatResult> {
  const question = latestUserMessage(input.messages);
  const orchestration = await runAgentOrchestration({
    customerId: input.customerId,
    transcript: question,
    useOpenAI: false,
    objective: input.objective
  });
  let answer = buildDeterministicChatAnswer({
    question,
    profile: orchestration.customer,
    analysis: orchestration.analysis,
    contactHistory: orchestration.contact_history,
    recommendation: orchestration.ui_payload.recommendation,
    activationPlan: orchestration.activation_plan as ActivationPlan
  });
  let usedOpenAI = false;
  let warning = orchestration.warning;

  if (input.useOpenAI && process.env.OPENAI_API_KEY) {
    const aiAnswer = await buildOpenAIChatAnswer({
      messages: input.messages,
      profile: orchestration.customer,
      analysis: orchestration.analysis,
      contactHistory: orchestration.contact_history,
      recommendation: orchestration.ui_payload.recommendation,
      activationPlan: orchestration.activation_plan as ActivationPlan
    });
    if (aiAnswer) {
      answer = aiAnswer;
      usedOpenAI = true;
    }
  } else if (input.useOpenAI) {
    warning = "OPENAI_API_KEY tanımlı değil. Chatbot deterministic mock/CSV DB yanıtı döndürdü.";
  }

  return {
    ...orchestration,
    warning,
    chat: {
      answer,
      used_openai: usedOpenAI,
      messages: [...input.messages, { role: "assistant", content: answer }],
      grounded_context: {
        customer_id: orchestration.customer.customer_id,
        churn_risk_band: riskBand(orchestration.analysis.churn_risk_score),
        port_out_risk_band: riskBand(orchestration.analysis.port_out_risk_score),
        latest_contact: orchestration.contact_history[0] ?? null,
        contact_policy: orchestration.activation_plan?.contact_policy ?? buildActivationPlan(
          orchestration.customer,
          orchestration.analysis,
          orchestration.ui_payload.recommendation
        ).contact_policy
      }
    }
  };
}
