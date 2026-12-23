import { useMemo, useState } from "react";
import { AlertTriangle, ArrowRight, Info } from "lucide-react";
import { CartesianGrid, ComposedChart, Line, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { AccountFiling, DatasetResult, FinancialYearMetrics } from "../../types/filing";
import { formatLakhs, formatPercent } from "../../utils/format";
import { growthPresentation } from "./growthPresentation";

interface ChartPoint {
  year: string;
  revenue: number | null;
  profit: number | null;
  account?: AccountFiling;
  missing?: boolean;
}

function chartPoints(data: DatasetResult): ChartPoint[] {
  const selectedByYear = new Map(data.financialMetrics.map((metric) => [metric.financialYear, metric]));
  const accountById = new Map(data.accounts.map((account) => [account.id, account]));
  const first = Number(data.financialMetrics[0]?.financialYear.slice(0, 4));
  const last = Number(data.financialMetrics.at(-1)?.financialYear.slice(0, 4));
  if (!Number.isFinite(first) || !Number.isFinite(last)) return [];
  const points: ChartPoint[] = [];
  for (let year = first; year <= last; year++) {
    const fy = `${year}-${String((year + 1) % 100).padStart(2, "0")}`;
    const metric = selectedByYear.get(fy);
    const account = metric ? accountById.get(metric.filingId) : undefined;
    points.push(metric ? { year: fy, revenue: metric.revenueInr / 100_000, profit: metric.profitInr / 100_000, account } : { year: fy, revenue: null, profit: null, missing: true });
  }
  return points;
}

function MovementTooltip({ active, payload }: { active?: boolean; payload?: Array<{ payload: ChartPoint }> }) {
  if (!active || !payload?.length) return null;
  const point = payload[0].payload;
  if (point.missing || !point.account) return <div className="rounded-lg border border-line bg-white px-3 py-2 text-sm shadow-lg"><strong>FY {point.year}</strong><p className="text-muted">No Accounts filing available</p></div>;
  const account = point.account;
  return <div className="min-w-52 rounded-lg border border-line bg-white p-3 text-sm shadow-lg">
    <p className="font-semibold text-navy">FY {point.year}</p>
    <div className="mt-2 space-y-1 text-muted">
      <p>Revenue <strong className="text-ink">{formatLakhs(account.revenueInr)}</strong></p>
      <p>Profit <strong className="text-ink">{formatLakhs(account.profitInr)}</strong></p>
      <p className="border-t border-line pt-2">Reported revenue: <strong className="text-ink">{account.revenue} {account.unit}</strong></p>
      <p>Reported profit: <strong className="text-ink">{account.profit} {account.unit}</strong></p>
      <p>Filing: <strong className="text-ink">{account.id}</strong></p>
      {account.isRevised && <p className="font-medium text-accent">Revised statement</p>}
    </div>
  </div>;
}

function ChangeLabel({ metric, kind }: { metric: FinancialYearMetrics; kind: "revenue" | "profit" }) {
  const presentation = growthPresentation(metric, kind);
  const tone = presentation.tone === "caution" ? "text-[#8a6424]" : presentation.tone === "positive" ? "text-accent" : presentation.tone === "negative" ? "text-[#a94d48]" : "text-muted";
  return <div className="space-y-1.5"><span className={`block text-xs font-semibold ${tone}`}>{presentation.label}</span>
    {presentation.explanation && <p className={`text-xs leading-5 ${presentation.tone === "caution" ? "text-[#755d31]" : "text-muted"}`}>{presentation.explanation}{presentation.qualityAnchor && <> <a href={presentation.qualityAnchor} className="font-semibold underline decoration-current underline-offset-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent">Review warning</a></>}</p>}
  </div>;
}

export default function FinancialStory({ data }: { data: DatasetResult }) {
  const [selectedYear, setSelectedYear] = useState(data.financialMetrics.at(-1)?.financialYear ?? "");
  const points = useMemo(() => chartPoints(data), [data]);
  const selected = data.financialMetrics.find((metric) => metric.financialYear === selectedYear) ?? data.financialMetrics.at(-1);
  const selectedAccount = selected ? data.accounts.find((account) => account.id === selected.filingId && account.financialYear === selected.financialYear) : undefined;
  const unusual = data.issues.filter((issue) => issue.code === "unusual_revenue_movement");
  const movementFilingIds = [...new Set(unusual.flatMap((issue) => issue.filingIds ?? []))];
  const anchorFor = (id: string) => `#filing-${id}-${data.filings.findIndex((filing) => filing.id === id)}`;

  return <section id="financial-story" className="scroll-mt-8 pt-16 sm:pt-20">
    <div className="flex flex-col justify-between gap-4 border-b border-line pb-6 sm:flex-row sm:items-end">
      <div><p className="text-xs font-semibold uppercase tracking-[.14em] text-accent">Financial story</p><h2 className="mt-2 text-2xl font-semibold tracking-tight text-navy sm:text-3xl">Growth, setbacks and a missing year</h2><p className="mt-2 max-w-2xl text-sm leading-6 text-muted">Reported accounts translated to INR lakhs. The chart shows a break where no filing is available.</p></div>
      <span className="w-fit rounded-full border border-line bg-white px-3 py-1.5 text-xs text-muted">Reported data · calculated indicators labelled</span>
    </div>
    {data.accounts.length > 0 && <p className="mt-4 max-w-4xl break-words text-xs leading-5 text-muted [overflow-wrap:anywhere]">Unit normalization: rupees × 1, lakhs × 100,000, and crores × 10,000,000 are converted to INR. The chart uses normalized INR lakhs; original reported amounts and units remain available in chart tooltips and expanded filing details.</p>}
    {points.length === 0 ? <div className="mt-6 rounded-xl border border-dashed border-line bg-white p-6 text-sm leading-6 text-muted sm:p-8">{data.accounts.length === 0 ? "Filing records are available, but no valid Accounts filings are available to chart." : "No valid account filings are available to chart."}</div> : <>
      <div className="mt-6 rounded-2xl border border-line bg-white p-3 sm:p-6">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3 px-2 sm:px-1">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs font-medium text-muted"><span className="inline-flex items-center gap-2"><i className="h-0.5 w-5 bg-[#2d6b85]" /> Revenue · left axis · INR lakhs</span><span className="inline-flex items-center gap-2"><i className="h-0.5 w-5 bg-accent" /> Profit · right axis · INR lakhs</span></div>
          <div className="flex items-center gap-3"><label htmlFor="financial-year-select" className="text-[11px] text-muted">Inspect year</label><select id="financial-year-select" value={selectedYear} onChange={(event) => setSelectedYear(event.target.value)} className="rounded-md border border-line bg-white px-2 py-1.5 text-xs font-medium text-navy outline-offset-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent">{data.financialMetrics.map((metric) => <option key={metric.financialYear} value={metric.financialYear}>FY {metric.financialYear}</option>)}</select></div>
        </div>
        <div className="h-[270px] w-full sm:h-[340px]" role="img" aria-label="Revenue and profit by financial year in INR lakhs. FY 2020–21 is unavailable.">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={points} margin={{ top: 12, right: 7, left: -15, bottom: 4 }} onClick={(event) => { const point = typeof event?.activeTooltipIndex === "number" ? points[event.activeTooltipIndex] : undefined; if (point && !point.missing) setSelectedYear(point.year); }}>
              <CartesianGrid vertical={false} stroke="#e9edf2" strokeDasharray="3 5" />
              <XAxis dataKey="year" tick={{ fill: "#77869a", fontSize: 11 }} tickLine={false} axisLine={{ stroke: "#dfe5eb" }} interval="preserveStartEnd" minTickGap={10} />
              <YAxis yAxisId="revenue" tick={{ fill: "#77869a", fontSize: 11 }} tickLine={false} axisLine={false} tickFormatter={(value: number) => new Intl.NumberFormat("en-IN", { notation: "compact", maximumFractionDigits: 0 }).format(value)} />
              <YAxis yAxisId="profit" orientation="right" tick={{ fill: "#77869a", fontSize: 11 }} tickLine={false} axisLine={false} tickFormatter={(value: number) => new Intl.NumberFormat("en-IN", { notation: "compact", maximumFractionDigits: 0 }).format(value)} hide={typeof window !== "undefined" && window.innerWidth < 520} />
              <ReferenceLine yAxisId="profit" y={0} stroke="#abb6c2" />
              <Tooltip content={<MovementTooltip />} cursor={{ stroke: "#aab8c4", strokeDasharray: "4 4" }} />
              <Line yAxisId="revenue" type="linear" dataKey="revenue" name="Revenue" stroke="#2d6b85" strokeWidth={2.5} dot={{ r: 3.5, fill: "#2d6b85", strokeWidth: 0 }} activeDot={{ r: 6, stroke: "#fff", strokeWidth: 2 }} connectNulls={false} />
              <Line yAxisId="profit" type="linear" dataKey="profit" name="Profit" stroke="#28745f" strokeWidth={2.5} dot={{ r: 3.5, fill: "#28745f", strokeWidth: 0 }} activeDot={{ r: 6, stroke: "#fff", strokeWidth: 2 }} connectNulls={false} />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
        <div className="mt-1 flex items-center gap-2 border-t border-line px-2 pt-3 text-xs text-muted"><Info size={14} className="shrink-0" /><span>Tap or click a reported year to update the indicators. FY 2020–21 has no account filing.</span></div>
      </div>
      {selected && selectedAccount && <div className="mt-4 grid gap-3 sm:grid-cols-3">
        <Indicator title="Reported revenue" value={formatLakhs(selected.revenueInr)} context={`FY ${selected.financialYear} · ${selected.filingId}`}><ChangeLabel metric={selected} kind="revenue" /></Indicator>
        <Indicator title="Reported profit" value={formatLakhs(selected.profitInr)} context={`FY ${selected.financialYear} · ${selected.filingId}`}><ChangeLabel metric={selected} kind="profit" /></Indicator>
        <Indicator title="Calculated profit margin" value={selected.profitMarginPercent === null ? "Unavailable" : formatPercent(selected.profitMarginPercent, 2)} context={`Calculated from FY ${selected.financialYear} reported figures`}>{selectedAccount.isRevised ? <span className="text-xs font-medium text-accent">Uses revised filing {selectedAccount.id}</span> : <span className="text-xs text-muted">Profit ÷ revenue</span>}</Indicator>
      </div>}
      {unusual.length > 0 && <div className="mt-8" id="quality-movement">
        <div className="mb-3 flex items-center gap-2"><AlertTriangle size={17} className="text-[#a97427]" /><h3 className="text-sm font-semibold text-navy">Movements to verify</h3><span className="text-xs text-muted">Reported figures preserved as filed</span></div>
        <article className="rounded-xl border border-[#e9e0cb] bg-[#fcfbf7] p-4 sm:p-5">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#846a36]">FY 2022–23 to FY 2024–25 · reported figures</p>
          <h4 className="mt-1 text-sm font-semibold text-navy">A sharp fall is followed by a sharp rebound</h4>
          <p className="mt-2 max-w-3xl text-sm leading-6 text-muted">Reported revenue and profit both fall sharply from FY 2022–23 to FY 2023–24, then rebound sharply in FY 2024–25. Both movements require verification. The source data gives no explanation, so none is inferred.</p>
          <div className="mt-3 flex flex-wrap gap-2">{movementFilingIds.map((id) => <a key={id} href={anchorFor(id)} className="inline-flex items-center gap-1 rounded-md border border-[#e4dbc5] bg-white px-2.5 py-1.5 text-xs font-semibold text-navy hover:border-accent focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent">Filing {id}<ArrowRight size={12} /></a>)}</div>
        </article>
      </div>}
    </>}
  </section>;
}

function Indicator({ title, value, context, children }: { title: string; value: string; context: string; children: React.ReactNode }) {
  return <article className="rounded-xl border border-line bg-white p-4 sm:p-5"><p className="text-xs font-medium text-muted">{title}</p><p className="mt-2 text-xl font-semibold tracking-tight text-navy">{value}</p><p className="mt-1 text-xs text-muted">{context}</p><div className="mt-3 border-t border-line pt-3">{children}</div></article>;
}
