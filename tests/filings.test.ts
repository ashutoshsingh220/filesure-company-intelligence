import { afterEach, describe, expect, it, vi } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import source from "../public/data/filings.json";
import { normalizeAmount, profitMarginPercent } from "../src/data/normalize";
import { parseFilingDate } from "../src/data/parseDate";
import { analyzeDataset, calculateFinancialMetrics, selectHeadlineAccounts } from "../src/data/validate";
import { buildTimelineEvents } from "../src/features/timeline/timelineData";
import { loanChronologyExplanation } from "../src/features/timeline/timelineData";
import CompanyTimeline from "../src/features/timeline/CompanyTimeline";
import { CompanyName, CompanySummary, NoUsableFilings } from "../src/features/overview/CompanyOverview";
import InvalidRecordReview from "../src/features/overview/InvalidRecordReview";
import { loadFilings } from "../src/data/loadFilings";
import { growthPresentation } from "../src/features/financials/growthPresentation";
import FilingExplorer from "../src/features/filings/FilingExplorer";
import { EMPTY_FILING_FILTERS, filterFilingEvents, hasActiveFilingFilters } from "../src/features/filings/filterFilings";

afterEach(() => vi.unstubAllGlobals());

describe("actual filing dataset", () => {
  const result = analyzeDataset(source);
  it("accounts for all 19 source records and nine distinct Accounts filings", () => {
    expect(source.filings).toHaveLength(19);
    expect(result.filings.length + result.invalidRecords.length).toBe(source.filings.length);
    expect(result.filings.map((filing) => filing.raw)).toEqual(source.filings);
    expect(result.accounts).toHaveLength(10); // Raw Accounts objects, including both S1081 entries.
    expect(result.distinctAccountFilings).toHaveLength(9); // Duplicate S1081 counted once.
  });
  it("reports the exact filing-type counts from the supplied JSON", () => {
    expect(result.filingTypeCounts).toEqual({
      "Incorporation": 1,
      "Accounts": 10,
      "Annual return": 3,
      "Share allotment": 1,
      "Loan registered": 1,
      "Director left": 1,
      "Director joined": 1,
      "Loan repaid": 1,
    });
    expect(Object.values(result.filingTypeCounts).reduce((sum, count) => sum + count, 0)).toBe(19);
  });
  it("identifies both S1081 duplicates but selects that financial year once", () => {
    expect(result.filings.filter((f) => f.id === "S1081")).toHaveLength(2);
    expect(result.distinctAccountFilings.filter((f) => f.id === "S1081")).toHaveLength(1);
    expect(result.issues.some((issue) => issue.code === "duplicate_s1081")).toBe(true);
    expect(selectHeadlineAccounts(result.accounts).filter((a) => a.financialYear === "2018-19")).toHaveLength(1);
    expect(selectHeadlineAccounts(result.accounts)).toHaveLength(8);
  });
  it("selects revised S1171 for FY 2021-22 and retains S1166", () => {
    const selected = selectHeadlineAccounts(result.accounts).find((a) => a.financialYear === "2021-22");
    expect(selected?.id).toBe("S1171");
    expect(selected?.revenueInr).toBe(41_290_000);
    expect(selected?.profitInr).toBe(2_980_000);
    expect(result.accounts.some((a) => a.id === "S1166")).toBe(true);
  });
  it("selects the expected statement for every available financial year", () => {
    const selected = selectHeadlineAccounts(result.accounts);
    expect(selected.map((account) => [account.financialYear, account.id])).toEqual([
      ["2016-17", "S1014"], ["2017-18", "S1042"], ["2018-19", "S1081"], ["2019-20", "S1129"],
      ["2021-22", "S1171"], ["2022-23", "S1204"], ["2023-24", "S1239"], ["2024-25", "S1266"],
    ]);
    const expectedValues = [[1_840_000, -310_000], [9_640_000, 410_000], [21_470_000, 1_820_000], [19_830_000, -2_260_000], [41_290_000, 2_980_000], [63_800_000, 5_400_000], [891_000, 77_000], [112_460_000, 10_230_000]];
    selected.forEach((account, index) => {
      expect(account.revenueInr).toBeCloseTo(expectedValues[index][0], 6);
      expect(account.profitInr).toBeCloseTo(expectedValues[index][1], 6);
    });
  });
  it("keeps FY 2020-21 explicitly unavailable", () => {
    expect(result.unavailableFinancialYears).toContain("2020-21");
    expect(result.accounts.some((a) => a.financialYear === "2020-21")).toBe(false);
  });
  it("does not infer unavailable years for an empty dataset", () => {
    const empty = analyzeDataset({ company: "Empty company", filings: [] });
    expect(empty.filings).toHaveLength(0);
    expect(empty.accounts).toHaveLength(0);
    expect(empty.unavailableFinancialYears).toEqual([]);
    expect(empty.issues.some((issue) => issue.code === "missing_2020_21")).toBe(false);
    expect(renderToStaticMarkup(createElement(CompanySummary, { data: empty }))).toBe("");
    expect(renderToStaticMarkup(createElement(NoUsableFilings, { sourceCount: 0 }))).toContain("No filing records are available");
  });
  it("handles valid non-account records separately from an empty dataset", () => {
    const nonAccounts = analyzeDataset({ company: "Events only", filings: [{ id: "D1", form: "Director joined", filed: "2024-01-01", financial_year: null, name: "A Person" }] });
    expect(nonAccounts.filings).toHaveLength(1);
    expect(nonAccounts.accounts).toHaveLength(0);
    expect(nonAccounts.unavailableFinancialYears).toEqual([]);
    expect(renderToStaticMarkup(createElement(CompanySummary, { data: nonAccounts }))).toBe("");
    expect(renderToStaticMarkup(createElement(CompanyTimeline, { data: nonAccounts }))).toContain("Director appointment recorded");
  });
  it("flags unusual FY 2023-24 movement and loan chronology conflict", () => {
    expect(result.issues.some((issue) => issue.code === "unusual_revenue_movement" && issue.financialYear === "2023-24")).toBe(true);
    expect(result.issues.some((issue) => issue.code === "loan_chronology_conflict")).toBe(true);
  });
  it("explains the exact loan filing chronology without asserting actual loan-event order", () => {
    const explanation = loanChronologyExplanation(analyzeDataset(source).filings);
    expect(explanation).toContain("S1190 records 30 Jun 2019");
    expect(explanation).toContain("S1102 records 20 Jan 2020");
    expect(explanation).toContain("Sample Bank");
    expect(explanation).toContain("INR 12,000,000");
    expect(explanation).toContain("repayment date precedes the recorded registration date");
    expect(explanation).toContain("source records do not explain this inconsistency");
    expect(explanation).toContain("does not establish that the loan was actually repaid before it was registered");
    const events = buildTimelineEvents(analyzeDataset(source).filings, analyzeDataset(source).issues);
    expect(events.find((event) => event.filing.id === "S1190")?.relatedFilingAnchor).toBe("filing-S1102-8");
    expect(events.find((event) => event.filing.id === "S1102")?.relatedFilingAnchor).toBe("filing-S1190-14");
    const markup = renderToStaticMarkup(createElement(CompanyTimeline, { data: analyzeDataset(source) }));
    expect(markup).toContain("The loan repayment filing S1190 records 30 Jun 2019");
    expect(markup).toContain("View paired filing S1102");
    expect(markup).toContain("View paired filing S1190");
  });
  it("derives margins and only consecutive-year growth, leaving the missing-year boundary unavailable", () => {
    const metrics = result.financialMetrics;
    const byYear = (year: string) => metrics.find((item) => item.financialYear === year)!;
    expect(byYear("2016-17").profitMarginPercent).toBeCloseTo(-16.8478, 3);
    expect(byYear("2017-18").revenueGrowthPercent).toBeCloseTo(423.913, 2);
    expect(byYear("2017-18").profitGrowthPercent).toBeNull();
    expect(byYear("2017-18").profitChangeInr).toBe(720_000);
    expect(byYear("2018-19").profitGrowthPercent).toBeCloseTo(343.902, 2);
    expect(byYear("2019-20").profitGrowthPercent).toBeCloseTo(-224.176, 2);
    expect(byYear("2021-22").revenueGrowthPercent).toBeNull();
    expect(byYear("2022-23").revenueGrowthPercent).toBeCloseTo(54.516, 2);
    expect(byYear("2023-24").unusualRevenueMovement).toBe(true);
    expect(byYear("2024-25").unusualRevenueMovement).toBe(true);
  });
  it("retains large YoY percentages but gives unusual comparisons a warning treatment", () => {
    const latest = result.financialMetrics.find((metric) => metric.financialYear === "2024-25")!;
    const revenue = growthPresentation(latest, "revenue");
    const profit = growthPresentation(latest, "profit");
    expect(revenue.value).toBeCloseTo(12_521.77, 1);
    expect(profit.value).toBeCloseTo(13_185.71, 1);
    expect(revenue.tone).toBe("caution");
    expect(profit.tone).toBe("caution");
    expect(revenue.qualityAnchor).toBe("#quality-movement");
    expect(profit.explanation).toMatch(/flagged for an unusual movement and needs verification/);
  });
  it("builds a timeline event for every source filing and marks loan and revision context", () => {
    const events = buildTimelineEvents(result.filings, result.issues);
    expect(events).toHaveLength(19);
    const eventRecords = events.map((event) => JSON.stringify(event.filing.raw)).sort();
    const sourceRecords = source.filings.map((filing) => JSON.stringify(filing)).sort();
    expect(eventRecords).toEqual(sourceRecords);
    expect(events.map((event) => event.filing.filedDate)).toEqual([...events.map((event) => event.filing.filedDate)].sort());
    expect(events.filter((event) => event.filing.id === "S1081")).toHaveLength(2);
    expect(events.filter((event) => event.filing.id === "S1081").map((event) => event.duplicateLabel)).toEqual(["Duplicate entry 1 of 2", "Duplicate entry 2 of 2"]);
    expect(events.find((event) => event.filing.id === "S1190")?.alerts).toContain("loan_chronology_conflict");
    expect(events.find((event) => event.filing.id === "S1102")?.alerts).toContain("loan_chronology_conflict");
    expect(events.find((event) => event.filing.id === "S1166")?.description).toContain("Earlier FY 2021–22");
    expect(events.find((event) => event.filing.id === "S1171")?.description).toContain("used for FY 2021–22 headline calculations");
  });
  it("searches source IDs, filing types, years, dates, names, and lenders case-insensitively", () => {
    const events = buildTimelineEvents(result.filings, result.issues);
    const find = (query: string) => filterFilingEvents(events, { ...EMPTY_FILING_FILTERS, query });
    expect(find("S1001").map((event) => event.filing.id)).toEqual(["S1001"]);
    expect(find("annual return")).toHaveLength(3);
    expect(find("2022-23")).toHaveLength(2);
    expect(find("Arvind Rao").map((event) => event.filing.id)).toEqual(["S1001", "S1130"]);
    expect(find("Sample Bank").map((event) => event.filing.id)).toEqual(["S1190", "S1102"]);
    expect(find("30 Jun 2019").map((event) => event.filing.id)).toEqual(["S1190"]);
  });
  it("trims query spaces and combines query, type, and year filters", () => {
    const events = buildTimelineEvents(result.filings, result.issues);
    const matches = filterFilingEvents(events, { ...EMPTY_FILING_FILTERS, query: "  s1081  ", form: "Accounts", financialYear: "2018-19" });
    expect(matches).toHaveLength(2);
    expect(matches.map((event) => event.duplicateLabel)).toEqual(["Duplicate entry 1 of 2", "Duplicate entry 2 of 2"]);
  });
  it("combines date ranges, reports no matches, and restores all records when filters clear", () => {
    const events = buildTimelineEvents(result.filings, result.issues);
    const dateMatches = filterFilingEvents(events, { ...EMPTY_FILING_FILTERS, filedFrom: "2023-01-01", filedTo: "2024-12-31" });
    expect(dateMatches.map((event) => event.filing.id)).toEqual(["S1204", "S1205", "S1239"]);
    expect(filterFilingEvents(events, { ...EMPTY_FILING_FILTERS, query: "no-such-filing" })).toHaveLength(0);
    const active = { ...EMPTY_FILING_FILTERS, form: "Accounts" as const, financialYear: "2018-19" };
    expect(hasActiveFilingFilters(active)).toBe(true);
    expect(hasActiveFilingFilters(EMPTY_FILING_FILTERS)).toBe(false);
    expect(filterFilingEvents(events, EMPTY_FILING_FILTERS)).toHaveLength(19);
  });
  it("renders full source counts and keeps duplicates and revisions visible in filing results", () => {
    const markup = renderToStaticMarkup(createElement(FilingExplorer, { data: result }));
    expect(markup).toMatch(/>19<\/span> of 19 records/);
    expect(markup).toContain("Duplicate entry 1 of 2");
    expect(markup).toContain("Duplicate entry 2 of 2");
    expect(markup).toContain("Revised · used for headline figures");
    expect(markup).toContain("Earlier statement · retained for reference");
    expect(markup).toContain("Search filings");
    expect(markup).toContain("Filing date range");
  });
});

