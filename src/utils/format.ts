export function formatInr(value: number, maximumFractionDigits = 2): string {
  return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits }).format(value);
}

export function formatLakhs(valueInr: number, maximumFractionDigits = 2): string {
  const value = valueInr / 100_000;
  return `${new Intl.NumberFormat("en-IN", { maximumFractionDigits }).format(value)} lakh${Math.abs(value) === 1 ? "" : "s"}`;
}

export function formatPercent(value: number, digits = 1): string {
  return `${value > 0 ? "+" : ""}${new Intl.NumberFormat("en-IN", { maximumFractionDigits: digits, minimumFractionDigits: digits }).format(value)}%`;
}

export function formatDate(value: string): string {
  const date = new Date(`${value}T00:00:00Z`);
  return new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(date);
}
