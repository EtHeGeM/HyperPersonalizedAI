import { promises as fs } from "fs";
import path from "path";
import Papa from "papaparse";

export type RecordValue = string | number | boolean | null;
export type CsvRow = Record<string, RecordValue>;

const PROJECT_ROOT = path.resolve(process.cwd(), "..");
const TABLE_DIR = path.join(PROJECT_ROOT, "outputs", "tables");
const PROMPT_DIR = path.join(PROJECT_ROOT, "outputs", "prompts");

function coerceValue(value: unknown): RecordValue {
  if (value === undefined || value === null || value === "") return null;
  if (value === "True") return true;
  if (value === "False") return false;
  if (typeof value === "string") {
    const numeric = Number(value);
    if (!Number.isNaN(numeric) && value.trim() !== "") return numeric;
  }
  return String(value);
}

export async function readCsv(name: string): Promise<CsvRow[]> {
  const filePath = path.join(TABLE_DIR, name);
  const text = await fs.readFile(filePath, "utf-8");
  const parsed = Papa.parse<Record<string, unknown>>(text, {
    header: true,
    skipEmptyLines: true
  });

  if (parsed.errors.length > 0) {
    throw new Error(`CSV parse failed for ${name}: ${parsed.errors[0].message}`);
  }

  return parsed.data.map((row) =>
    Object.fromEntries(Object.entries(row).map(([key, value]) => [key, coerceValue(value)]))
  );
}

export async function readPromptTemplates(): Promise<{ name: string; content: string }[]> {
  const files = await fs.readdir(PROMPT_DIR);
  const promptFiles = files.filter((file) => file.endsWith(".txt")).sort();
  return Promise.all(
    promptFiles.map(async (file) => ({
      name: file,
      content: await fs.readFile(path.join(PROMPT_DIR, file), "utf-8")
    }))
  );
}

export function countBy(rows: CsvRow[], column: string): { label: string; value: number }[] {
  const counts = new Map<string, number>();
  for (const row of rows) {
    const label = String(row[column] ?? "Unknown");
    counts.set(label, (counts.get(label) ?? 0) + 1);
  }
  return [...counts.entries()]
    .map(([label, value]) => ({ label, value }))
    .sort((a, b) => b.value - a.value);
}

export function average(rows: CsvRow[], column: string): number {
  const values = rows.map((row) => Number(row[column])).filter((value) => Number.isFinite(value));
  if (!values.length) return 0;
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

export async function getDashboardData() {
  const [nba, segments, categorySummary, sentimentSummary, caseCards, examples, prompts] = await Promise.all([
    readCsv("next_best_action_recommendations.csv"),
    readCsv("customer_signal_segments.csv"),
    readCsv("complaint_category_summary.csv"),
    readCsv("sentiment_emotion_summary.csv"),
    readCsv("final_training_case_cards.csv"),
    readCsv("generated_communication_examples.csv"),
    readPromptTemplates()
  ]);

  return {
    nba,
    segments,
    categorySummary,
    sentimentSummary,
    caseCards,
    examples,
    prompts,
    metrics: {
      totalCustomers: nba.length,
      averageChurnRisk: average(nba, "churn_risk_score"),
      averagePortOutRisk: average(nba, "port_out_risk_score"),
      unresolvedRate:
        nba.filter((row) => row.resolution_status === "unresolved").length / Math.max(nba.length, 1),
      noConsentCount: nba.filter((row) => row.consent_status === false).length
    },
    distributions: {
      complaintCategory: countBy(nba, "complaint_category"),
      sentiment: countBy(nba, "sentiment_label"),
      urgency: countBy(nba, "urgency_level"),
      action: countBy(nba, "next_best_action"),
      priority: countBy(nba, "action_priority")
    }
  };
}
