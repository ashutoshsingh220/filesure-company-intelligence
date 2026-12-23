import type { DatasetResult } from "../../types/filing";
import { formatLakhs } from "../../utils/format";

export function CompanyName({ name }: { name: string }) {
  return <h1 className="break-words text-3xl font-semibold leading-tight tracking-[-.035em] text-navy [overflow-wrap:anywhere] sm:text-5xl">{name}</h1>;
}

export function CompanySummary({ data }: { data: DatasetResult }) {
  const metrics = data.financialMetrics;
  if (metrics.length === 0) return null;
  const first = metrics[0];
  const latest = metrics.at(-1)!;
  const missing = data.unavailableFinancialYears;
  const movementYears = data.issues.filter((issue) => issue.code === "unusual_revenue_movement").map((issue) => issue.financialYear).filter((year): year is string => Boolean(year));
  return <p className="mt-5 max-w-4xl break-words text-sm leading-6 text-muted [overflow-wrap:anywhere]">
    Accounts are available from FY {first.financialYear} to FY {latest.financialYear}{missing.length ? `, with ${missing.map((year) => `FY ${year}`).join(", ")} unavailable` : ""}. Reported revenue moves from {formatLakhs(first.revenueInr)} in the earliest available year to {formatLakhs(latest.revenueInr)} in the latest. {movementYears.length > 0 ? `Sharp reported movements in ${movementYears.map((year) => `FY ${year}`).join(" and ")} require verification; the source provides no explanation.` : "These figures are fictional sample data and are not independently verified."}
  </p>;
}

export function NoUsableFilings({ sourceCount }: { sourceCount: number }) {
  return <section className="mt-12 rounded-2xl border border-dashed border-line bg-white p-6 sm:p-8" aria-live="polite">
    <h2 className="text-lg font-semibold text-navy">{sourceCount === 0 ? "No filing records are available" : "No source records passed validation"}</h2>
    <p className="mt-2 max-w-2xl break-words text-sm leading-6 text-muted [overflow-wrap:anywhere]">{sourceCount === 0 ? "The dataset contains no filings, so there is no financial history or company timeline to show." : "The source contains records, but none could be used as validated filings. Review the retained record details and validation messages below."}</p>
  </section>;
}
