"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Activity,
  AlertTriangle,
  BarChart3,
  Bot,
  CheckCircle2,
  FileText,
  Filter,
  Grid3X3,
  Headphones,
  MessageSquareText,
  ShieldCheck,
  Sparkles,
  Users
} from "lucide-react";

type Row = Record<string, string | number | boolean | null>;
type Distribution = { label: string; value: number };
type DashboardData = {
  nba: Row[];
  segments: Row[];
  categorySummary: Row[];
  sentimentSummary: Row[];
  caseCards: Row[];
  examples: Row[];
  prompts: { name: string; content: string }[];
  metrics: {
    totalCustomers: number;
    averageChurnRisk: number;
    averagePortOutRisk: number;
    unresolvedRate: number;
    noConsentCount: number;
  };
  distributions: {
    complaintCategory: Distribution[];
    sentiment: Distribution[];
    urgency: Distribution[];
    action: Distribution[];
    priority: Distribution[];
  };
};

type AiResult = {
  text?: string;
  error?: string;
  fallback?: {
    action: unknown;
    rationale: unknown;
    customer_message: string;
    guardrail: unknown;
  };
};

const formatPercent = (value: number) => `${Math.round(value * 100)}%`;

const numericAnalysisColumns = [
  "churn_risk_score",
  "port_out_risk_score",
  "complaint_risk_score",
  "campaign_fatigue_score",
  "customer_value_score",
  "offer_acceptance_probability",
  "nba_score",
  "trust_damage_score"
];

const histogramColumns = [
  "churn_risk_score",
  "complaint_risk_score",
  "campaign_fatigue_score",
  "nba_score",
  "trust_damage_score"
];

function displayValue(value: unknown) {
  const text = String(value ?? "");
  const map: Record<string, string> = {
    All: "Tümü",
    Unknown: "Bilinmiyor",
    negative: "Negatif",
    neutral: "Nötr",
    positive: "Pozitif",
    high: "Yüksek",
    medium: "Orta",
    low: "Düşük",
    critical: "Kritik",
    Critical: "Kritik",
    High: "Yüksek",
    Medium: "Orta",
    Low: "Düşük",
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
    "App / digital channel problem": "Uygulama / dijital kanal problemi",
    "Package confusion": "Paket karmaşası",
    "Device installment issue": "Cihaz taksit problemi",
    "Internet speed problem": "İnternet hız problemi",
    "Network issue": "Şebeke problemi",
    "Payment / invoice issue": "Ödeme / fatura problemi",
    "Customer service dissatisfaction": "Müşteri hizmetleri memnuniyetsizliği",
    "Contract / commitment issue": "Sözleşme / taahhüt problemi",
    "Roaming charge issue": "Yurt dışı kullanım ücreti problemi",
    "Cancellation request": "İptal talebi",
    "TV / broadband service issue": "TV / geniş bant servis problemi",
    "Billing complaint": "Fatura şikayeti",
    "Senior call center agent": "Kıdemli çağrı merkezi temsilcisi",
    "Call Center": "Çağrı Merkezi",
    "Service Channel Only": "Yalnızca servis kanalı"
  };
  return map[text] ?? text;
}

function displayMetricName(value: string) {
  const map: Record<string, string> = {
    churn_risk_score: "Ayrılma riski",
    port_out_risk_score: "Port-out riski",
    complaint_risk_score: "Şikayet riski",
    campaign_fatigue_score: "Kampanya yorgunluğu",
    customer_value_score: "Müşteri değeri",
    offer_acceptance_probability: "Teklif kabul olasılığı",
    nba_score: "NBA skoru",
    trust_damage_score: "Güven hasarı"
  };
  return map[value] ?? value.replaceAll("_", " ");
}

function uniqueValues(rows: Row[], key: string) {
  return [...new Set(rows.map((row) => String(row[key] ?? "Unknown")))].sort();
}

function parseJsonValue<T>(value: unknown, fallback: T): T {
  if (typeof value !== "string" || !value.trim()) return fallback;
  try {
    return JSON.parse(value) as T;
  } catch {
    return fallback;
  }
}

function formatScore(value: unknown) {
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) return "-";
  return numeric.toFixed(2);
}

function numericCell(row: Row, key: string) {
  const value = Number(row[key]);
  return Number.isFinite(value) ? value : null;
}

