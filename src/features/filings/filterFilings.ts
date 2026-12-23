import type { FilingForm } from "../../types/filing";
import type { TimelineEvent } from "../timeline/timelineData";
import { formatDate } from "../../utils/format";

export interface FilingFilters {
  query: string;
  form: FilingForm | "all";
  financialYear: string | "all" | "none";
  filedFrom: string;
  filedTo: string;
}

export const EMPTY_FILING_FILTERS: FilingFilters = {
  query: "",
  form: "all",
  financialYear: "all",
  filedFrom: "",
  filedTo: "",
};

export function hasActiveFilingFilters(filters: FilingFilters): boolean {
  return filters.query.trim().length > 0 || filters.form !== "all" || filters.financialYear !== "all" || filters.filedFrom !== "" || filters.filedTo !== "";
}

export function filterFilingEvents(events: TimelineEvent[], filters: FilingFilters): TimelineEvent[] {
  const query = filters.query.trim().toLocaleLowerCase();
  return events.filter((event) => {
    if (filters.form !== "all" && event.filing.form !== filters.form) return false;
    if (filters.financialYear === "none" && event.filing.financialYear !== null) return false;
    if (filters.financialYear !== "all" && filters.financialYear !== "none" && event.filing.financialYear !== filters.financialYear) return false;
    if (filters.filedFrom && event.filing.filedDate < filters.filedFrom) return false;
    if (filters.filedTo && event.filing.filedDate > filters.filedTo) return false;
    if (!query) return true;
    const searchable = [
      event.filing.id,
      event.filing.form,
      event.filing.filed,
      event.filing.filedDate,
      formatDate(event.filing.filedDate),
      event.filing.financialYear ?? "",
      event.title,
      event.description,
      event.duplicateLabel ?? "",
      JSON.stringify(event.filing.raw),
    ].join(" ").toLocaleLowerCase();
    return searchable.includes(query);
  });
}
