import { useMemo, useState } from "react";
import { AlertTriangle, Building2, ChevronDown, CircleDollarSign, FileText, UsersRound } from "lucide-react";
import type { DatasetResult } from "../../types/filing";
import { formatDate } from "../../utils/format";
import { buildTimelineEvents } from "./timelineData";

const icons = { company: Building2, finance: CircleDollarSign, ownership: FileText, people: UsersRound, filing: FileText } as const;

export default function CompanyTimeline({ data }: { data: DatasetResult }) {
  const events = useMemo(() => buildTimelineEvents(data.filings, data.issues), [data]);
  const [openId, setOpenId] = useState<string | null>(null);
  if (!events.length) return <section id="company-timeline" className="pt-16"><h2 className="text-2xl font-semibold text-navy">Company timeline</h2><p className="mt-3 text-sm text-muted">No valid filing events are available.</p></section>;

  return <section id="company-timeline" className="scroll-mt-8 pt-16 sm:pt-20">
    <div className="border-b border-line pb-6">
      <p className="text-xs font-semibold uppercase tracking-[.14em] text-accent">Company history</p>
      <h2 className="mt-2 text-2xl font-semibold tracking-tight text-navy sm:text-3xl">The events behind the filings</h2>
      <p className="mt-2 max-w-2xl break-words text-sm leading-6 text-muted [overflow-wrap:anywhere]">A chronological view of the records provided. Each milestone links the plain-language summary to its source filing.</p>
    </div>
    <ol className="relative mt-7 space-y-3 before:absolute before:bottom-5 before:left-[19px] before:top-5 before:w-px before:bg-line sm:space-y-4">
      {events.map((event) => {
        const Icon = icons[event.category];
        const open = openId === event.anchorId;
        const conflict = event.alerts.includes("loan_chronology_conflict");
        const duplicate = event.alerts.includes("duplicate_s1081");
        const revised = event.filing.id === "S1171";
        const earlier = event.filing.id === "S1166";
        return <li key={event.anchorId} id={event.anchorId} className="relative pl-12 sm:pl-[58px]">
          <span className={`absolute left-0 top-4 grid size-10 place-items-center rounded-full border bg-white ${conflict ? "border-[#e8d8b3] text-[#9a762d]" : "border-line text-accent"}`}><Icon size={17} strokeWidth={1.8} /></span>
          <article className={`min-w-0 rounded-xl border bg-white transition-colors ${conflict ? "border-[#e8d8b3]" : "border-line"}`}>
            <div className="p-4 sm:p-5">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted"><time dateTime={event.filing.filedDate} className="font-medium text-ink">{formatDate(event.filing.filedDate)}</time>{event.filing.financialYear && <><span aria-hidden="true">·</span><span>FY {event.filing.financialYear}</span></>}<span className="ml-auto rounded-full bg-[#f3f6f8] px-2 py-1 font-semibold text-[#586b7e]">{event.filing.form}</span></div>
              <div className="mt-3 flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                <div className="min-w-0 max-w-2xl"><h3 className="break-words text-base font-semibold text-navy [overflow-wrap:anywhere]">{event.title}</h3><p className="mt-1.5 break-words text-sm leading-6 text-muted [overflow-wrap:anywhere]">{event.description}</p></div>
                <button type="button" aria-expanded={open} aria-controls={open ? `${event.anchorId}-detail` : undefined} onClick={() => setOpenId(open ? null : event.anchorId)} className="inline-flex w-fit shrink-0 items-center gap-1.5 rounded-md border border-line px-3 py-2 text-xs font-semibold text-navy hover:border-[#b8c6d0] focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent">Filing {event.filing.id}<ChevronDown size={14} className={`transition-transform ${open ? "rotate-180" : ""}`} /></button>
              </div>
              {(conflict || duplicate || revised || earlier) && <div className="mt-3 flex flex-wrap gap-2">
                {conflict && <div className="w-full rounded-lg border border-[#e9e0cb] bg-[#fcfbf7] p-3 text-xs leading-5 text-[#6c5932]"><p className="flex items-center gap-1.5 font-semibold"><AlertTriangle size={13} />Loan filing date inconsistency</p><p className="mt-1.5 break-words [overflow-wrap:anywhere]">{event.loanChronologyExplanation}</p>{event.relatedFilingId && event.relatedFilingAnchor && <a href={`#${event.relatedFilingAnchor}`} className="mt-2 inline-flex rounded underline underline-offset-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent">View paired filing {event.relatedFilingId}</a>}</div>}
                {duplicate && <span className="inline-flex items-center gap-1.5 rounded-md bg-[#f3f6f8] px-2.5 py-1.5 text-xs font-medium text-[#52677a]">{event.duplicateLabel} · retained in raw filings</span>}
                {revised && <span className="rounded-md bg-[#eef6f2] px-2.5 py-1.5 text-xs font-semibold text-accent">Revised · used for headline figures</span>}
                {earlier && <span className="rounded-md bg-[#f3f6f8] px-2.5 py-1.5 text-xs font-medium text-[#52677a]">Earlier statement · retained for reference</span>}
              </div>}
              {open && <div id={`${event.anchorId}-detail`} className="mt-4 border-t border-line pt-4">
                <div className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-muted"><FileText size={14} /> Original filing record</div>
                <dl className="mb-3 grid grid-cols-2 gap-x-3 gap-y-2 text-xs sm:grid-cols-4"><div><dt className="text-muted">Filing ID</dt><dd className="mt-0.5 break-all font-semibold text-ink">{event.filing.id}</dd></div><div><dt className="text-muted">Date as filed</dt><dd className="mt-0.5 break-words font-semibold text-ink">{event.filing.filed}</dd></div><div><dt className="text-muted">Financial year</dt><dd className="mt-0.5 break-words font-semibold text-ink">{event.filing.financialYear ?? "Unavailable"}</dd></div><div><dt className="text-muted">Record type</dt><dd className="mt-0.5 break-words font-semibold text-ink">{event.filing.form}</dd></div></dl>
                <pre className="max-h-64 overflow-auto whitespace-pre-wrap break-all rounded-lg bg-[#f6f8fa] p-3 text-[11px] leading-5 text-[#435368]">{JSON.stringify(event.filing.raw, null, 2)}</pre>
              </div>}
            </div>
          </article>
        </li>;
      })}
    </ol>
  </section>;
}