function pearson(rows: Row[], xKey: string, yKey: string) {
  const pairs = rows
    .map((row) => [numericCell(row, xKey), numericCell(row, yKey)] as const)
    .filter((pair): pair is [number, number] => pair[0] !== null && pair[1] !== null);
  if (pairs.length < 2) return 0;
  const xMean = pairs.reduce((sum, [x]) => sum + x, 0) / pairs.length;
  const yMean = pairs.reduce((sum, [, y]) => sum + y, 0) / pairs.length;
  let numerator = 0;
  let xVariance = 0;
  let yVariance = 0;
  for (const [x, y] of pairs) {
    const dx = x - xMean;
    const dy = y - yMean;
    numerator += dx * dy;
    xVariance += dx * dx;
    yVariance += dy * dy;
  }
  const denominator = Math.sqrt(xVariance * yVariance);
  return denominator ? numerator / denominator : 0;
}

function buildCorrelation(rows: Row[], columns: string[]) {
  return columns.map((rowKey) => ({
    rowKey,
    values: columns.map((columnKey) => ({
      columnKey,
      value: pearson(rows, rowKey, columnKey)
    }))
  }));
}

function buildHistograms(rows: Row[], columns: string[]) {
  return columns.map((column) => {
    const bins = [0, 0, 0, 0, 0];
    for (const row of rows) {
      const value = numericCell(row, column);
      if (value === null) continue;
      const index = Math.max(0, Math.min(4, Math.floor(value * 5)));
      bins[index] += 1;
    }
    return { column, bins };
  });
}

function buildSegmentActionMatrix(rows: Row[]) {
  const segments = uniqueValues(rows, "segment").slice(0, 5);
  const actionCounts = new Map<string, number>();
  for (const row of rows) {
    const key = String(row.next_best_action ?? "Unknown");
    actionCounts.set(key, (actionCounts.get(key) ?? 0) + 1);
  }
  const actions = [...actionCounts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6).map(([key]) => key);
  const matrix = segments.map((segment) => ({
    segment,
    values: actions.map((action) => ({
      action,
      value: rows.filter((row) => row.segment === segment && row.next_best_action === action).length
    }))
  }));
  const max = Math.max(...matrix.flatMap((row) => row.values.map((item) => item.value)), 1);
  return { segments, actions, matrix, max };
}

function heatColor(value: number) {
  const alpha = Math.min(0.92, Math.max(0.08, Math.abs(value)));
  if (value >= 0) return `rgba(18, 100, 216, ${alpha})`;
  return `rgba(180, 35, 24, ${alpha})`;
}

function MetricCard({
  label,
  value,
  helper,
  icon
}: {
  label: string;
  value: string;
  helper: string;
  icon: React.ReactNode;
}) {
  return (
    <section className="metric">
      <div className="metricIcon">{icon}</div>
      <div>
        <p>{label}</p>
        <strong>{value}</strong>
        <span>{helper}</span>
      </div>
    </section>
  );
}

function BarList({ title, data }: { title: string; data: Distribution[] }) {
  const max = Math.max(...data.map((item) => item.value), 1);
  return (
    <section className="panel">
      <div className="panelHeader">
        <h2>{title}</h2>
      </div>
      <div className="barList">
        {data.slice(0, 9).map((item) => (
          <div className="barRow" key={item.label}>
            <span>{displayValue(item.label)}</span>
            <div className="barTrack">
              <div className="barFill" style={{ width: `${(item.value / max) * 100}%` }} />
            </div>
            <strong>{item.value}</strong>
          </div>
        ))}
      </div>
    </section>
  );
}

function CorrelationHeatmap({ rows }: { rows: Row[] }) {
  const correlation = buildCorrelation(rows, numericAnalysisColumns);
  return (
    <section className="widePanel">
      <div className="panelHeader">
        <div>
          <h2>Korelasyon heatmap</h2>
          <p>Risk, değer, teklif olasılığı ve NBA skorlarının Pearson ilişkisi.</p>
        </div>
        <Grid3X3 />
      </div>
      <div className="heatmapWrap">
        <div className="heatmapGrid" style={{ gridTemplateColumns: `180px repeat(${numericAnalysisColumns.length}, minmax(72px, 1fr))` }}>
          <span className="heatmapCorner">Metrik</span>
          {numericAnalysisColumns.map((column) => (
            <span className="heatmapAxis" key={column}>{displayMetricName(column)}</span>
          ))}
          {correlation.map((row) => (
            <div className="heatmapRow" key={row.rowKey} style={{ display: "contents" }}>
              <span className="heatmapLabel">{displayMetricName(row.rowKey)}</span>
              {row.values.map((cell) => (
                <span
                  className="heatCell"
                  key={`${row.rowKey}-${cell.columnKey}`}
                  style={{
                    background: heatColor(cell.value),
                    color: Math.abs(cell.value) > 0.55 ? "white" : "var(--ink)"
                  }}
                  title={`${displayMetricName(row.rowKey)} / ${displayMetricName(cell.columnKey)}: ${cell.value.toFixed(3)}`}
                >
                  {cell.value.toFixed(2)}
                </span>
              ))}
            </div>
          ))}
        </div>
      </div>
      <div className="heatmapLegend">
        <span>Negatif ilişki</span>
        <div />
        <span>Pozitif ilişki</span>
      </div>
    </section>
  );
}

