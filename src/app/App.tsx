import { useEffect, useState } from "react";
import { Building2, CircleAlert, ShieldCheck } from "lucide-react";
import { loadFilings } from "../data/loadFilings";
import type { DatasetResult } from "../types/filing";
import FinancialStory from "../features/financials/FinancialStory";
import CompanyTimeline from "../features/timeline/CompanyTimeline";
import { CompanyName, CompanySummary, NoUsableFilings } from "../features/overview/CompanyOverview";
import InvalidRecordReview from "../features/overview/InvalidRecordReview";
import FilingExplorer from "../features/filings/FilingExplorer";

type LoadState = { status: "loading" } | { status: "error"; message: string } | { status: "ready"; data: DatasetResult };

export default function App() {
  const [state, setState] = useState<LoadState>({ status: "loading" });
  useEffect(() => { loadFilings().then((data) => setState({ status: "ready", data })).catch((error: unknown) => setState({ status: "error", message: error instanceof Error ? error.message : "An unexpected error occurred." })); }, []);

  return <main className="min-h-screen bg-paper text-ink">
    <header className="border-b border-line bg-white/80">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-5 sm:px-8">
        <a href="#overview" className="flex items-center gap-3" aria-label="FileSure company overview">
          <span className="grid size-10 place-items-center rounded-xl bg-navy text-white"><Building2 size={19} strokeWidth={1.8} /></span>
          <span><span className="block text-sm font-semibold tracking-tight text-navy">FileSure</span><span className="block text-[11px] tracking-wide text-muted">COMPANY INTELLIGENCE</span></span>
        </a>
        <span className="hidden text-xs font-medium text-muted sm:block">COMPANY PROFILE <span className="px-2 text-line">/</span> INDIA</span>
      </div>
    </header>
    <div className="mx-auto max-w-6xl px-5 pb-16 pt-9 sm:px-8 sm:pt-14" id="overview">
      <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[.13em] text-accent"><span className="size-1.5 rounded-full bg-accent" /> Company overview</div>
      <div className="mt-5 max-w-3xl">
        {state.status === "ready" ? <CompanyName name={state.data.company} /> : <h1 className="break-words text-3xl font-semibold leading-tight tracking-[-.035em] text-navy [overflow-wrap:anywhere] sm:text-5xl">{state.status === "loading" ? "Loading company data…" : "Company data unavailable"}</h1>}
        <p className="mt-4 max-w-2xl text-base leading-7 text-muted sm:text-lg">A clear view of the company’s filings, financial history and key changes over time.</p>
      </div>
      <div className="mt-8 flex max-w-4xl items-start gap-3 rounded-xl border border-[#e8e2d4] bg-[#faf8f3] px-4 py-3.5 sm:px-5">
        <ShieldCheck className="mt-0.5 shrink-0 text-[#8a6b2a]" size={18} />
        <p className="text-sm leading-6 text-[#635a47]"><span className="font-semibold text-[#51462f]">Fictional sample data.</span> The company and all figures in this profile are made up and do not represent verified business information.</p>
      </div>
      {state.status === "ready" && <CompanySummary data={state.data} />}
      {state.status === "loading" && <section className="mt-12 max-w-4xl" aria-label="Loading company filings"><div className="h-5 w-48 animate-pulse rounded bg-[#e9edf2]" /><div className="mt-4 h-24 animate-pulse rounded-2xl border border-line bg-white" /><p className="mt-3 text-xs text-muted">Loading filing records…</p></section>}
      {state.status === "error" && <section role="alert" className="mt-12 flex max-w-4xl gap-3 rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-900"><CircleAlert className="shrink-0" size={19} /><div><h2 className="font-semibold">Company data could not be loaded</h2><p className="mt-1 text-red-800">{state.message}</p><p className="mt-2 text-red-800">Check that <code className="rounded bg-white px-1">public/data/filings.json</code> is available, then refresh this page.</p></div></section>}
      {state.status === "ready" && <>
        <InvalidRecordReview data={state.data} />
        {state.data.filings.length === 0 ? <NoUsableFilings sourceCount={state.data.filings.length + state.data.invalidRecords.length} /> : <>
          <FinancialStory data={state.data} />
          <FilingExplorer data={state.data} />
          <CompanyTimeline data={state.data} />
        </>}
        <div className="mt-10 border-t border-line pt-4 text-xs text-muted">{state.data.filings.length} source records · {state.data.accounts.length} Accounts records, including duplicate and revised filings</div>
      </>}
      <footer className="mt-14 border-t border-line pt-5 text-xs text-muted">FileSure <span className="px-1.5">·</span> Company records, made understandable</footer>
    </div>
  </main>;
}
