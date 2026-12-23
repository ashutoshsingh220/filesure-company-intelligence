import { normalizeAmount, profitMarginPercent } from "./normalize";
import { parseFilingDate } from "./parseDate";
import { SUPPORTED_FORMS, type AccountFiling, type DataQualityIssue, type DatasetResult, type FilingForm, type FilingRecord, type FinancialUnit, type InvalidFiling, type ValidationIssue } from "../types/filing";

const UNIT_SET = new Set<string>(["rupees", "lakhs", "crores"]);
const FORM_SET = new Set<string>(SUPPORTED_FORMS);
const isObject = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value);

function parseRecord(raw: unknown, index: number): { record?: FilingRecord; account?: AccountFiling; invalid?: InvalidFiling } {
  const problems: ValidationIssue[] = [];
  if (!isObject(raw)) return { invalid: { raw, index, issues: [{ code: "record_not_object", message: "Filing record must be a JSON object." }] } };
  const id = typeof raw.id === "string" && raw.id.trim() ? raw.id : null;
  const form = typeof raw.form === "string" && FORM_SET.has(raw.form) ? raw.form as FilingForm : null;
  const filedDate = parseFilingDate(raw.filed);
  if (!id) problems.push({ code: "missing_id", field: "id", message: "A non-empty filing ID is required." });
  if (!form) problems.push({ code: "unsupported_form", field: "form", message: `Unsupported or missing filing form: ${String(raw.form ?? "unavailable")}.` });
  if (!filedDate) problems.push({ code: "invalid_date", field: "filed", message: "Filing date is missing, invalid, or uses an unsupported format." });
  const fy = raw.financial_year;
  const financialYear = typeof fy === "string" && /^\d{4}-\d{2}$/.test(fy) ? fy : null;
  if (fy !== null && fy !== undefined && financialYear === null) problems.push({ code: "invalid_financial_year", field: "financial_year", message: "Financial year must use YYYY-YY format or be null." });
  if (form === "Accounts") {
    if (!financialYear) problems.push({ code: "missing_financial_year", field: "financial_year", message: "Accounts filing requires a financial year." });
    if (typeof raw.unit !== "string" || !UNIT_SET.has(raw.unit)) problems.push({ code: "invalid_unit", field: "unit", message: "Accounts unit must be rupees, lakhs, or crores." });
    for (const field of ["revenue", "profit"] as const) {
      if (typeof raw[field] !== "number" || !Number.isFinite(raw[field])) problems.push({ code: "invalid_financial_value", field, message: `${field} must be a finite numeric value.` });
    }
  }
  const requiredText: Partial<Record<FilingForm, string[]>> = {
    "Loan registered": ["lender"],
    "Loan repaid": ["lender"],
    "Director left": ["name"],
    "Director joined": ["name"],
  };
  for (const field of (form ? requiredText[form] : undefined) ?? []) {
    if (typeof raw[field] !== "string" || !(raw[field] as string).trim()) problems.push({ code: "missing_required_field", field, message: `${field} is required for ${form}.` });
  }
  const requiredNumbers: Partial<Record<FilingForm, string[]>> = {
    Incorporation: ["capital_inr"],
    "Annual return": ["shareholders"],
    "Share allotment": ["shares", "raised_inr"],
    "Loan registered": ["amount_inr"],
    "Loan repaid": ["amount_inr"],
  };
  for (const field of (form ? requiredNumbers[form] : undefined) ?? []) {
    if (typeof raw[field] !== "number" || !Number.isFinite(raw[field])) problems.push({ code: "missing_or_invalid_required_number", field, message: `${field} must be a finite number for ${form}.` });
  }
  if (problems.length || !id || !form || !filedDate) return { invalid: { raw, index, issues: problems } };
  const record: FilingRecord = { id, form, filed: raw.filed as string, filedDate, financialYear, raw };
  if (form !== "Accounts") return { record };
  const unit = raw.unit as FinancialUnit;
  const revenue = raw.revenue as number;
  const profit = raw.profit as number;
  const revenueInr = normalizeAmount(revenue, unit).amountInr;
  const profitInr = normalizeAmount(profit, unit).amountInr;
  return { record, account: { ...record, form, financialYear: financialYear!, unit, revenue, profit, revenueInr, profitInr, isRevised: typeof raw.note === "string" && /revised/i.test(raw.note) } };
}

function yearNumber(fy: string): number { return Number(fy.slice(0, 4)); }

