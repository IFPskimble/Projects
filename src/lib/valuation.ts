import { err, ok, type Result } from "./result";

export const VALUATION_NOTE =
  "Educational model only. This is not a business appraisal, not a fairness opinion, and not a conclusion of value.";

export const RANGE_NOTE =
  "A real valuation reconciles methods. It does not average them. This chart only shows the illustrative range.";

export type EarningsBasis = "sde" | "ebitda";

export interface AddBack {
  label: string;
  amount: number;
}

export interface MultipleInput {
  baseEarnings: number;
  addBacks: readonly AddBack[];
  lowMultiple: number;
  baseMultiple: number;
  highMultiple: number;
}

export interface MultipleResult {
  adjusted: number;
  low: number;
  base: number;
  high: number;
}

export interface DcfYear {
  year: number;
  cashFlow: number;
  presentValue: number;
}

export interface DcfResult {
  pvCashFlows: number;
  terminalValue: number;
  pvTerminal: number;
  enterpriseValue: number;
  equityValue: number;
  years: DcfYear[];
}

export interface DcfInput {
  cashFlows: readonly number[];
  discountRate: number;
  terminal: { method: "gordon"; growth: number } | { method: "exitMultiple"; multiple: number };
  netDebt: number;
}

export interface DcfFormInput {
  yearOneCashFlow: number;
  growthPercent: number;
  years: number;
  discountPercent: number;
  terminalMethod: "gordon" | "exitMultiple";
  terminalGrowthPercent: number;
  exitMultiple: number;
  netDebt: number;
}

export interface NavLine {
  label: string;
  book: number;
  adjustment: number;
}

export interface NavResult {
  totalAssets: number;
  totalLiabilities: number;
  nav: number;
}

export interface ValueRange {
  label: string;
  low: number;
  high: number;
  base?: number;
}

export const SAMPLE_SDE_ADD_BACKS: readonly AddBack[] = [
  { label: "Owner pay above a market replacement salary", amount: 40_000 },
  { label: "Personal auto and travel run through the business", amount: 8_500 },
  { label: "One-time legal expense", amount: 6_000 },
  { label: "Depreciation", amount: 22_000 },
  { label: "Interest expense", amount: 11_000 },
];

export const SAMPLE_EBITDA_ADD_BACKS: readonly AddBack[] = [
  { label: "Owner pay above a market replacement salary", amount: 15_000 },
  { label: "Personal auto and travel run through the business", amount: 8_500 },
  { label: "One-time legal expense", amount: 6_000 },
];

export const SAMPLE_MULTIPLE: MultipleInput & { basis: EarningsBasis; ebitdaBase: number } = {
  basis: "sde",
  baseEarnings: 180_000,
  ebitdaBase: 210_000,
  addBacks: SAMPLE_SDE_ADD_BACKS,
  lowMultiple: 2.5,
  baseMultiple: 3.25,
  highMultiple: 4,
};

export const SAMPLE_DCF: DcfFormInput = {
  yearOneCashFlow: 140_000,
  growthPercent: 3,
  years: 5,
  discountPercent: 18,
  terminalMethod: "gordon",
  terminalGrowthPercent: 2,
  exitMultiple: 8,
  netDebt: 80_000,
};

export const SAMPLE_ASSETS: readonly NavLine[] = [
  { label: "Cash", book: 40_000, adjustment: 0 },
  { label: "Accounts receivable", book: 75_000, adjustment: -5_000 },
  { label: "Inventory", book: 60_000, adjustment: -10_000 },
  { label: "Fixed assets", book: 180_000, adjustment: -30_000 },
  { label: "Other assets", book: 10_000, adjustment: 0 },
];

export const SAMPLE_LIABILITIES: readonly NavLine[] = [
  { label: "Accounts payable", book: 45_000, adjustment: 0 },
  { label: "Debt", book: 120_000, adjustment: 0 },
  { label: "Other liabilities", book: 8_000, adjustment: 0 },
];

export function adjustedEarnings(base: number, addBacks: readonly AddBack[]): number {
  return base + addBacks.reduce((sum, item) => sum + item.amount, 0);
}

