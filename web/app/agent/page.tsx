"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  Bot,
  BrainCircuit,
  Megaphone,
  Database,
  CheckCircle2,
  ClipboardList,
  Headphones,
  MessageSquareText,
  Route,
  Send,
  ShieldCheck,
  UserRoundSearch
} from "lucide-react";

type Row = Record<string, unknown>;

type ChatMessage = {
  role: "user" | "assistant";
  content: string;
};

type AgentStep = {
  id: string;
  agent: string;
  status: "completed" | "skipped";
  summary: string;
  evidence: Record<string, unknown>;
};

type AgentResult = {
  run_id?: string;
  mode?: "rules" | "openai" | "tool_calling";
  customer?: Row;
  analysis?: Row;
  contact_history?: Row[];
  steps?: AgentStep[];
  ui_payload?: {
    customer_profile: Row;
    analysis_result: Row;
    contact_history: Row[];
    recommendation: Row;
    agent_panel: Record<string, string>;
  };
  final_recommendation?: Record<string, string>;
  activation_plan?: {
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
  tool_calls?: {
    tool: string;
    arguments: Record<string, unknown>;
    output: unknown;
  }[];
  ai_synthesis?: string;
  chat?: {
    answer: string;
    used_openai: boolean;
    messages: ChatMessage[];
    grounded_context: {
      customer_id: string;
      churn_risk_band: string;
      port_out_risk_band: string;
      latest_contact: Row | null;
      contact_policy: {
        marketing_allowed: boolean;
        service_only: boolean;
        sales_suppressed: boolean;
        reasons: string[];
        allowed_channels: string[];
        blocked_channels: string[];
      };
    };
  };
  warning?: string;
  error?: string;
};

type AgentCustomersPayload = {
  customers: Row[];
};

function label(value: unknown) {
  const text = String(value ?? "");
  const map: Record<string, string> = {
    negative: "Negatif",
    neutral: "Nötr",
    positive: "Pozitif",
    high: "Yüksek",
    medium: "Orta",
    low: "Düşük",
    unresolved: "Çözülmedi",
    resolved: "Çözüldü",
    in_progress: "Devam ediyor",
    true: "Var",
    false: "Yok",
    rules: "Kural tabanlı",
    openai: "OpenAI destekli",
    tool_calling: "Tool calling agent",
    completed: "Tamamlandı",
    skipped: "Atlandı",
    ready: "Hazır",
    blocked: "Engellendi",
    review_required: "Onay gerekli",
    created: "Oluşturuldu",
    csv: "CSV",
    mock: "Mock"
  };
  return map[text] ?? text;
}

const agentIcons: Record<string, React.ReactNode> = {
  "profile-db": <UserRoundSearch />,
  "analysis-db": <BrainCircuit />,
  "history-db": <Headphones />,
  "recommendation-db": <Route />,
  "payload-builder": <Database />,
  guardrail: <ShieldCheck />
};

export default function AgentPage() {
  const [rows, setRows] = useState<Row[]>([]);
  const [customerId, setCustomerId] = useState("");
  const [transcript, setTranscript] = useState(
    "Müşteri çağrı merkezini aradı: daha önceki temaslarının ve analiz sonuçlarının temsilci ekranında hazır görünmesini bekliyor."
  );
  const [objective, setObjective] = useState("Müşteri bazında profil, analiz, temas geçmişi ve NBA kararını çek; izin ve şikayet guardrail'larına göre birebir reklam, SMS/push, arama ve agent assist tetiklerini, promptlarını ve mock activation job'larını oluştur.");
  const [useOpenAI, setUseOpenAI] = useState(true);
  const [result, setResult] = useState<AgentResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([
    {
      role: "assistant",
      content: "Merhaba, ben Eren. Müşteriyi seçtiğinizde önceki temasları kontrol edip müşteri temsilcisi olarak yanıt vereceğim."
    }
  ]);
  const [chatInput, setChatInput] = useState("Merhaba, yaşadığım sorunla ilgili tekrar arıyorum.");
  const [chatLoading, setChatLoading] = useState(false);

  useEffect(() => {
    fetch("/api/agent")
      .then((response) => response.json())
      .then((data: AgentCustomersPayload) => {
        const candidates = data.customers;
        setRows(candidates);
        setCustomerId(String(candidates[0]?.customer_id ?? ""));
      });
  }, []);

  const selected = useMemo(() => rows.find((row) => row.customer_id === customerId) ?? rows[0], [rows, customerId]);

  useEffect(() => {
    if (!customerId) return;
    setChatMessages([
      {
        role: "assistant",
        content: `Merhaba, ben Eren. ${customerId} için önceki iletişimleri kontrol ettim; müşteri temsilcisi olarak yardımcı olmaya hazırım.`
      }
    ]);
    setResult(null);
  }, [customerId]);

  async function runAgent() {
    setLoading(true);
    setResult(null);
    const response = await fetch("/api/agent", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ customerId, transcript, objective, useOpenAI })
    });
    const payload = (await response.json()) as AgentResult;
    setResult(payload);
    setLoading(false);
  }

  async function sendChat(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const content = chatInput.trim();
    if (!content || !customerId) return;

    const nextMessages: ChatMessage[] = [...chatMessages, { role: "user", content }];
    setChatMessages(nextMessages);
    setChatInput("");
    setChatLoading(true);

    const response = await fetch("/api/agent", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ customerId, messages: nextMessages, objective, useOpenAI })
    });
    const payload = (await response.json()) as AgentResult;
    if (payload.chat?.messages) {
      setChatMessages(payload.chat.messages);
    } else {
      setChatMessages([
        ...nextMessages,
        { role: "assistant", content: payload.error ?? "Chatbot yanıtı üretilemedi." }
      ]);
    }
    setResult(payload);
    setChatLoading(false);
  }

  return (
    <main className="pageShell">
      <section className="flowHero">
        <div>
          <Link href="/" className="backLink">Ana ekrana dön</Link>
          <h1>Ajanlı veri çekme ve birebir aktivasyon orkestrasyonu</h1>
          <p>
            Bu ekran CSV NBA datasetinden müşteri profilini, analiz sonuçlarını,
            temas sinyallerini ve NBA kaydını çeker; reklam, metin ve arama tetiklerini guardrail kontrolüyle oluşturur.
          </p>
        </div>
        <div className="flowGuardrail">
          <Database />
          <strong>Ajanlı aktivasyon orkestrasyonu</strong>
          <span>Her veri sorgusu, prompt, tetik, mock tool call ve guardrail kararı denetlenebilir şekilde görünür.</span>
        </div>
      </section>

      <section className="flowGrid">
        <section className="panel">
          <div className="panelHeader">
            <div>
              <h2>Ajan çalıştırma girdisi</h2>
              <p>CSV veya demo müşteri kaydını seç; ajanlar veriyi çeksin, tetik ve promptları oluştursun.</p>
            </div>
            <Database />
          </div>
          <label className="stacked">
            Müşteri
            <select value={customerId} onChange={(event) => setCustomerId(event.target.value)}>
              {rows.map((row) => (
                <option key={String(row.customer_id)} value={String(row.customer_id)}>
                  {String(row.customer_id)} - {label(row.data_source)} - {String(row.next_best_action)}
                </option>
              ))}
            </select>
          </label>
          <label className="stacked">
            Ajan hedefi
            <textarea value={objective} onChange={(event) => setObjective(event.target.value)} rows={3} />
          </label>
          <label className="stacked">
            Çağrı / operasyon notu
            <textarea value={transcript} onChange={(event) => setTranscript(event.target.value)} rows={5} />
          </label>
          <label className="switchLine">
            <input
              type="checkbox"
              checked={useOpenAI}
              onChange={(event) => setUseOpenAI(event.target.checked)}
            />
            OpenAI ile Türkçe operasyon özeti üret
          </label>
          <button className="primaryButton" onClick={runAgent} disabled={loading || !customerId}>
            {loading ? "Aktivasyon ajanları çalışıyor..." : "Aktivasyon ajanını çalıştır"}
          </button>
        </section>

        <section className="panel">
          <div className="panelHeader">
            <div>
              <h2>Seçili müşteri</h2>
              <p>CSV NBA datasetinden veya demo kaynaktan gelen özet kayıt.</p>
            </div>
            <UserRoundSearch />
          </div>
          {selected ? (
            <div className="signalGrid">
              <div><span>Ayrılma riski</span><strong>{Math.round(Number(selected.churn_risk_score ?? 0) * 100)}%</strong></div>
              <div><span>Operatör değiştirme</span><strong>{Math.round(Number(selected.port_out_risk_score ?? 0) * 100)}%</strong></div>
              <div><span>Duygu</span><strong>{label(selected.sentiment_label)}</strong></div>
              <div><span>Segment</span><strong>{String(selected.segment)}</strong></div>
              <div><span>Pazarlama izni</span><strong>{label(selected.consent_status)}</strong></div>
              <div><span>Mevcut öneri</span><strong>{String(selected.next_best_action)}</strong></div>
            </div>
          ) : null}
        </section>
      </section>

      <section className="widePanel chatPanel">
        <div className="panelHeader">
          <div>
            <h2>Müşteri temsilcisi Eren</h2>
            <p>API çağrısı müşteri profilini, önceki iletişimleri ve mock/CSV DB kayıtlarını değerlendirir; yanıtı yalnızca temsilci ağzıyla üretir.</p>
          </div>
          <MessageSquareText />
        </div>
        <div className="chatLayout">
          <div className="chatThread">
            {chatMessages.map((message, index) => (
              <article className={`chatBubble ${message.role}`} key={`${message.role}-${index}`}>
                <span>{message.role === "user" ? "Müşteri" : "Eren"}</span>
                <p>{message.content}</p>
              </article>
            ))}
            {chatLoading ? (
              <article className="chatBubble assistant">
                <span>Eren</span>
                <p>Önceki iletişimlerinizi kontrol ediyorum...</p>
              </article>
            ) : null}
          </div>
          <aside className="chatContext">
            <span>Temsilci bağlamı</span>
            <strong>{result?.chat?.grounded_context.customer_id ?? customerId}</strong>
            <p>Churn: {result?.chat?.grounded_context.churn_risk_band ?? "Henüz çalışmadı"}</p>
            <p>Port-out: {result?.chat?.grounded_context.port_out_risk_band ?? "Henüz çalışmadı"}</p>
            <p>Politika: {result?.chat?.grounded_context.contact_policy.marketing_allowed ? "Pazarlama uygun" : "Servis öncelikli"}</p>
          </aside>
        </div>
        <form className="chatComposer" onSubmit={sendChat}>
          <input
            value={chatInput}
            onChange={(event) => setChatInput(event.target.value)}
            placeholder="Müşteri mesajını yazın"
          />
          <button type="submit" disabled={chatLoading || !customerId || !chatInput.trim()} aria-label="Mesaj gönder">
            <Send />
          </button>
        </form>
      </section>

      {result ? (
        <>
          {result.error ? <p className="warning">{result.error}</p> : null}
          {result.warning ? <p className="warning">{result.warning}</p> : null}

          <section className="agentRun">
            {result.steps?.map((step, index) => (
              <article className="agentStep" key={step.id}>
                <div className="agentStepIcon">{agentIcons[step.id] ?? <CheckCircle2 />}</div>
                <div>
                  <span>Adım {index + 1} - {label(step.status)}</span>
                  <strong>{step.agent}</strong>
                  <p>{step.summary}</p>
                  <pre>{JSON.stringify(step.evidence, null, 2)}</pre>
                </div>
              </article>
            ))}
          </section>

          {result.tool_calls?.length ? (
            <section className="widePanel">
              <div className="panelHeader">
                <div>
                  <h2>Gerçek tool-calling izi</h2>
                  <p>OpenAI modelinin çağırdığı araçlar, argümanlar ve uygulama tarafında dönen sonuçlar.</p>
                </div>
                <ClipboardList />
              </div>
              <div className="agentRun compactTools">
                {result.tool_calls.map((call, index) => (
                  <article className="agentStep" key={`${call.tool}-${index}`}>
                    <div className="agentStepIcon"><Route /></div>
                    <div>
                      <span>Tool çağrısı {index + 1}</span>
                      <strong>{call.tool}</strong>
                      <p>Argümanlar: {JSON.stringify(call.arguments)}</p>
                      <pre>{JSON.stringify(call.output, null, 2)}</pre>
                    </div>
                  </article>
                ))}
              </div>
            </section>
          ) : null}

          {result.activation_plan ? (
            <section className="widePanel">
              <div className="panelHeader">
                <div>
                  <h2>Birebir aktivasyon planı</h2>
                  <p>Reklam, metin ve arama tetikleri; promptları ve mock activation job sonuçları.</p>
                </div>
                <Megaphone />
              </div>
              <div className="activationGrid">
                <article>
                  <span>İletişim politikası</span>
                  <strong>{result.activation_plan.contact_policy.marketing_allowed ? "Pazarlama izinli" : "Servis-only"}</strong>
                  <p>{result.activation_plan.contact_policy.reasons.join(" ")}</p>
                </article>
                <article>
                  <span>Compliance</span>
                  <strong>{result.activation_plan.compliance.approved ? "Onaylandı" : "Kısıtlı"}</strong>
                  <p>{result.activation_plan.compliance.reviewer_note}</p>
                </article>
              </div>
              <div className="activationColumns">
                <section>
                  <h3>Tetikler</h3>
                  {result.activation_plan.triggers.map((trigger) => (
                    <article key={trigger.trigger_id}>
                      <span>{label(trigger.status)} / {trigger.channel}</span>
                      <strong>{trigger.event}</strong>
                      <p>{trigger.purpose}</p>
                      <small>{trigger.reason}</small>
                    </article>
                  ))}
                </section>
                <section>
                  <h3>Promptlar</h3>
                  {result.activation_plan.prompts.map((prompt) => (
                    <article key={prompt.prompt_id}>
                      <span>{label(prompt.status)} / {prompt.channel}</span>
                      <strong>{prompt.purpose}</strong>
                      <p>{prompt.draft_text_tr}</p>
                      <small>{prompt.guardrail}</small>
                    </article>
                  ))}
                </section>
                <section>
                  <h3>Mock tool jobs</h3>
                  {result.activation_plan.activation_jobs.map((job) => (
                    <article key={job.job_id}>
                      <span>{label(job.status)}</span>
                      <strong>{job.tool_name}</strong>
                      <p>{String(job.payload.purpose ?? "")}</p>
                      <small>{job.job_id}</small>
                    </article>
                  ))}
                </section>
              </div>
            </section>
          ) : null}

          <section className="flowOutput">
            <section className="panel">
              <div className="panelHeader">
                <h2>Arayüz veri paketi</h2>
                <Database />
              </div>
              <div className="contextList">
                <p><span>Müşteri profili</span>{String(result.customer?.full_name ?? "")} / {String(result.customer?.segment ?? "")}</p>
                <p><span>Ürünler</span>{Array.isArray(result.customer?.products) ? result.customer?.products.join(", ") : String(result.customer?.products ?? "")}</p>
                <p><span>Analiz sonucu</span>{String(result.analysis?.complaint_category ?? "")} / {label(result.analysis?.sentiment_label)}</p>
                <p><span>Temas kayıtları</span>{result.contact_history?.length ?? 0} kayıt arayüze aktarıldı</p>
                <p><span>Birincil aksiyon</span>{String(result.ui_payload?.agent_panel.primary_action ?? "")}</p>
              </div>
            </section>

            <section className="panel">
              <div className="panelHeader">
                <h2>Temsilci paneli çıktısı</h2>
                <CheckCircle2 />
              </div>
              <div className="contextList">
                <p><span>Aksiyon</span>{String(result.final_recommendation?.next_best_action ?? "")}</p>
                <p><span>Öncelik</span>{String(result.final_recommendation?.action_priority ?? "")}</p>
                <p><span>Kanal</span>{String(result.final_recommendation?.recommended_channel ?? "")}</p>
                <p><span>Temsilci açılışı</span>{String(result.final_recommendation?.agent_opening ?? "")}</p>
                <p><span>Yapılmaması gereken</span>{String(result.final_recommendation?.what_not_to_do ?? "")}</p>
                <p><span>Güvenlik kuralı</span>{String(result.final_recommendation?.trust_guardrail ?? "")}</p>
              </div>
            </section>

            <section className="panel">
              <div className="panelHeader">
                <h2>OpenAI Türkçe operasyon özeti</h2>
                <Bot />
              </div>
              <div className="aiResult">
                {result.ai_synthesis || "OpenAI özeti kapalı veya API anahtarı yok. Deterministic veri kaynağı otomasyon çıktısı doğrudan kullanılabilir."}
              </div>
            </section>
          </section>
        </>
      ) : null}
    </main>
  );
}
