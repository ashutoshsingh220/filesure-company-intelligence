import type { FinancialUnit, NormalizedAmount } from "../types/filing";

export const UNIT_TO_INR: Readonly<Record<FinancialUnit, number>> = {
  rupees: 1,
  lakhs: 100_000,
  crores: 10_000_000,
};

export function normalizeAmount(amount: number, unit: FinancialUnit): NormalizedAmount {
  if (!Number.isFinite(amount)) throw new TypeError("Financial amount must be a finite number");
  return { originalAmount: amount, originalUnit: unit, amountInr: amount * UNIT_TO_INR[unit] };
}

export function profitMarginPercent(revenueInr: number, profitInr: number): number | null {
  if (!Number.isFinite(revenueInr) || !Number.isFinite(profitInr) || revenueInr === 0) return null;
  return (profitInr / revenueInr) * 100;
}
