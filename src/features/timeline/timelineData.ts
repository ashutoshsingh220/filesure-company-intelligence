import type { DataQualityIssue, FilingRecord } from "../../types/filing";
import { formatDate } from "../../utils/format";

export interface TimelineEvent {
  filing: FilingRecord;
  anchorId: string;
  title: string;
  description: string;
  category: "company" | "finance" | "ownership" | "people" | "filing";
  alerts: string[];
  duplicateLabel?: string;
  relatedFilingId?: string;
  relatedFilingAnchor?: string;
  loanChronologyExplanation?: string;
}

function amount(raw: Record<string, unknown>, field: string): string | null {
  const value = raw[field];
  return typeof value === "number" ? new Intl.NumberFormat("en-IN").format(value) : null;
}

export function loanChronologyExplanation(filings: FilingRecord[]): string | null {
  const repayment = filings.find((filing) => filing.form === "Loan repaid");
  const registration = filings.find((filing) => filing.form === "Loan registered");
  if (!repayment || !registration) return null;
  const repaymentAmount = repayment.raw.amount_inr;
  const registrationAmount = registration.raw.amount_inr;
  const sameAmount = typeof repaymentAmount === "number" && repaymentAmount === registrationAmount;
  const amountText = sameAmount ? `the same amount of INR ${new Intl.NumberFormat("en-US").format(repaymentAmount)}` : `INR ${typeof repaymentAmount === "number" ? new Intl.NumberFormat("en-US").format(repaymentAmount) : "unavailable"} in the repayment record and INR ${typeof registrationAmount === "number" ? new Intl.NumberFormat("en-US").format(registrationAmount) : "unavailable"} in the registration record`;
  const sameLender = typeof repayment.raw.lender === "string" && repayment.raw.lender === registration.raw.lender;
  const lenderText = sameLender ? `Both list ${repayment.raw.lender}` : `The repayment lists ${String(repayment.raw.lender ?? "an unavailable lender")} and registration lists ${String(registration.raw.lender ?? "an unavailable lender")}`;
  return `The loan repayment filing ${repayment.id} records ${formatDate(repayment.filedDate)}. The loan registration filing ${registration.id} records ${formatDate(registration.filedDate)}. ${lenderText} and ${amountText}. The recorded repayment date precedes the recorded registration date. The supplied source records do not explain this inconsistency. This is a chronology conflict in the filing records and does not establish that the loan was actually repaid before it was registered.`;
}

export function buildTimelineEvents(filings: FilingRecord[], issues: DataQualityIssue[]): TimelineEvent[] {
  const duplicateCount = filings.filter((filing) => filing.id === "S1081").length;
  let duplicateOrdinal = 0;
  const loanIssue = issues.find((issue) => issue.code === "loan_chronology_conflict");
  const loanExplanation = loanChronologyExplanation(filings);
  return filings.map((filing, index) => {
    const raw = filing.raw;
    let title: string = filing.form;
    let description = "A filing was recorded.";
    let category: TimelineEvent["category"] = "filing";
    switch (filing.form) {
      case "Incorporation":
        title = "Company incorporated"; category = "company";
        description = amount(raw, "capital_inr") ? `Incorporation record lists stated capital of ${amount(raw, "capital_inr")} INR.` : "An incorporation filing is recorded.";
        break;
      case "Share allotment":
        title = "Shares allotted"; category = "ownership";
        description = `${amount(raw, "shares") ?? "Unavailable"} shares recorded${amount(raw, "raised_inr") ? `, with ${amount(raw, "raised_inr")} INR raised` : ""}.`;
        break;
      case "Director left":
        title = "Director departure recorded"; category = "people";
        description = `${String(raw.name ?? "Director name unavailable")} is listed as leaving.`;
        break;
      case "Director joined":
        title = "Director appointment recorded"; category = "people";
        description = `${String(raw.name ?? "Director name unavailable")} is listed as joining.`;
        break;
      case "Loan registered":
        title = "Loan registered"; category = "finance";
        description = `${String(raw.lender ?? "Lender unavailable")} is listed with a registered amount of ${amount(raw, "amount_inr") ?? "unavailable"} INR.`;
        break;
      case "Loan repaid":
        title = "Loan repayment recorded"; category = "finance";
        description = `${String(raw.lender ?? "Lender unavailable")} is listed with a repayment amount of ${amount(raw, "amount_inr") ?? "unavailable"} INR.`;
        break;
      case "Annual return":
        title = "Annual return filed"; category = "ownership";
        description = `The annual return records ${amount(raw, "shareholders") ?? "an unavailable number of"} shareholder${raw.shareholders === 1 ? "" : "s"}.`;
        break;
      case "Accounts":
        title = filing.financialYear ? `Accounts filed for FY ${filing.financialYear}` : "Accounts filed"; category = "finance";
        description = filing.id === "S1171" ? "Revised statement. This filing is used for FY 2021–22 headline calculations; the earlier S1166 filing remains available below." : filing.id === "S1166" ? "Earlier FY 2021–22 statement, retained for comparison; revised S1171 is used for headline calculations." : `Revenue and profit were reported in ${String(raw.unit ?? "an unavailable unit")}.`;
        break;
    }
    const alerts = issues.filter((issue) => issue.filingIds?.includes(filing.id)).map((issue) => issue.code);
    const duplicateLabel = filing.id === "S1081" ? `Duplicate entry ${++duplicateOrdinal} of ${duplicateCount}` : undefined;
    const relatedFilingId = alerts.includes("loan_chronology_conflict") ? loanIssue?.filingIds?.find((id) => id !== filing.id) : undefined;
    const relatedIndex = relatedFilingId ? filings.findIndex((item) => item.id === relatedFilingId) : -1;
    return { filing, anchorId: `filing-${filing.id}-${index}`, title, description, category, alerts, duplicateLabel, relatedFilingId, relatedFilingAnchor: relatedIndex >= 0 ? `filing-${relatedFilingId}-${relatedIndex}` : undefined, loanChronologyExplanation: alerts.includes("loan_chronology_conflict") ? loanExplanation ?? undefined : undefined };
  }).sort((a, b) => a.filing.filedDate.localeCompare(b.filing.filedDate) || a.filing.id.localeCompare(b.filing.id));
}
