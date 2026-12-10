const usd = (digits: number) =>
  new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });

const grouped = (digits: number) =>
  new Intl.NumberFormat("en-US", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });

export function parseNumber(raw: string): number | null {
  const trimmed = raw.trim().replace(/[$,%\s]/g, "").replace(/,/g, "");
  if (trimmed === "" || trimmed === "-" || trimmed === "." || trimmed === "-." || trimmed === "+") {
    return null;
  }
  const value = Number(trimmed);
  return Number.isFinite(value) ? value : null;
}

export function roundCents(value: number): number {
  if (!Number.isFinite(value)) return value;
  return Math.round(value * 100) / 100;
}

export function money(value: number, digits = 0): string {
  if (!Number.isFinite(value)) return "—";
  return usd(digits).format(value);
}

export function number(value: number, digits = 2): string {
  if (!Number.isFinite(value)) return "—";
  return grouped(digits).format(value);
}

export function flexibleNumber(value: number): string {
  if (!Number.isFinite(value)) return "—";
  const digits = Math.abs(value - Math.round(value)) < 1e-6 ? 0 : 2;
  return number(value, digits);
}

export function multiple(value: number, digits = 2): string {
  if (!Number.isFinite(value)) return "—";
  return `${number(value, digits)}×`;
}

export function signedPercent(value: number, digits = 1): string {
  if (!Number.isFinite(value)) return "—";
  const formatted = number(value, digits);
  return value > 0 ? `+${formatted}%` : `${formatted}%`;
}