export function multipleValuation(input: MultipleInput): Result<MultipleResult> {
  if (!Number.isFinite(input.baseEarnings)) return err("Enter a base earnings amount.");
  if (Math.abs(input.baseEarnings) > 1e12) return err("Base earnings are too large for this illustration.");
  for (const item of input.addBacks) {
    if (!item.label.trim()) return err("Each add-back needs a label.");
    if (!Number.isFinite(item.amount)) return err("Each add-back needs a numeric amount. Use a negative number for a subtraction.");
  }
  for (const multiple of [input.lowMultiple, input.baseMultiple, input.highMultiple]) {
    if (!Number.isFinite(multiple) || multiple < 0 || multiple > 100) return err("Multiples must be between 0 and 100.");
  }
  const adjusted = adjustedEarnings(input.baseEarnings, input.addBacks);
  return ok({
    adjusted,
    low: adjusted * input.lowMultiple,
    base: adjusted * input.baseMultiple,
    high: adjusted * input.highMultiple,
  });
}

export function projectCashFlows(yearOne: number, growth: number, years: number): number[] {
  const flows: number[] = [];
  let cashFlow = yearOne;
  for (let index = 0; index < years; index += 1) {
    flows.push(cashFlow);
    cashFlow *= 1 + growth;
  }
  return flows;
}

export function presentValue(amount: number, rate: number, year: number): number {
  return amount / (1 + rate) ** year;
}

export function valueDcf(input: DcfInput): Result<DcfResult> {
  const { cashFlows, discountRate, terminal, netDebt } = input;
  if (cashFlows.length < 1 || cashFlows.length > 15) return err("Use between 1 and 15 explicit forecast years.");
  if (cashFlows.some((cashFlow) => !Number.isFinite(cashFlow))) return err("Each cash flow must be a number.");
  if (!Number.isFinite(discountRate) || discountRate <= 0 || discountRate > 1) {
    return err("Discount rate must be greater than zero and no more than 100%.");
  }
  if (!Number.isFinite(netDebt)) return err("Net debt must be a number.");

  const years: DcfYear[] = cashFlows.map((cashFlow, index) => {
    const year = index + 1;
    return { year, cashFlow, presentValue: presentValue(cashFlow, discountRate, year) };
  });
  const pvCashFlows = years.reduce((sum, row) => sum + row.presentValue, 0);
  const last = cashFlows[cashFlows.length - 1];
  let terminalValue: number;
  if (terminal.method === "gordon") {
    if (!Number.isFinite(terminal.growth)) return err("Terminal growth must be a number.");
    if (terminal.growth >= discountRate) return err("Terminal growth must be lower than the discount rate.");
    terminalValue = (last * (1 + terminal.growth)) / (discountRate - terminal.growth);
  } else {
    if (!Number.isFinite(terminal.multiple) || terminal.multiple < 0) return err("Exit multiple cannot be negative.");
    terminalValue = last * terminal.multiple;
  }
  const pvTerminal = presentValue(terminalValue, discountRate, cashFlows.length);
  const enterpriseValue = pvCashFlows + pvTerminal;
  return ok({
    pvCashFlows,
    terminalValue,
    pvTerminal,
    enterpriseValue,
    equityValue: enterpriseValue - netDebt,
    years,
  });
}

