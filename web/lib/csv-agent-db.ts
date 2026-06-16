import { CsvRow, readCsv, RecordValue } from "@/lib/data";
import {
  getMockAnalysisResult,
  getMockContactHistory,
  getMockCustomerProfile,
  getMockRecommendation,
  listMockCustomers,
  MockAnalysisResult,
  MockContactEvent,
  MockCustomerProfile,
  MockRecommendation
} from "@/lib/mock-agent-db";

const NBA_CSV = "next_best_action_recommendations.csv";
const CSV_INDEX_LIMIT = 300;

const PRODUCT_COLUMNS: { column: string; label: string }[] = [
  { column: "has_mobile", label: "Mobil Hat" },
  { column: "has_superonline", label: "Superonline" },
  { column: "has_tvplus", label: "TV+" },
  { column: "has_lifebox", label: "Lifebox" },
  { column: "has_paycell", label: "Paycell" },
  { column: "has_fizy", label: "Fizy" },
  { column: "has_bip", label: "BiP" },
  { column: "has_gameplus", label: "Gameplus" },
  { column: "has_cyber_security_package", label: "Siber Güvenlik Paketi" }
];

function text(value: RecordValue, fallback = "") {
  return String(value ?? fallback);
}

function number(value: RecordValue, fallback = 0) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function bool(value: RecordValue) {
  return value === true || String(value).toLowerCase() === "true";
}

function urgency(value: RecordValue): MockAnalysisResult["urgency_level"] {
  const parsed = text(value, "medium").toLowerCase();
  if (parsed === "critical") return "critical";
  if (parsed === "high") return "high";
  if (parsed === "low") return "low";
  return "medium";
}

function sentiment(value: RecordValue): MockAnalysisResult["sentiment_label"] {
  const parsed = text(value, "neutral").toLowerCase();
  if (parsed === "negative" || parsed === "positive") return parsed;
  return "neutral";
}

function resolution(value: RecordValue): MockAnalysisResult["resolution_status"] {
  const parsed = text(value, "unresolved").toLowerCase();
  if (parsed === "resolved" || parsed === "in_progress") return parsed;
  return "unresolved";
}

async function getCsvRows() {
  return readCsv(NBA_CSV);
}

async function getCsvRow(customerId: string) {
  const rows = await getCsvRows();
  return rows.find((row) => row.customer_id === customerId) ?? null;
}

function productsFromRow(row: CsvRow) {
  const products = PRODUCT_COLUMNS.filter((item) => bool(row[item.column])).map((item) => item.label);
  return products.length ? products : ["Ürün bilgisi yok"];
}

function profileFromRow(row: CsvRow): MockCustomerProfile {
  return {
    customer_id: text(row.customer_id),
    full_name: `Anonim ${text(row.customer_id)}`,
    segment: text(row.segment, "Unknown"),
    tenure_months: number(row.tenure_months),
    arpu: number(row.arpu),
    products: productsFromRow(row),
    consent_status: bool(row.consent_status),
    preferred_channel: text(row.recommended_channel || row.last_channel, "Inbound service channel"),
    last_channel: text(row.last_channel, "Unknown")
  };
}

function analysisFromRow(row: CsvRow): MockAnalysisResult {
  return {
    customer_id: text(row.customer_id),
    complaint_category: text(row.complaint_category, "Unknown complaint"),
    complaint_text: text(row.complaint_text, "Şikayet metni bulunamadı."),
    ivr_predicted_intent: text(row.ivr_predicted_intent, "unknown"),
    sentiment_label: sentiment(row.sentiment_label),
    urgency_level: urgency(row.urgency_level),
    churn_risk_score: number(row.churn_risk_score),
    port_out_risk_score: number(row.port_out_risk_score),
    campaign_fatigue_score: number(row.campaign_fatigue_score),
    resolution_status: resolution(row.resolution_status),
    product_propensity: {
      tv_plus: number(row.propensity_tvplus),
      lifebox: number(row.propensity_lifebox),
      paycell: number(row.propensity_paycell)
    }
  };
}

