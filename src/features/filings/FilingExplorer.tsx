import { useMemo, useState } from "react";
import { FileSearch2, RotateCcw, Search, SlidersHorizontal } from "lucide-react";
import type { DatasetResult, FilingForm } from "../../types/filing";
import { formatDate } from "../../utils/format";
import { buildTimelineEvents } from "../timeline/timelineData";
import { EMPTY_FILING_FILTERS, filterFilingEvents, hasActiveFilingFilters } from "./filterFilings";

export default function FilingExplorer({ data }: { data: DatasetResult }) {
  const events = useMemo(() => buildTimelineEvents(data.filings, data.issues), [data]);
  const [filters, setFilters] = useState(EMPTY_FILING_FILTERS);
  const results = useMemo(() => filterFilingEvents(events, filters), [events, filters]);
  const forms = [...new Set(events.map((event) => event.filing.form))].sort();
  const years = [...new Set(events.map((event) => event.filing.financialYear).filter((year): year is string => year !== null))].sort();
  const update = <K extends keyof typeof filters>(key: K, value: (typeof filters)[K]) => setFilters((current) => ({ ...current, [key]: value }));

  return <section id="filing-records" className="scroll-mt-8 pt-16 sm:pt-20">
    <div className="flex flex-col justify-between gap-4 border-b border-line pb-6 lg:flex-row lg:items-end">
      <div><p className="text-xs font-semibold uppercase tracking-[.14em] text-accent">Source records</p><h2 className="mt-2 flex items-center gap-2 text-2xl font-semibold tracking-tight text-navy sm:text-3xl"><FileSearch2 size={23} className="shrink-0 text-accent" />Filing records</h2><p className="mt-2 max-w-2xl break-words text-sm leading-6 text-muted [overflow-wrap:anywhere]">Search the original filings by ID, type, year, date, people, lenders, and source details. Duplicate and revised filings remain included.</p></div>
      <p className="shrink-0 text-sm font-medium text-muted" aria-live="polite"><span className="font-semibold text-navy">{results.length}</span> of {events.length} records</p>
    </div>

    <div className="mt-5 rounded-xl border border-line bg-white p-4 sm:p-5">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(250px,1.8fr)_minmax(150px,1fr)_minmax(150px,1fr)_minmax(240px,1.3fr)_auto] lg:items-end">
        <label className="block min-w-0 sm:col-span-2 lg:col-span-1"><span className="mb-1.5 block text-xs font-semibold text-muted">Search filings</span><span className="flex items-center gap-2 rounded-lg border border-line bg-white px-3 focus-within:border-[#9aabb9] focus-within:ring-2 focus-within:ring-[#dfe9ee]"><Search size={16} className="shrink-0 text-muted" /><input type="search" value={filters.query} onChange={(event) => update("query", event.target.value)} placeholder="ID, name, description…" className="min-w-0 flex-1 py-2.5 text-sm text-ink outline-none placeholder:text-[#96a2b0]" /></span></label>
        <label className="block"><span className="mb-1.5 block text-xs font-semibold text-muted">Filing type</span><select value={filters.form} onChange={(event) => update("form", event.target.value as FilingForm | "all")} className="w-full rounded-lg border border-line bg-white px-3 py-2.5 text-sm text-navy outline-offset-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent"><option value="all">All filing types</option>{forms.map((form) => <option key={form} value={form}>{form}</option>)}</select></label>
        <label className="block"><span className="mb-1.5 block text-xs font-semibold text-muted">Financial year</span><select value={filters.financialYear} onChange={(event) => update("financialYear", event.target.value)} className="w-full rounded-lg border border-line bg-white px-3 py-2.5 text-sm text-navy outline-offset-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent"><option value="all">All years</option>{years.map((year) => <option key={year} value={year}>FY {year}</option>)}<option value="none">No financial year</option></select></label>
        <fieldset className="min-w-0"><legend className="mb-1.5 text-xs font-semibold text-muted">Filing date range</legend><div className="grid grid-cols-2 gap-2"><label className="min-w-0"><span className="mb-1 block text-[10px] font-medium text-muted">From</span><input type="date" value={filters.filedFrom} onChange={(event) => update("filedFrom", event.target.value)} aria-label="Filed from" className="w-full min-w-0 rounded-lg border border-line bg-white px-2 py-2.5 text-xs text-navy outline-offset-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent sm:px-3 sm:text-sm" /></label><label className="min-w-0"><span className="mb-1 block text-[10px] font-medium text-muted">To</span><input type="date" value={filters.filedTo} onChange={(event) => update("filedTo", event.target.value)} aria-label="Filed to" className="w-full min-w-0 rounded-lg border border-line bg-white px-2 py-2.5 text-xs text-navy outline-offset-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent sm:px-3 sm:text-sm" /></label></div></fieldset>
        <button type="button" onClick={() => setFilters({ ...EMPTY_FILING_FILTERS })} disabled={!hasActiveFilingFilters(filters)} className="inline-flex w-fit items-center justify-center gap-2 rounded-lg border border-line px-3 py-2.5 text-sm font-semibold text-navy hover:border-[#b8c6d0] disabled:cursor-not-allowed disabled:opacity-45 focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent"><RotateCcw size={15} />Reset</button>
      </div>
      <p className="mt-3 flex items-center gap-1.5 text-xs text-muted"><SlidersHorizontal size={13} />Combine search, type, year, and date range filters.</p>
    </div>

    {results.length === 0 ? <div className="mt-4 rounded-xl border border-dashed border-line bg-white p-6 text-center" role="status"><h3 className="font-semibold text-navy">No filings match those filters</h3><p className="mt-1 text-sm text-muted">Try another term or reset the filters to see all {events.length} source records.</p></div> : <ol className="mt-4 space-y-2.5">
      {results.map((event) => {
        const revised = event.filing.form === "Accounts" && typeof event.filing.raw.note === "string" && /revised/i.test(event.filing.raw.note);
        return <li key={event.anchorId} id={`${event.anchorId}-result`} className="min-w-0 rounded-xl border border-line bg-white p-4 sm:p-5">
          <div className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted"><time dateTime={event.filing.filedDate} className="font-medium text-ink">{formatDate(event.filing.filedDate)}</time>{event.filing.financialYear && <><span aria-hidden="true">·</span><span>FY {event.filing.financialYear}</span></>}<span className="rounded-full bg-[#f3f6f8] px-2 py-1 font-semibold text-[#586b7e]">{event.filing.form}</span></div>
              <h3 className="mt-2 break-words text-base font-semibold text-navy [overflow-wrap:anywhere]">{event.title}</h3>
              <p className="mt-1 break-words text-sm leading-6 text-muted [overflow-wrap:anywhere]">{event.description}</p>
              {(event.duplicateLabel || revised || event.filing.id === "S1166") && <div className="mt-2 flex flex-wrap gap-2">{event.duplicateLabel && <span className="rounded-md bg-[#f3f6f8] px-2.5 py-1.5 text-xs font-medium text-[#52677a]">{event.duplicateLabel}</span>}{revised && <span className="rounded-md bg-[#eef6f2] px-2.5 py-1.5 text-xs font-semibold text-accent">Revised · used for headline figures</span>}{event.filing.id === "S1166" && <span className="rounded-md bg-[#f3f6f8] px-2.5 py-1.5 text-xs font-medium text-[#52677a]">Earlier statement · retained for reference</span>}</div>}
            </div>
            <details className="w-fit max-w-full shrink-0 sm:max-w-xs">
              <summary className="cursor-pointer list-none rounded-md border border-line px-3 py-2 text-xs font-semibold text-navy hover:border-[#b8c6d0] focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent">Filing {event.filing.id} · details</summary>
              <div className="mt-3 rounded-lg border border-line bg-[#fcfdfe] p-3 sm:min-w-72">
                <dl className="grid grid-cols-2 gap-x-3 gap-y-2 text-xs"><div><dt className="text-muted">Filing ID</dt><dd className="mt-0.5 break-all font-semibold text-ink">{event.filing.id}</dd></div><div><dt className="text-muted">Date as filed</dt><dd className="mt-0.5 break-words font-semibold text-ink">{event.filing.filed}</dd></div><div><dt className="text-muted">Financial year</dt><dd className="mt-0.5 break-words font-semibold text-ink">{event.filing.financialYear ?? "Unavailable"}</dd></div><div><dt className="text-muted">Record type</dt><dd className="mt-0.5 break-words font-semibold text-ink">{event.filing.form}</dd></div></dl>
                <pre className="mt-3 max-h-64 overflow-auto whitespace-pre-wrap break-all rounded-md bg-[#f3f6f8] p-3 text-[11px] leading-5 text-[#435368]">{JSON.stringify(event.filing.raw, null, 2)}</pre>
              </div>
            </details>
          </div>
        </li>;
      })}
    </ol>}
  </section>;
}