export function valueDcfFromForm(input: DcfFormInput): Result<DcfResult> {
  if (!Number.isInteger(input.years) || input.years < 1 || input.years > 15) {
    return err("Forecast years must be a whole number from 1 to 15.");
  }
  if (!Number.isFinite(input.yearOneCashFlow)) return err("Enter year-1 free cash flow.");
  if (!Number.isFinite(input.growthPercent) || input.growthPercent < -50 || input.growthPercent > 50) {
    return err("Annual growth must be between -50% and 50%.");
  }
  if (!Number.isFinite(input.discountPercent) || input.discountPercent <= 0 || input.discountPercent > 100) {
    return err("Discount rate must be greater than zero and no more than 100%.");
  }
  if (!Number.isFinite(input.netDebt)) return err("Net debt must be a number. Use a negative number for net cash.");
  const flows = projectCashFlows(input.yearOneCashFlow, input.growthPercent / 100, input.years);
  if (input.terminalMethod === "gordon") {
    if (!Number.isFinite(input.terminalGrowthPercent)) return err("Terminal growth must be a number.");
    return valueDcf({
      cashFlows: flows,
      discountRate: input.discountPercent / 100,
      terminal: { method: "gordon", growth: input.terminalGrowthPercent / 100 },
      netDebt: input.netDebt,
    });
  }
  if (!Number.isFinite(input.exitMultiple) || input.exitMultiple < 0) return err("Exit multiple cannot be negative.");
  return valueDcf({
    cashFlows: flows,
    discountRate: input.discountPercent / 100,
    terminal: { method: "exitMultiple", multiple: input.exitMultiple },
    netDebt: input.netDebt,
  });
}

export function dcfEquityRange(input: DcfFormInput): Result<{ low: number; high: number; base: number }> {
  const base = valueDcfFromForm(input);
  if (!base.ok) return base;
  const scenarios: DcfFormInput[] =
    input.terminalMethod === "gordon"
      ? [
          { ...input, discountPercent: input.discountPercent + 1, terminalGrowthPercent: input.terminalGrowthPercent - 0.5 },
          {
            ...input,
            discountPercent: Math.max(0.1, input.discountPercent - 1),
            terminalGrowthPercent: input.terminalGrowthPercent + 0.5,
          },
        ]
      : [
          { ...input, discountPercent: input.discountPercent + 1, exitMultiple: Math.max(0, input.exitMultiple - 1) },
          { ...input, discountPercent: Math.max(0.1, input.discountPercent - 1), exitMultiple: input.exitMultiple + 1 },
        ];
  const values = [base.value.equityValue];
  for (const scenario of scenarios) {
    const result = valueDcfFromForm(scenario);
    if (result.ok) values.push(result.value.equityValue);
  }
  return ok({ low: Math.min(...values), high: Math.max(...values), base: base.value.equityValue });
}

export function lineFair(line: NavLine): number {
  return line.book + line.adjustment;
}

export function netAssetValue(assets: readonly NavLine[], liabilities: readonly NavLine[]): Result<NavResult> {
  const lines = [...assets, ...liabilities];
  if (lines.length === 0) return err("Add at least one asset or liability line.");
  for (const line of lines) {
    if (!line.label.trim()) return err("Each line needs a label.");
    if (!Number.isFinite(line.book) || !Number.isFinite(line.adjustment)) {
      return err("Each line needs a book amount and a numeric fair-value adjustment.");
    }
  }
  const totalAssets = assets.reduce((sum, line) => sum + lineFair(line), 0);
  const totalLiabilities = liabilities.reduce((sum, line) => sum + lineFair(line), 0);
  return ok({ totalAssets, totalLiabilities, nav: totalAssets - totalLiabilities });
}

export function normalizeRange(low: number, high: number): { low: number; high: number } {
  return low <= high ? { low, high } : { low: high, high: low };
}

export function axisBounds(ranges: readonly { low: number; high: number }[]): { min: number; max: number } {
  if (ranges.length === 0) return { min: 0, max: 1 };
  const values = ranges.flatMap((range) => [range.low, range.high]);
  let min = Math.min(...values);
  let max = Math.max(...values);
  if (!Number.isFinite(min) || !Number.isFinite(max)) return { min: 0, max: 1 };
  if (min === max) {
    const pad = Math.abs(min) * 0.08 || 1;
    return { min: min - pad, max: max + pad };
  }
  const pad = (max - min) * 0.08;
  return { min: min - pad, max: max + pad };
}

export function barGeometry(
  low: number,
  high: number,
  axisMin: number,
  axisMax: number,
): { leftPct: number; widthPct: number } {
  const span = axisMax - axisMin;
  if (span === 0) return { leftPct: 0, widthPct: 100 };
  return {
    leftPct: ((low - axisMin) / span) * 100,
    widthPct: Math.max(0, ((high - low) / span) * 100),
  };
}