function RiskScatter({ rows }: { rows: Row[] }) {
  const sample = rows.slice(0, 220);
  return (
    <section className="panel">
      <div className="panelHeader">
        <div>
          <h2>Risk dağılımı</h2>
          <p>Ayrılma riski ve güven hasarı ekseninde müşteri noktaları.</p>
        </div>
        <Activity />
      </div>
      <div className="scatterPlot">
        <span className="scatterAxis x">Ayrılma riski</span>
        <span className="scatterAxis y">Güven hasarı</span>
        {sample.map((row) => {
          const x = Math.max(0, Math.min(1, Number(row.churn_risk_score ?? 0)));
          const y = Math.max(0, Math.min(1, Number(row.trust_damage_score ?? 0)));
          const sentiment = String(row.sentiment_label ?? "neutral");
          return (
            <button
              className={`scatterPoint ${sentiment}`}
              key={String(row.customer_id)}
              style={{ left: `${x * 100}%`, top: `${(1 - y) * 100}%` }}
              title={`${row.customer_id}: ${displayValue(row.next_best_action)} / churn ${formatScore(x)} / trust ${formatScore(y)}`}
              aria-label={`${row.customer_id} risk noktası`}
            />
          );
        })}
      </div>
      <div className="scatterLegend">
        <span className="negative">Negatif</span>
        <span className="neutral">Nötr</span>
        <span className="positive">Pozitif</span>
      </div>
    </section>
  );
}

function ScoreHistograms({ rows }: { rows: Row[] }) {
  const histograms = buildHistograms(rows, histogramColumns);
  const max = Math.max(...histograms.flatMap((item) => item.bins), 1);
  return (
    <section className="panel">
      <div className="panelHeader">
        <div>
          <h2>Skor histogramları</h2>
          <p>0-1 aralığındaki temel skorların yoğunluğu.</p>
        </div>
        <BarChart3 />
      </div>
      <div className="histogramList">
        {histograms.map((item) => (
          <article key={item.column}>
            <strong>{displayMetricName(item.column)}</strong>
            <div className="histogramBars">
              {item.bins.map((bin, index) => (
                <span
                  key={`${item.column}-${index}`}
                  style={{ height: `${Math.max(8, (bin / max) * 100)}%` }}
                  title={`${index / 5}-${(index + 1) / 5}: ${bin}`}
                >
                  {bin}
                </span>
              ))}
            </div>
            <small>0.0 → 1.0</small>
          </article>
        ))}
      </div>
    </section>
  );
}