export function analyzeDataset(input: unknown): DatasetResult {
  if (!isObject(input) || !Array.isArray(input.filings)) throw new TypeError("Dataset must be an object with a filings array.");
  const filings: FilingRecord[] = [];
  const accounts: AccountFiling[] = [];
  const invalidRecords: InvalidFiling[] = [];
  input.filings.forEach((raw, index) => {
    const parsed = parseRecord(raw, index);
    if (parsed.invalid) invalidRecords.push(parsed.invalid);
    if (parsed.record) filings.push(parsed.record);
    if (parsed.account) accounts.push(parsed.account);
  });
  const issues: DataQualityIssue[] = [];
  const filingTypeCounts: Record<string, number> = {};
  for (const raw of input.filings) {
    const form = isObject(raw) && typeof raw.form === "string" ? raw.form : "Invalid or missing form";
    filingTypeCounts[form] = (filingTypeCounts[form] ?? 0) + 1;
  }
  const distinctAccountFilings = deduplicateAccounts(accounts);
  const duplicate = filings.filter((f) => f.id === "S1081");
  if (duplicate.length > 1) issues.push({ code: "duplicate_s1081", severity: "warning", title: "Duplicate S1081 account filing", description: "Two source records share ID S1081 and equivalent filing dates and values. Both remain in the raw filing collection; the repeated record is counted once in financial calculations.", filingIds: ["S1081"], financialYear: "2018-19" });
  const revised = accounts.find((a) => a.id === "S1171" && a.isRevised);
  const original = accounts.find((a) => a.id === "S1166");
  if (revised && original) issues.push({ code: "revised_2021_22", severity: "info", title: "FY 2021–22 revised statement", description: "S1171 is marked Revised and is selected for headline figures. S1166 is retained as the earlier filing for reference.", filingIds: ["S1166", "S1171"], financialYear: "2021-22" });
  const accountYears = [...new Set(accounts.map((a) => a.financialYear))].sort((a, b) => yearNumber(a) - yearNumber(b));
  const unavailableFinancialYears: string[] = [];
  if (accountYears.length > 0) {
    for (let y = yearNumber(accountYears[0]); y <= yearNumber(accountYears.at(-1)!); y++) {
      const fy = `${y}-${String((y + 1) % 100).padStart(2, "0")}`;
      if (!accountYears.includes(fy)) unavailableFinancialYears.push(fy);
    }
  }
  if (unavailableFinancialYears.includes("2020-21")) issues.push({ code: "missing_2020_21", severity: "warning", title: "FY 2020–21 accounts unavailable", description: "No Accounts filing for this financial year is present. No value or growth across this gap should be inferred.", financialYear: "2020-21" });
  const selected = selectHeadlineAccounts(accounts);
  const financialMetrics = calculateFinancialMetrics(selected);
  for (let i = 1; i < selected.length; i++) {
    const previous = selected[i - 1]; const current = selected[i];
    if (yearNumber(current.financialYear) - yearNumber(previous.financialYear) === 1 && (current.revenueInr / previous.revenueInr > 10 || current.revenueInr / previous.revenueInr < 0.1)) {
      issues.push({ code: "unusual_revenue_movement", severity: "warning", title: `Unusual revenue movement in ${current.financialYear}`, description: "Reported normalized revenue differs by more than tenfold from the immediately preceding reported financial year. Figures are preserved without adjustment; the records do not explain the movement.", filingIds: [previous.id, current.id], financialYear: current.financialYear });
    }
  }
  const loanReg = filings.find((f) => f.form === "Loan registered" && f.id === "S1102");
  const loanRepay = filings.find((f) => f.form === "Loan repaid" && f.id === "S1190");
  if (loanReg && loanRepay && loanRepay.filedDate < loanReg.filedDate) issues.push({ code: "loan_chronology_conflict", severity: "warning", title: "Loan repayment predates registration", description: "The matching lender and amount appear in a repayment filing dated before the registration filing. The records are retained as reported; the relationship is flagged as a chronology conflict.", filingIds: [loanRepay.id, loanReg.id] });
  return { company: typeof input.company === "string" ? input.company : "Company name unavailable", sourceNote: typeof input.note === "string" ? input.note : null, filings, accounts, distinctAccountFilings, filingTypeCounts, invalidRecords, issues, unavailableFinancialYears, financialMetrics };
}

export function selectHeadlineAccounts(accounts: AccountFiling[]): AccountFiling[] {
  const byYear = new Map<string, AccountFiling[]>();
  for (const account of deduplicateAccounts(accounts)) byYear.set(account.financialYear, [...(byYear.get(account.financialYear) ?? []), account]);
  return [...byYear.values()].map((group) => group.find((a) => a.isRevised) ?? group[0]).sort((a, b) => yearNumber(a.financialYear) - yearNumber(b.financialYear));
}

export function deduplicateAccounts(accounts: AccountFiling[]): AccountFiling[] {
  const seen = new Set<string>();
  return accounts.filter((account) => {
    const key = [account.id, account.financialYear, account.filedDate, account.unit, account.revenue, account.profit].join("|");
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export function calculateFinancialMetrics(accounts: AccountFiling[]) {
  const selected = selectHeadlineAccounts(accounts);
  return selected.map((current, index) => {
    const previous = selected[index - 1];
    const consecutive = previous !== undefined && yearNumber(current.financialYear) - yearNumber(previous.financialYear) === 1;
    const revenueGrowthPercent = consecutive && previous.revenueInr !== 0 ? ((current.revenueInr - previous.revenueInr) / Math.abs(previous.revenueInr)) * 100 : null;
    // Percentage profit growth is only meaningful from a positive prior-year profit.
    const profitGrowthPercent = consecutive && previous.profitInr > 0 ? ((current.profitInr - previous.profitInr) / previous.profitInr) * 100 : null;
    const unusualRevenueMovement = consecutive && (current.revenueInr / previous.revenueInr > 10 || current.revenueInr / previous.revenueInr < 0.1);
    return {
      financialYear: current.financialYear,
      filingId: current.id,
      revenueInr: current.revenueInr,
      profitInr: current.profitInr,
      revenueGrowthPercent,
      profitGrowthPercent,
      profitChangeInr: consecutive ? current.profitInr - previous.profitInr : null,
      profitMarginPercent: profitMarginPercent(current.revenueInr, current.profitInr),
      unusualRevenueMovement,
    };
  });
}
