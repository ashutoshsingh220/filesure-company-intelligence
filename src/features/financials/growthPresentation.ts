import type { FinancialYearMetrics } from "../../types/filing";
import { formatLakhs, formatPercent } from "../../utils/format";

export type GrowthKind = "revenue" | "profit";
export interface GrowthPresentation {
  value: number | null;
  label: string;
  tone: "positive" | "negative" | "caution" | "neutral";
  explanation: string | null;
  qualityAnchor: string | null;
}

export function growthPresentation(metric: FinancialYearMetrics, kind: GrowthKind): GrowthPresentation {
  const value = kind === "revenue" ? metric.revenueGrowthPercent : metric.profitGrowthPercent;
  if (value !== null) {
    const unusual = metric.unusualRevenueMovement;
    return {
      value,
      label: `Calculated YoY change ${formatPercent(value)}`,
      tone: unusual ? "caution" : value >= 0 ? "positive" : "negative",
      explanation: unusual ? "At least one reported figure in this comparison is flagged for an unusual movement and needs verification. Treat this percentage as a calculated comparison, not verified business growth." : null,
      qualityAnchor: unusual ? "#quality-movement" : null,
    };
  }
  if (kind === "profit" && metric.profitChangeInr !== null) {
    const change = metric.profitChangeInr;
    const transition = change > 0 ? "Loss to profit" : change < 0 ? "Profit to loss" : "No profit change";
    return {
      value: null,
      label: `${transition} · ${change > 0 ? "+" : ""}${formatLakhs(change)} absolute change`,
      tone: "neutral",
      explanation: "Percentage profit growth is not shown because the previous year's profit was zero or negative.",
      qualityAnchor: null,
    };
  }
  return { value: null, label: "Year-over-year change unavailable", tone: "neutral", explanation: null, qualityAnchor: null };
}