function SegmentActionMatrix({ rows }: { rows: Row[] }) {
  const { actions, matrix, max } = buildSegmentActionMatrix(rows);
  return (
    <section className="widePanel">
      <div className="panelHeader">
        <div>
          <h2>Segment x aksiyon matrisi</h2>
          <p>Segmentlerde hangi NBA kararlarının yoğunlaştığını gösterir.</p>
        </div>
        <BarChart3 />
      </div>
      <div className="matrixWrap">
        <div className="matrixGrid" style={{ gridTemplateColumns: `150px repeat(${actions.length}, minmax(110px, 1fr))` }}>
          <span className="matrixCorner">Segment</span>
          {actions.map((action) => (
            <span className="matrixAxis" key={action}>{displayValue(action)}</span>
          ))}
          {matrix.map((row) => (
            <div key={row.segment} style={{ display: "contents" }}>
              <span className="matrixLabel">{displayValue(row.segment)}</span>
              {row.values.map((cell) => (
                <span
                  className="matrixCell"
                  key={`${row.segment}-${cell.action}`}
                  style={{ background: `rgba(18, 100, 216, ${Math.max(0.05, cell.value / max)})` }}
                  title={`${displayValue(row.segment)} / ${displayValue(cell.action)}: ${cell.value}`}
                >
                  {cell.value}
                </span>
              ))}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function Badge({ children, tone = "neutral" }: { children: React.ReactNode; tone?: string }) {
  return <span className={`badge ${tone}`}>{children}</span>;
}

export default function Home() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [category, setCategory] = useState("All");
  const [sentiment, setSentiment] = useState("All");
  const [action, setAction] = useState("All");
  const [selectedCustomerId, setSelectedCustomerId] = useState<string>("");
  const [task, setTask] = useState("Temsilci destek yanıtı ve kısa SMS/push mesajı üret.");
  const [aiResult, setAiResult] = useState<AiResult | null>(null);
  const [aiLoading, setAiLoading] = useState(false);

  useEffect(() => {
    fetch("/api/dashboard")
      .then((response) => response.json())
      .then((payload) => {
        if (payload.error) throw new Error(payload.error);
        setData(payload);
        setSelectedCustomerId(String(payload.nba?.[0]?.customer_id ?? ""));
      })
      .catch((err: Error) => setError(err.message));
  }, []);

  const filteredRows = useMemo(() => {
    if (!data) return [];
    return data.nba.filter((row) => {
      const categoryMatch = category === "All" || row.complaint_category === category;
      const sentimentMatch = sentiment === "All" || row.sentiment_label === sentiment;
      const actionMatch = action === "All" || row.next_best_action === action;
      return categoryMatch && sentimentMatch && actionMatch;
    });
  }, [action, category, data, sentiment]);

  const selectedCustomer = useMemo(() => {
    if (!data) return null;
    return data.nba.find((row) => row.customer_id === selectedCustomerId) ?? data.nba[0] ?? null;
  }, [data, selectedCustomerId]);

  const decisionTrace = useMemo(
    () => parseJsonValue<string[]>(selectedCustomer?.decision_trace, []),
    [selectedCustomer]
  );

  const scoreBreakdown = useMemo(
    () => parseJsonValue<Record<string, number>>(selectedCustomer?.score_breakdown, {}),
    [selectedCustomer]
  );

  const suppressedActions = useMemo(
    () => parseJsonValue<{ action: string; reasons: string[] }[]>(selectedCustomer?.suppressed_actions, []),
    [selectedCustomer]
  );

  async function generateWithAi() {
    if (!selectedCustomerId) return;
    setAiLoading(true);
    setAiResult(null);
    const response = await fetch("/api/ai", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ customerId: selectedCustomerId, task })
    });
    const payload = (await response.json()) as AiResult;
    setAiResult(payload);
    setAiLoading(false);
  }

  if (error) {
    return (
      <main className="pageShell">
        <section className="errorState">
          <AlertTriangle />
          <h1>Çalışma ekranı yüklenemedi</h1>
          <p>{error}</p>
        </section>
      </main>
    );
  }

  if (!data) {
    return (
      <main className="pageShell">
        <section className="loadingState">
          <Sparkles className="spin" />
          <p>Telco aksiyon verileri yükleniyor...</p>
        </section>
      </main>
    );
  }

  return (
    <main className="pageShell">
      <section className="hero">
        <div>
          <Badge tone="blue">Şikayetten aksiyona karar hattı</Badge>
          <h1>Güven temelli telco sonraki en iyi aksiyon ekranı</h1>
          <p>
            Şikayet, ayrılma riski, IVR niyeti, ürün sahipliği ve kampanya yorgunluğunu tek
            ekranda birleştirir. ChatGPT API paneli, seçili müşteri için temsilci destek veya
            kampanya mesajı taslağı üretir.
          </p>
          <div className="heroActions">
            <Link href="/flow" className="heroLink">Uçtan uca çağrı akışını aç</Link>
            <Link href="/agent" className="heroLink secondary">Ajanlı veri orkestrasyonu</Link>
          </div>
        </div>
        <div className="heroAside">
          <ShieldCheck />
          <strong>Güven bariyeri aktif</strong>
          <span>İzin yoksa pazarlama yok. Çözülmemiş şikayette satış baskısı yok.</span>
        </div>
      </section>

      <section className="metricsGrid">
        <MetricCard
          icon={<Users />}
          label="Müşteri"
          value={data.metrics.totalCustomers.toLocaleString("tr-TR")}
          helper="Sentetik veya ham CSV kaynaklı"
        />
        <MetricCard
          icon={<AlertTriangle />}
          label="Ortalama ayrılma riski"
          value={formatPercent(data.metrics.averageChurnRisk)}
          helper="Aksiyon öncelik sinyali"
        />
        <MetricCard
          icon={<Headphones />}
          label="Çözülmemiş şikayet"
          value={formatPercent(data.metrics.unresolvedRate)}
          helper="Satış öncesi çözüm adımı"
        />
        <MetricCard
          icon={<ShieldCheck />}
          label="İzinsiz müşteri"
          value={String(data.metrics.noConsentCount)}
          helper="Sadece servis iletişimi"
        />
      </section>

      <section className="dashboardGrid">
        <BarList title="Şikayet kategorileri" data={data.distributions.complaintCategory} />
        <BarList title="Sonraki en iyi aksiyon dağılımı" data={data.distributions.action} />
        <BarList title="Duygu dağılımı" data={data.distributions.sentiment} />
        <BarList title="Aksiyon önceliği" data={data.distributions.priority} />
      </section>

      <CorrelationHeatmap rows={data.nba} />

      <section className="dashboardGrid">
        <RiskScatter rows={data.nba} />
        <ScoreHistograms rows={data.nba} />
      </section>

      <SegmentActionMatrix rows={data.nba} />

      <section className="widePanel">
        <div className="panelHeader">
          <div>
            <h2>Filtrelenebilir müşteri aksiyonları</h2>
            <p>Her satır güven bariyeri ve iş gerekçesiyle birlikte gelir.</p>
          </div>
          <Filter />
        </div>
        <div className="filters">
          <label>
            Şikayet
            <select value={category} onChange={(event) => setCategory(event.target.value)}>
              <option value="All">Tümü</option>
              {uniqueValues(data.nba, "complaint_category").map((value) => (
                <option key={value} value={value}>{displayValue(value)}</option>
              ))}
            </select>
          </label>
          <label>
            Duygu
            <select value={sentiment} onChange={(event) => setSentiment(event.target.value)}>
              <option value="All">Tümü</option>
              {uniqueValues(data.nba, "sentiment_label").map((value) => (
                <option key={value} value={value}>{displayValue(value)}</option>
              ))}
            </select>
          </label>
          <label>
            Aksiyon
            <select value={action} onChange={(event) => setAction(event.target.value)}>
              <option value="All">Tümü</option>
              {uniqueValues(data.nba, "next_best_action").map((value) => (
                <option key={value} value={value}>{displayValue(value)}</option>
              ))}
            </select>
          </label>
        </div>
        <div className="tableWrap">
          <table>
            <thead>
              <tr>
                <th>Müşteri</th>
                <th>Şikayet</th>
                <th>Risk</th>
                <th>Aksiyon</th>
                <th>Kanal</th>
                <th>Güven bariyeri</th>
              </tr>
            </thead>
            <tbody>
              {filteredRows.slice(0, 14).map((row) => (
                <tr key={String(row.customer_id)}>
                  <td>
                    <button className="linkButton" onClick={() => setSelectedCustomerId(String(row.customer_id))}>
                      {String(row.customer_id)}
                    </button>
                  </td>
                  <td>
                    <strong>{displayValue(row.complaint_category)}</strong>
                    <span>{displayValue(row.sentiment_label)} / {displayValue(row.urgency_level)}</span>
                  </td>
                  <td>
                    <Badge tone="amber">Ayrılma {formatPercent(Number(row.churn_risk_score ?? 0))}</Badge>
                  </td>
                  <td>{displayValue(row.next_best_action)}</td>
                  <td>{displayValue(row.recommended_channel)}</td>
                  <td>{String(row.trust_guardrail)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="assistantGrid">
        <section className="panel">
          <div className="panelHeader">
            <div>
              <h2>ChatGPT API çalışma paneli</h2>
              <p>Seçili müşteri bağlamıyla güvenli Türkçe yanıt taslağı üretir.</p>
            </div>
            <Bot />
          </div>
          <label className="stacked">
            Müşteri
            <select value={selectedCustomerId} onChange={(event) => setSelectedCustomerId(event.target.value)}>
              {data.nba.slice(0, 200).map((row) => (
                <option key={String(row.customer_id)} value={String(row.customer_id)}>
                  {String(row.customer_id)} - {displayValue(row.next_best_action)}
                </option>
              ))}
            </select>
          </label>
          <label className="stacked">
            Görev
            <textarea value={task} onChange={(event) => setTask(event.target.value)} rows={4} />
          </label>
          <button className="primaryButton" onClick={generateWithAi} disabled={aiLoading}>
            {aiLoading ? "Üretiliyor..." : "ChatGPT ile taslak üret"}
          </button>
          {aiResult && (
            <div className="aiResult">
              {aiResult.text ? <p>{aiResult.text}</p> : null}
              {aiResult.error ? <p className="warning">{aiResult.error}</p> : null}
              {aiResult.fallback ? (
                <div>
                  <strong>{String(aiResult.fallback.action)}</strong>
                  <p>{aiResult.fallback.customer_message}</p>
                  <small>{String(aiResult.fallback.guardrail)}</small>
                </div>
              ) : null}
            </div>
          )}
        </section>

        <section className="panel">
          <div className="panelHeader">
            <div>
              <h2>Seçili müşteri bağlamı</h2>
              <p>API’ye gönderilen karar bağlamının sade görünümü.</p>
            </div>
            <MessageSquareText />
          </div>
          {selectedCustomer ? (
            <div className="contextList">
              <p><span>Şikayet</span>{String(selectedCustomer.complaint_text)}</p>
              <p><span>Aksiyon</span>{displayValue(selectedCustomer.next_best_action)}</p>
              <p><span>Gerekçe</span>{String(selectedCustomer.reason_for_action)}</p>
              <p><span>Güvenlik kuralı</span>{String(selectedCustomer.trust_guardrail)}</p>
              <div className="scoreGrid">
                <article>
                  <span>NBA skoru</span>
                  <strong>{formatScore(selectedCustomer.nba_score)}</strong>
                </article>
                <article>
                  <span>Güven hasarı</span>
                  <strong>{formatScore(selectedCustomer.trust_damage_score)}</strong>
                </article>
                <article>
                  <span>Çözüm aciliyeti</span>
                  <strong>{formatScore(selectedCustomer.resolution_urgency_score)}</strong>
                </article>
                <article>
                  <span>Yorgunluk cezası</span>
                  <strong>{formatScore(selectedCustomer.campaign_fatigue_penalty)}</strong>
                </article>
              </div>
              <div className="axisList">
                {Object.entries(scoreBreakdown).slice(0, 10).map(([key, value]) => (
                  <div key={key}>
                    <span>{key.replaceAll("_", " ")}</span>
                    <div className="barTrack">
                      <div className="barFill" style={{ width: `${Math.max(0, Math.min(100, Number(value) * 100))}%` }} />
                    </div>
                    <strong>{formatScore(value)}</strong>
                  </div>
                ))}
              </div>
              {decisionTrace.length ? (
                <ol className="decisionPath compact">
                  {decisionTrace.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ol>
              ) : null}
              {suppressedActions.length ? (
                <div className="suppressedList">
                  {suppressedActions.slice(0, 4).map((item) => (
                    <article key={item.action}>
                      <strong>{displayValue(item.action)}</strong>
                      <span>{item.reasons.join(", ")}</span>
                    </article>
                  ))}
                </div>
              ) : null}
            </div>
          ) : null}
        </section>
      </section>

      <section className="dashboardGrid">
        <section className="panel">
          <div className="panelHeader">
            <h2>Segment öncelikleri</h2>
            <CheckCircle2 />
          </div>
          <div className="segmentList">
            {data.segments.slice(0, 6).map((row) => (
              <article key={String(row.segment_name)}>
                <strong>{displayValue(row.segment_name)}</strong>
                <span>{displayValue(row.recommended_business_priority)}</span>
              </article>
            ))}
          </div>
        </section>

        <section className="panel">
          <div className="panelHeader">
            <h2>Eğitim vaka kartları</h2>
            <FileText />
          </div>
          <div className="caseList">
            {data.caseCards.slice(0, 4).map((row) => (
              <article key={String(row.case_id)}>
                <Badge tone="blue">{String(row.case_id)}</Badge>
                <strong>{displayValue(row.recommended_action)}</strong>
                <p>{String(row.expected_discussion_point)}</p>
              </article>
            ))}
          </div>
        </section>
      </section>
    </main>
  );
}
