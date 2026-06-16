"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  ArrowRight,
  Bot,
  CheckCircle2,
  Headphones,
  MessageSquareText,
  Network,
  ShieldCheck,
  UserRoundSearch
} from "lucide-react";

type Row = Record<string, string | number | boolean | null>;

type DashboardPayload = {
  nba: Row[];
};

type FormattedRecommendation = {
  durum_ozeti?: string;
  temsilci_acilisi?: string;
  ilk_yapilacaklar?: string[];
  risk_yorumu?: string;
  onerilen_aksiyon?: string;
  onerilen_kanal?: string;
  musteriye_soylenecek_yanit?: string;
  yapilmamasi_gerekenler?: string[];
  guvenlik_kurali?: string;
  "basari_metriği"?: string;
};

type FlowPayload = {
  mode?: string;
  warning?: string;
  customer?: Row;
  journey?: {
    call_summary: unknown;
    ivr_intent: unknown;
    customer_360: Record<string, unknown>;
    decision_path: string[];
    next_best_action: unknown;
    recommended_channel: unknown;
    trust_guardrail: unknown;
    agent_response: string;
    success_metric: unknown;
  };
  ai_recommendation?: FormattedRecommendation | string;
  error?: string;
};

function displayValue(value: unknown) {
  const text = String(value ?? "");
  const map: Record<string, string> = {
    negative: "Negatif",
    neutral: "Nötr",
    positive: "Pozitif",
    high: "Yüksek",
    medium: "Orta",
    low: "Düşük",
    critical: "Kritik",
    true: "Var",
    false: "Yok",
    "Human Agent Escalation": "Temsilci eskalasyonu",
    "Service Communication Only": "Yalnızca servis iletişimi",
    "Technical Support": "Teknik destek",
    "Bill Explanation": "Fatura açıklaması",
    "Digital Self-Service Guidance": "Dijital self-servis yönlendirmesi",
    "Package Simplification": "Paket sadeleştirme",
    "No Sales / Wait": "Satış yok / bekle",
    "Cross-Sell": "Çapraz satış",
    "Loyalty Recognition": "Sadakat tanıma",
    "Retention Support": "Elde tutma desteği",
    "Service channel only": "Yalnızca servis kanalı",
    "Service Channel Only": "Yalnızca servis kanalı",
    "Senior call center agent": "Kıdemli çağrı merkezi temsilcisi",
    "Call Center": "Çağrı Merkezi",
    "App / digital channel problem": "Uygulama / dijital kanal problemi",
    "Package confusion": "Paket karmaşası",
    "Internet speed problem": "İnternet hız problemi",
    "Network issue": "Şebeke problemi",
    "Billing complaint": "Fatura şikayeti"
  };
  return map[text] ?? text;
}

function recommendationObject(value: FlowPayload["ai_recommendation"]): FormattedRecommendation | null {
  if (!value) return null;
  if (typeof value === "string") {
    return { musteriye_soylenecek_yanit: value };
  }
  return value;
}

const steps = [
  { title: "1. Müşteri arar", icon: <Headphones />, text: "Çağrı merkezi teması ve şikayet metni yakalanır." },
  { title: "2. IVR niyeti", icon: <Network />, text: "IVR menü yolu ve tahmin edilen niyet çağrı bağlamına eklenir." },
  { title: "3. Müşteri 360", icon: <UserRoundSearch />, text: "Risk, ürün, izin, yorgunluk ve geçmiş teklif sinyalleri okunur." },
  { title: "4. Aksiyon motoru", icon: <CheckCircle2 />, text: "Satış, servis, eskalasyon veya bekleme kararı verilir." },
  { title: "5. Yapay zeka önerisi", icon: <Bot />, text: "Temsilci yanıtı ve müşteri mesajı güven bariyeriyle üretilir." }
];

