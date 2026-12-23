import { analyzeDataset } from "./validate";
import type { DatasetResult } from "../types/filing";

export async function loadFilings(url = "/data/filings.json"): Promise<DatasetResult> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Could not load filing data (HTTP ${response.status}).`);
  let input: unknown;
  try { input = await response.json(); }
  catch { throw new Error("Filing data is not valid JSON."); }
  return analyzeDataset(input);
}
