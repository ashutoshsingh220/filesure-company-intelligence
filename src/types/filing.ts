export const SUPPORTED_FORMS = [
  "Incorporation",
  "Accounts",
  "Annual return",
  "Share allotment",
  "Loan registered",
  "Loan repaid",
  "Director left",
  "Director joined",
] as const;

export type FilingForm = (typeof SUPPORTED_FORMS)[number];
export type FinancialUnit = "rupees" | "lakhs" | "crores";

export interface FilingRecord {
  id: string;
  form: FilingForm;
  filed: string;
  filedDate: string;
  financialYear: string | null;
  raw: Record<string, unknown>;
}

export interface AccountFiling extends FilingRecord {
  form: "Accounts";
  financialYear: string;
  unit: FinancialUnit;
  revenue: number;
  profit: number;
  revenueInr: number;
  profitInr: number;
  isRevised: boolean;
}

export interface ValidationIssue {
  code: string;
  message: string;
  field?: string;
}

export interface InvalidFiling {
  raw: unknown;
  index: number;
  issues: ValidationIssue[];
}

export interface DatasetResult {
  company: string;
  sourceNote: string | null;
  filings: FilingRecord[];
  accounts: AccountFiling[];
  distinctAccountFilings: AccountFiling[];
  filingTypeCounts: Record<string, number>;
  invalidRecords: InvalidFiling[];
  issues: DataQualityIssue[];
  unavailableFinancialYears: string[];
  financialMetrics: FinancialYearMetrics[];
}

export interface FinancialYearMetrics {
  financialYear: string;
  filingId: string;
  revenueInr: number;
  profitInr: number;
  revenueGrowthPercent: number | null;
  profitGrowthPercent: number | null;
  profitChangeInr: number | null;
  profitMarginPercent: number | null;
  unusualRevenueMovement: boolean;
}

export interface DataQualityIssue {
  code: string;
  severity: "info" | "warning";
  title: string;
  description: string;
  filingIds?: string[];
  financialYear?: string;
}

export interface NormalizedAmount {
  originalAmount: number;
  originalUnit: FinancialUnit;
  amountInr: number;
}
