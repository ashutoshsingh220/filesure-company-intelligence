import type { DatasetResult, InvalidFiling } from "../../types/filing";

function retainedValue(raw: unknown): string {
  try { return JSON.stringify(raw, null, 2) ?? String(raw); }
  catch { return String(raw); }
}

function recordId(raw: unknown): string | null {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) return null;
  const id = (raw as Record<string, unknown>).id;
  return typeof id === "string" && id.trim() ? id : null;
}

function isAccount(raw: unknown): boolean {
  return typeof raw === "object" && raw !== null && !Array.isArray(raw) && (raw as Record<string, unknown>).form === "Accounts";
}

function InvalidRecordItem({ record }: { record: InvalidFiling }) {
  const id = recordId(record.raw);
  const rawObject = typeof record.raw === "object" && record.raw !== null && !Array.isArray(record.raw) ? record.raw as Record<string, unknown> : null;
  const form = rawObject && typeof rawObject.form === "string" ? rawObject.form : null;
  return <details className="rounded-lg border border-line bg-white p-3 open:bg-[#fcfdfe]">
    <summary className="cursor-pointer break-words text-sm font-semibold text-navy focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent [overflow-wrap:anywhere]">Source record {record.index + 1}{id ? ` · ${id}` : " · ID unavailable"}{form ? ` · ${form}` : ""}</summary>
    <div className="mt-3 border-t border-line pt-3">
      <h4 className="text-xs font-semibold uppercase tracking-wide text-[#805f28]">Why it was excluded</h4>
      <ul className="mt-2 list-disc space-y-1 pl-5 text-sm leading-5 text-muted">{record.issues.map((issue, index) => <li key={`${issue.code}-${index}`} className="break-words [overflow-wrap:anywhere]">{issue.message}</li>)}</ul>
      <h4 className="mt-4 text-xs font-semibold uppercase tracking-wide text-muted">Original information retained</h4>
      <pre className="mt-2 max-h-64 overflow-auto whitespace-pre-wrap break-all rounded-lg bg-[#f6f8fa] p-3 text-[11px] leading-5 text-[#435368]">{retainedValue(record.raw)}</pre>
    </div>
  </details>;
}

export default function InvalidRecordReview({ data }: { data: DatasetResult }) {
  if (data.invalidRecords.length === 0) return null;
  const invalidAccounts = data.invalidRecords.filter((record) => isAccount(record.raw)).length;
  return <section className="mt-8 rounded-xl border border-[#e9e0cb] bg-[#fcfbf7] p-4 sm:p-5" aria-labelledby="invalid-records-heading">
    <h2 id="invalid-records-heading" className="text-sm font-semibold text-navy">Records requiring review</h2>
    <p className="mt-1 break-words text-sm leading-6 text-muted [overflow-wrap:anywhere]">{data.invalidRecords.length} source record{data.invalidRecords.length === 1 ? " was" : "s were"} excluded from the validated timeline. {invalidAccounts} invalid Accounts record{invalidAccounts === 1 ? " was" : "s were"} excluded from financial analysis. The original values and validation messages are retained below.</p>
    <div className="mt-3 space-y-2">{data.invalidRecords.map((record) => <InvalidRecordItem key={record.index} record={record} />)}</div>
  </section>;
}