describe("normalization and dates", () => {
  it("converts rupees, lakhs, and crores to INR", () => {
    expect(normalizeAmount(12, "rupees").amountInr).toBe(12);
    expect(normalizeAmount(2.5, "lakhs").amountInr).toBe(250_000);
    expect(normalizeAmount(1.25, "crores").amountInr).toBe(12_500_000);
  });
  it("supports both source date formats and rejects impossible dates", () => {
    expect(parseFilingDate("2019-10-29")).toBe("2019-10-29");
    expect(parseFilingDate("29/10/2019")).toBe("2019-10-29");
    expect(parseFilingDate("31/02/2019")).toBeNull();
  });
  it("does not produce a margin for zero or invalid revenue", () => {
    expect(profitMarginPercent(0, 100)).toBeNull();
    expect(profitMarginPercent(Number.NaN, 100)).toBeNull();
    expect(profitMarginPercent(200, 10)).toBe(5);
  });
  it("does not invent growth across missing financial years", () => {
    const sourceAccounts = analyzeDataset(source).accounts;
    const metrics = calculateFinancialMetrics(sourceAccounts);
    expect(metrics.find((item) => item.financialYear === "2021-22")?.profitChangeInr).toBeNull();
  });
});

describe("malformed and unexpected records", () => {
  it("isolates bad records while retaining valid records", () => {
    const result = analyzeDataset({ company: "Test", filings: [
      { id: "OK1", form: "Annual return", filed: "2023-11-28", financial_year: "2022-23", shareholders: 5 },
      { id: "BAD1", form: "Accounts", filed: "not a date", financial_year: "2022-23", unit: "yen", revenue: "unknown", profit: null },
      "not a record",
      { id: "X", form: "Mystery", filed: "2024-01-01", financial_year: null },
      { id: "MISS", form: "Loan registered", filed: "2024-01-02", financial_year: null, lender: "Example" },
    ] });
    expect(result.filings).toHaveLength(1);
    expect(result.invalidRecords).toHaveLength(4);
    expect(result.invalidRecords.flatMap((record) => record.issues.map((issue) => issue.code))).toEqual(expect.arrayContaining(["invalid_date", "invalid_unit", "invalid_financial_value", "unsupported_form", "record_not_object", "missing_or_invalid_required_number"]));
  });
  it("reports an invalid dataset envelope without crashing record processing", () => {
    expect(() => analyzeDataset({ company: "Missing filings" })).toThrow(/filings array/);
  });
  it("retains invalid financial values and renders their ID, reason, and original source", () => {
    const result = analyzeDataset({ company: "Test", filings: [{ id: "BAD-ACCOUNT", form: "Accounts", filed: "not a date", financial_year: "2023-24", unit: "lakhs", revenue: null, profit: "unknown" }] });
    expect(result.invalidRecords).toHaveLength(1);
    expect(result.accounts).toHaveLength(0);
    const markup = renderToStaticMarkup(createElement(InvalidRecordReview, { data: result }));
    expect(markup).toContain("1 source record was excluded");
    expect(markup).toContain("1 invalid Accounts record was excluded from financial analysis");
    expect(markup).toContain("BAD-ACCOUNT");
    expect(markup).toContain("Filing date is missing, invalid, or uses an unsupported format.");
    expect(markup).toContain("&quot;revenue&quot;: null");
    const longSource = analyzeDataset({ company: "Test", filings: [{ id: "LONG-INVALID", form: "Accounts", filed: "bad", financial_year: "2023-24", unit: "lakhs", revenue: null, profit: 0, note: "X".repeat(500) }] });
    const longMarkup = renderToStaticMarkup(createElement(InvalidRecordReview, { data: longSource }));
    expect(longMarkup).toContain("whitespace-pre-wrap break-all");
    expect(longMarkup).toContain("X".repeat(500));
  });
  it("surfaces missing-file and malformed-JSON errors from the loader", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false, status: 404 }));
    await expect(loadFilings("/missing.json")).rejects.toThrow("HTTP 404");
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true, json: () => Promise.reject(new SyntaxError("bad syntax")) }));
    await expect(loadFilings("/malformed.json")).rejects.toThrow("not valid JSON");
  });
  it("wraps long company names and filing descriptions in rendered components", () => {
    const long = "X".repeat(500);
    const companyMarkup = renderToStaticMarkup(createElement(CompanyName, { name: long }));
    expect(companyMarkup).toContain("overflow-wrap:anywhere");
    expect(companyMarkup).toContain(long);
    const data = analyzeDataset({ company: "Long text", filings: [{ id: "LONG", form: "Director joined", filed: "2024-01-01", financial_year: null, name: long }] });
    const timelineMarkup = renderToStaticMarkup(createElement(CompanyTimeline, { data }));
    expect(timelineMarkup).toContain("overflow-wrap:anywhere");
    expect(timelineMarkup).toContain(long);
  });
});