function contactHistoryFromRow(row: CsvRow): MockContactEvent[] {
  const customerId = text(row.customer_id);
  return [
    {
      event_id: `CSV-${customerId}-CHANNEL`,
      channel: text(row.last_channel, "Unknown"),
      occurred_at: "2026-06-04T09:00:00+03:00",
      summary: `Son kanal: ${text(row.last_channel, "bilinmiyor")}. IVR niyeti: ${text(row.ivr_predicted_intent, "bilinmiyor")}.`,
      outcome: text(row.resolution_status, "unresolved")
    },
    {
      event_id: `CSV-${customerId}-CONTEXT`,
      channel: "Analiz kaydı",
      occurred_at: "2026-06-04T09:05:00+03:00",
      summary: text(row.agent_note, "Agent notu bulunamadı."),
      outcome: `Inbound 30g: ${number(row.inbound_call_count_30d)} / Outbound 30g: ${number(row.outbound_call_count_30d)}`
    },
    {
      event_id: `CSV-${customerId}-DIGITAL`,
      channel: "Dijital / bayi sinyali",
      occurred_at: "2026-06-04T09:10:00+03:00",
      summary: `App event: ${text(row.app_last_event, "yok")}. Bayi ekranı: ${text(row.dealer_last_screen, "yok")}.`,
      outcome: `Açık etkileşim: ${number(row.unresolved_interactions_30d)}`
    }
  ];
}

function recommendationFromRow(row: CsvRow): MockRecommendation {
  return {
    customer_id: text(row.customer_id),
    next_best_action: text(row.next_best_action, "Service Communication Only"),
    action_priority: text(row.action_priority, "Medium"),
    recommended_channel: text(row.recommended_channel, "Inbound service channel"),
    reason_for_action: text(row.reason_for_action, "CSV NBA karar kaydı."),
    hidden_agent_action: text(row.decision_trace, "Karar izi bulunamadı."),
    what_not_to_do: text(row.suppressed_actions, "Guardrail baskılanan aksiyon kaydı bulunamadı."),
    trust_guardrail: text(row.trust_guardrail, "Güven ve izin guardrail'larını uygula."),
    success_metric: text(row.success_metric, "Complaint resolution rate")
  };
}

export async function listAgentCustomersFromSources() {
  const [mockCustomers, csvRows] = await Promise.all([listMockCustomers(), getCsvRows()]);
  const csvCustomers = csvRows.slice(0, CSV_INDEX_LIMIT).map((row) => ({
    customer_id: text(row.customer_id),
    full_name: `Anonim ${text(row.customer_id)}`,
    segment: text(row.segment),
    complaint_category: text(row.complaint_category),
    sentiment_label: text(row.sentiment_label),
    churn_risk_score: number(row.churn_risk_score),
    port_out_risk_score: number(row.port_out_risk_score),
    consent_status: bool(row.consent_status),
    next_best_action: text(row.next_best_action),
    data_source: "csv"
  }));
  return [
    ...csvCustomers,
    ...mockCustomers.map((customer) => ({ ...customer, data_source: "mock" }))
  ];
}

export async function getAgentCustomerProfile(customerId: string) {
  if (customerId.startsWith("MOCK-")) return getMockCustomerProfile(customerId);
  const row = await getCsvRow(customerId);
  return row ? profileFromRow(row) : null;
}

export async function getAgentAnalysisResult(customerId: string) {
  if (customerId.startsWith("MOCK-")) return getMockAnalysisResult(customerId);
  const row = await getCsvRow(customerId);
  return row ? analysisFromRow(row) : null;
}

export async function getAgentContactHistory(customerId: string) {
  if (customerId.startsWith("MOCK-")) return getMockContactHistory(customerId);
  const row = await getCsvRow(customerId);
  return row ? contactHistoryFromRow(row) : [];
}

export async function getAgentRecommendation(customerId: string) {
  if (customerId.startsWith("MOCK-")) return getMockRecommendation(customerId);
  const row = await getCsvRow(customerId);
  return row ? recommendationFromRow(row) : null;
}