export default function FlowPage() {
  const [rows, setRows] = useState<Row[]>([]);
  const [customerId, setCustomerId] = useState("");
  const [transcript, setTranscript] = useState(
    "Müşteri çağrı merkezini aradı: Paket değişikliği sırasında uygulamada hata aldığını, daha önce de denediğini ve net çözüm beklediğini söylüyor."
  );
  const [useOpenAI, setUseOpenAI] = useState(true);
  const [payload, setPayload] = useState<FlowPayload | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    fetch("/api/dashboard")
      .then((response) => response.json())
      .then((data: DashboardPayload) => {
        const candidates = data.nba.slice(0, 200);
        setRows(candidates);
        setCustomerId(String(candidates[0]?.customer_id ?? ""));
      });
  }, []);

  const selected = useMemo(
    () => rows.find((row) => row.customer_id === customerId) ?? rows[0],
    [customerId, rows]
  );

  async function runFlow() {
    setLoading(true);
    setPayload(null);
    const response = await fetch("/api/flow", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ customerId, transcript, useOpenAI })
    });
    const data = (await response.json()) as FlowPayload;
    setPayload(data);
    setLoading(false);
  }

  return (
    <main className="pageShell">
      <section className="flowHero">
        <div>
          <Link href="/" className="backLink">Ana ekrana dön</Link>
          <h1>Çağrı merkezinden yapay zeka önerisine end-to-end akış</h1>
          <p>
            Bu ekran, müşterinin çağrı merkezini aramasıyla başlayan süreci IVR, müşteri
            360, sonraki en iyi aksiyon ve ChatGPT destekli temsilci önerisine kadar uçtan uca
            simüle eder.
          </p>
        </div>
        <div className="flowGuardrail">
          <ShieldCheck />
          <strong>Önce güven, sonra teklif</strong>
          <span>Çözülmemiş şikayette satış önerisi bastırılır.</span>
        </div>
      </section>

      <section className="journeyStrip">
        {steps.map((step, index) => (
          <article key={step.title}>
            <div>{step.icon}</div>
            <strong>{step.title}</strong>
            <p>{step.text}</p>
            {index < steps.length - 1 ? <ArrowRight className="stepArrow" /> : null}
          </article>
        ))}
      </section>

      <section className="flowGrid">
        <section className="panel">
          <div className="panelHeader">
            <div>
              <h2>Çağrı simülasyonu</h2>
              <p>Müşteri ve çağrı metnini seç; kural motoru ve OpenAI önerisini çalıştır.</p>
            </div>
            <MessageSquareText />
          </div>
          <label className="stacked">
            Müşteri
            <select value={customerId} onChange={(event) => setCustomerId(event.target.value)}>
              {rows.map((row) => (
                <option key={String(row.customer_id)} value={String(row.customer_id)}>
              {String(row.customer_id)} - {displayValue(row.complaint_category)} - {displayValue(row.next_best_action)}
                </option>
              ))}
            </select>
          </label>
          <label className="stacked">
            Çağrı metni
            <textarea value={transcript} onChange={(event) => setTranscript(event.target.value)} rows={7} />
          </label>
          <label className="switchLine">
            <input
              type="checkbox"
              checked={useOpenAI}
              onChange={(event) => setUseOpenAI(event.target.checked)}
            />
            ChatGPT API önerisi üret
          </label>
          <button className="primaryButton" onClick={runFlow} disabled={loading || !customerId}>
            {loading ? "Akış çalışıyor..." : "Uçtan uca akışı çalıştır"}
          </button>
        </section>

        <section className="panel">
          <div className="panelHeader">
            <div>
              <h2>Seçili müşteri sinyalleri</h2>
              <p>Sonraki aksiyon kararında kullanılan kritik bağlam.</p>
            </div>
            <UserRoundSearch />
          </div>
          {selected ? (
            <div className="signalGrid">
              <div><span>Ayrılma riski</span><strong>{Math.round(Number(selected.churn_risk_score ?? 0) * 100)}%</strong></div>
              <div><span>Operatör değiştirme</span><strong>{Math.round(Number(selected.port_out_risk_score ?? 0) * 100)}%</strong></div>
              <div><span>Duygu</span><strong>{displayValue(selected.sentiment_label)}</strong></div>
              <div><span>Aciliyet</span><strong>{displayValue(selected.urgency_level)}</strong></div>
              <div><span>Pazarlama izni</span><strong>{displayValue(selected.consent_status)}</strong></div>
              <div><span>Aksiyon</span><strong>{displayValue(selected.next_best_action)}</strong></div>
            </div>
          ) : null}
        </section>
      </section>

      {payload ? (
        <section className="flowOutput">
          {payload.error ? <p className="warning">{payload.error}</p> : null}
          {payload.warning ? <p className="warning">{payload.warning}</p> : null}

          <section className="panel recommendationPanel">
            <div className="panelHeader">
              <div>
                <h2>Temsilciye önerilen çıktı</h2>
                <p>Çağrı metni ve müşteri sinyallerine göre ChatGPT tarafından formatlandı.</p>
              </div>
              <Bot />
            </div>
            {recommendationObject(payload.ai_recommendation) ? (
              <div className="recommendationGrid">
                <article className="recommendationHero">
                  <span>Durum özeti</span>
                  <strong>{recommendationObject(payload.ai_recommendation)?.durum_ozeti}</strong>
                  <p>{recommendationObject(payload.ai_recommendation)?.temsilci_acilisi}</p>
                </article>
                <article>
                  <span>Önerilen aksiyon</span>
                  <strong>{recommendationObject(payload.ai_recommendation)?.onerilen_aksiyon}</strong>
                  <p>{recommendationObject(payload.ai_recommendation)?.onerilen_kanal}</p>
                </article>
                <article>
                  <span>Risk yorumu</span>
                  <p>{recommendationObject(payload.ai_recommendation)?.risk_yorumu}</p>
                </article>
                <article>
                  <span>Müşteriye söylenecek yanıt</span>
                  <p>{recommendationObject(payload.ai_recommendation)?.musteriye_soylenecek_yanit}</p>
                </article>
                <article>
                  <span>İlk yapılacaklar</span>
                  <ul>
                    {recommendationObject(payload.ai_recommendation)?.ilk_yapilacaklar?.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                </article>
                <article>
                  <span>Yapılmaması gerekenler</span>
                  <ul>
                    {recommendationObject(payload.ai_recommendation)?.yapilmamasi_gerekenler?.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                </article>
                <article>
                  <span>Güvenlik kuralı</span>
                  <p>{recommendationObject(payload.ai_recommendation)?.guvenlik_kurali}</p>
                </article>
                <article>
                  <span>Başarı metriği</span>
                  <p>{recommendationObject(payload.ai_recommendation)?.["basari_metriği"]}</p>
                </article>
              </div>
            ) : (
              <div className="aiResult">
                OpenAI çıktısı yok. API anahtarı tanımlı değilse veya checkbox kapalıysa formatlı kural tabanlı öneri kullanılır.
              </div>
            )}
          </section>

          <section className="panel">
            <div className="panelHeader">
              <h2>Teknik karar izi</h2>
              <CheckCircle2 />
            </div>
            <ol className="decisionPath">
              {payload.journey?.decision_path.map((item) => <li key={item}>{item}</li>)}
            </ol>
            <div className="contextList">
              <p><span>Sonraki en iyi aksiyon</span>{displayValue(payload.journey?.next_best_action)}</p>
              <p><span>Kanal</span>{displayValue(payload.journey?.recommended_channel)}</p>
              <p><span>Temsilci yanıtı</span>{payload.journey?.agent_response}</p>
              <p><span>Güvenlik kuralı</span>{String(payload.journey?.trust_guardrail)}</p>
              <p><span>Başarı metriği</span>{String(payload.journey?.success_metric)}</p>
            </div>
          </section>
        </section>
      ) : null}
    </main>
  );
}
