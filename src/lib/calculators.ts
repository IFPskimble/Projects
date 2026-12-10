import { roundCents } from "./format";
import { err, ok, type Result } from "./result";

export const LEASE_ASSUMPTIONS = [
  "The hold period is in whole years. Loan payments are monthly and summed by year.",
  "The loan is fully amortized over its term. If the hold ends first, the remaining balance is repaid then.",
  "Depreciation is straight-line to zero book value. It is not a tax-code MACRS schedule.",
  "Interest, maintenance, and depreciation reduce tax at the rate you enter. Principal does not.",
  "Selling the asset taxes the difference between salvage and remaining book value. A book loss creates a tax benefit in this simplified model.",
  "Lease payments, upfront lease costs, and lease maintenance are treated as deductible. A purchase option is a non-deductible end cost, not a new depreciable asset.",
  "Cash flows are discounted at the after-tax annual discount rate you enter.",
  "The comparison ignores sales tax, deposits, residual guarantees, and operating-versus-finance lease accounting.",
] as const;

export const SBA_NOTE =
  "Illustrative fee schedule for teaching. It is not the current SBA fee notice and not a guaranty approval.";

export const SBA_SMALL_LOAN_MAX = 150_000;
export const SBA_GUARANTY_SMALL = 0.85;
export const SBA_GUARANTY_LARGE = 0.75;
export const SBA_SHORT_TERM_MONTHS = 12;
export const SBA_SHORT_TERM_FEE_RATE = 0.0025;
export const SBA_FEE_TIERS = [
  { upTo: 150_000, rate: 0.02, label: "First $150,000 guaranteed" },
  { upTo: 700_000, rate: 0.03, label: "Next guaranteed dollars through $700,000" },
  { upTo: 1_000_000, rate: 0.035, label: "Next guaranteed dollars through $1,000,000" },
  { upTo: Number.POSITIVE_INFINITY, rate: 0.0375, label: "Guaranteed dollars above $1,000,000" },
] as const;

export interface AmortizationInput {
  principal: number;
  annualRatePercent: number;
  amortizationMonths: number;
  interestOnlyMonths: number;
  maturityMonths: number;
}

export interface AmortizationRow {
  month: number;
  payment: number;
  interest: number;
  principal: number;
  balloon: number;
  balance: number;
  phase: "interest-only" | "amortizing";
}

export interface AmortizationResult {
  interestOnlyPayment: number;
  amortizingPayment: number;
  balloon: number;
  totalInterest: number;
  totalPrincipal: number;
  totalPaid: number;
  rows: AmortizationRow[];
}

export interface DscrInput {
  cashFlow: number;
  targetDscr: number;
  existingAnnualDebtService: number;
  annualRatePercent: number;
  amortizationMonths: number;
  proposedLoan?: number | null;
}

export interface DscrProposed {
  loan: number;
  annualDebtService: number;
  totalAnnualDebtService: number;
  dscr: number | null;
  meetsTarget: boolean;
}

export interface DscrResult {
  maxNewAnnualDebtService: number;
  maxLoan: number;
  maxMonthlyPayment: number;
  annualDebtServicePerDollar: number;
  proposed?: DscrProposed;
}

export interface BreakEvenInput {
  price: number;
  variableCost: number;
  fixedCosts: number;
  targetProfit: number;
  expectedUnits?: number | null;
}

export interface BreakEvenExpected {
  units: number;
  revenue: number;
  profit: number;
  marginOfSafetyUnits: number;
  marginOfSafetyRevenue: number;
  marginOfSafetyRatio: number | null;
}

export interface BreakEvenResult {
  contributionPerUnit: number;
  contributionRatio: number;
  breakEvenUnits: number;
  breakEvenRevenue: number;
  unitsForTarget: number;
  revenueForTarget: number;
  expected?: BreakEvenExpected;
}

export interface CashCycleInput {
  revenue: number;
  cogs: number;
  inventory: number;
  receivables: number;
  payables: number;
  days?: number;
}

export interface CashCycleResult {
  days: number;
  dso: number;
  dio: number;
  dpo: number;
  cashConversionCycle: number;
  netWorkingCapital: number;
  nwcToRevenue: number;
}

export interface SbaInput {
  proceeds: number;
  annualRatePercent: number;
  termMonths: number;
  financeFee: boolean;
}

export interface SbaResult {
  proceeds: number;
  guaranteeRate: number;
  guaranteedAmount: number;
  fee: number;
  noteAmount: number;
  feeFinanced: boolean;
  monthlyPayment: number;
  totalPaid: number;
  totalInterest: number;
  termMonths: number;
  aboveTypicalProgramMax: boolean;
}

export interface LeaseVsBuyInput {
  years: number;
  discountRatePercent: number;
  taxRatePercent: number;
  assetCost: number;
  downPayment: number;
  loanRatePercent: number;
  loanTermYears: number;
  depreciationYears: number;
  salvageValue: number;
  buyMaintenance: number;
  annualLeasePayment: number;
  leaseUpfront: number;
  leaseMaintenance: number;
  leasePurchaseOption: number;
}

export interface LeaseYear {
  year: number;
  buyCashFlow: number;
  leaseCashFlow: number;
  interest: number;
  principal: number;
  depreciation: number;
  bookValue: number;
}

export interface LeaseVsBuyResult {
  loanAmount: number;
  monthlyLoanPayment: number;
  buyNpv: number;
  leaseNpv: number;
  buyEac: number;
  leaseEac: number;
  preferred: "buy" | "lease" | "tie";
  npvAdvantage: number;
  yearsDetail: LeaseYear[];
}

export const SAMPLE_AMORTIZATION: AmortizationInput = {
  principal: 250_000,
  annualRatePercent: 7.5,
  amortizationMonths: 120,
  interestOnlyMonths: 6,
  maturityMonths: 84,
};

export const SAMPLE_DSCR: DscrInput = {
  cashFlow: 180_000,
  targetDscr: 1.25,
  existingAnnualDebtService: 0,
  annualRatePercent: 8,
  amortizationMonths: 120,
  proposedLoan: 500_000,
};

export const SAMPLE_BREAK_EVEN: BreakEvenInput = {
  price: 120,
  variableCost: 72,
  fixedCosts: 180_000,
  targetProfit: 60_000,
  expectedUnits: 5_000,
};

export const SAMPLE_CASH_CYCLE: CashCycleInput = {
  revenue: 1_200_000,
  cogs: 720_000,
  inventory: 90_000,
  receivables: 100_000,
  payables: 60_000,
};

export const SAMPLE_SBA: SbaInput = {
  proceeds: 250_000,
  annualRatePercent: 10.5,
  termMonths: 120,
  financeFee: true,
};

export const SAMPLE_LEASE: LeaseVsBuyInput = {
  years: 5,
  discountRatePercent: 8,
  taxRatePercent: 25,
  assetCost: 50_000,
  downPayment: 10_000,
  loanRatePercent: 7,
  loanTermYears: 5,
  depreciationYears: 5,
  salvageValue: 15_000,
  buyMaintenance: 1_000,
  annualLeasePayment: 11_000,
  leaseUpfront: 1_000,
  leaseMaintenance: 0,
  leasePurchaseOption: 0,
};

function finite(value: number): boolean {
  return Number.isFinite(value);
}

function whole(value: number, min: number, max: number): boolean {
  return Number.isInteger(value) && value >= min && value <= max;
}

export function levelPayment(principal: number, annualRatePercent: number, months: number): number {
  if (!finite(principal) || !finite(annualRatePercent) || !Number.isInteger(months) || months <= 0) {
    throw new Error("Invalid level-payment inputs.");
  }
  if (principal === 0) return 0;
  const monthlyRate = annualRatePercent / 100 / 12;
  if (Math.abs(monthlyRate) < 1e-15) return principal / months;
  const growth = (1 + monthlyRate) ** months;
  return (principal * monthlyRate * growth) / (growth - 1);
}

export function annualDebtService(principal: number, annualRatePercent: number, amortizationMonths: number): number {
  return levelPayment(principal, annualRatePercent, amortizationMonths) * 12;
}

export function amortization(input: AmortizationInput): Result<AmortizationResult> {
  const { principal, annualRatePercent, amortizationMonths, interestOnlyMonths, maturityMonths } = input;
  if (!finite(principal) || principal <= 0) return err("Principal must be greater than zero.");
  if (principal > 1e12) return err("Principal is too large for this illustration.");
  if (!finite(annualRatePercent) || annualRatePercent < 0 || annualRatePercent > 100) {
    return err("Enter an annual interest rate from 0% to 100%.");
  }
  if (!whole(amortizationMonths, 1, 600)) return err("Amortization term must be a whole number of months from 1 to 600.");
  if (!whole(interestOnlyMonths, 0, 599)) return err("Interest-only period must be zero or a whole number of months.");
  if (!whole(maturityMonths, 1, 600)) return err("Maturity must be a whole number of months.");
  if (interestOnlyMonths >= maturityMonths) return err("Interest-only period must be shorter than maturity.");
  if (interestOnlyMonths >= amortizationMonths) return err("Interest-only period must be shorter than the amortization term.");
  if (maturityMonths > amortizationMonths) return err("Maturity cannot be longer than the amortization term.");

  const balanceStart = roundCents(principal);
  const monthlyRate = annualRatePercent / 100 / 12;
  const amortizingMonths = amortizationMonths - interestOnlyMonths;
  const amortizingPayment = roundCents(levelPayment(balanceStart, annualRatePercent, amortizingMonths));
  const interestOnlyPayment = interestOnlyMonths > 0 ? roundCents(balanceStart * monthlyRate) : 0;
  const rows: AmortizationRow[] = [];
  let balance = balanceStart;

  for (let month = 1; month <= maturityMonths; month += 1) {
    const interest = roundCents(balance * monthlyRate);
    const isIo = month <= interestOnlyMonths;
    const isLast = month === maturityMonths;
    const payOff = isLast && maturityMonths === amortizationMonths && !isIo;
    let payment: number;
    let principalPaid: number;
    let balloon = 0;

    if (isIo) {
      payment = interest;
      principalPaid = 0;
    } else if (payOff) {
      principalPaid = balance;
      payment = roundCents(interest + principalPaid);
    } else {
      payment = amortizingPayment;
      principalPaid = roundCents(payment - interest);
      if (principalPaid < 0) {
        return err("Scheduled payment does not cover interest. Use a longer amortization or a lower rate.");
      }
      if (principalPaid > balance) {
        principalPaid = balance;
        payment = roundCents(interest + principalPaid);
      }
    }

    balance = roundCents(balance - principalPaid);
    if (isLast && !payOff && balance > 0) {
      balloon = balance;
      balance = 0;
    }

    rows.push({
      month,
      payment,
      interest,
      principal: principalPaid,
      balloon,
      balance,
      phase: isIo ? "interest-only" : "amortizing",
    });
  }

  const totalInterest = roundCents(rows.reduce((sum, row) => sum + row.interest, 0));
  const totalPrincipal = roundCents(rows.reduce((sum, row) => sum + row.principal + row.balloon, 0));
  const totalPaid = roundCents(rows.reduce((sum, row) => sum + row.payment + row.balloon, 0));
  const balloon = rows.length > 0 ? rows[rows.length - 1].balloon : 0;

  return ok({
    interestOnlyPayment,
    amortizingPayment,
    balloon,
    totalInterest,
    totalPrincipal,
    totalPaid,
    rows,
  });
}

export function sizeDebt(input: DscrInput): Result<DscrResult> {
  const { cashFlow, targetDscr, existingAnnualDebtService, annualRatePercent, amortizationMonths } = input;
  if (!finite(cashFlow) || cashFlow < 0) return err("Cash flow available for debt service cannot be negative.");
  if (!finite(targetDscr) || targetDscr <= 0 || targetDscr > 20) return err("Target DSCR must be greater than zero and no more than 20.");
  if (!finite(existingAnnualDebtService) || existingAnnualDebtService < 0) {
    return err("Existing annual debt service cannot be negative.");
  }
  if (!finite(annualRatePercent) || annualRatePercent < 0 || annualRatePercent > 100) {
    return err("Enter an annual interest rate from 0% to 100%.");
  }
  if (!whole(amortizationMonths, 1, 600)) return err("Amortization term must be a whole number of months from 1 to 600.");

  const maxNewAnnualDebtService = Math.max(0, cashFlow / targetDscr - existingAnnualDebtService);
  const annualDebtServicePerDollar = annualDebtService(1, annualRatePercent, amortizationMonths);
  const maxLoan = annualDebtServicePerDollar === 0 ? 0 : maxNewAnnualDebtService / annualDebtServicePerDollar;
  const maxMonthlyPayment = levelPayment(maxLoan, annualRatePercent, amortizationMonths);
  const result: DscrResult = {
    maxNewAnnualDebtService,
    maxLoan,
    maxMonthlyPayment,
    annualDebtServicePerDollar,
  };

  if (input.proposedLoan != null) {
    if (!finite(input.proposedLoan) || input.proposedLoan < 0) return err("Proposed loan cannot be negative.");
    const proposedAnnual = annualDebtService(input.proposedLoan, annualRatePercent, amortizationMonths);
    const totalAnnualDebtService = proposedAnnual + existingAnnualDebtService;
    const dscr = totalAnnualDebtService === 0 ? null : cashFlow / totalAnnualDebtService;
    result.proposed = {
      loan: input.proposedLoan,
      annualDebtService: proposedAnnual,
      totalAnnualDebtService,
      dscr,
      meetsTarget: dscr === null ? true : dscr + 1e-9 >= targetDscr,
    };
  }

  return ok(result);
}

export function breakEvenNarrative(result: BreakEvenResult): string {
  if (!result.expected) {
    return `Sales must reach ${result.breakEvenUnits.toFixed(2)} units to cover fixed costs.`;
  }
  if (result.expected.profit < 0) return "Expected unit sales are below break-even, so this illustration shows a loss.";
  if (Math.abs(result.expected.profit) < 1e-6) return "Expected unit sales sit on the break-even point.";
  const ratio = result.expected.marginOfSafetyRatio;
  if (ratio === null) return "Expected unit sales cover fixed costs.";
  return `Expected sales clear break-even with a margin of safety of ${(ratio * 100).toFixed(1)}% of units.`;
}

export function breakEven(input: BreakEvenInput): Result<BreakEvenResult> {
  const { price, variableCost, fixedCosts, targetProfit } = input;
  if (!finite(price) || price <= 0) return err("Price must be greater than zero.");
  if (!finite(variableCost) || variableCost < 0) return err("Variable cost cannot be negative.");
  if (variableCost >= price) return err("Variable cost must be below price so contribution margin is positive.");
  if (!finite(fixedCosts) || fixedCosts < 0) return err("Fixed costs cannot be negative.");
  if (!finite(targetProfit) || targetProfit < 0) return err("Target profit cannot be negative.");

  const contributionPerUnit = price - variableCost;
  const contributionRatio = contributionPerUnit / price;
  const result: BreakEvenResult = {
    contributionPerUnit,
    contributionRatio,
    breakEvenUnits: fixedCosts / contributionPerUnit,
    breakEvenRevenue: (fixedCosts / contributionPerUnit) * price,
    unitsForTarget: (fixedCosts + targetProfit) / contributionPerUnit,
    revenueForTarget: ((fixedCosts + targetProfit) / contributionPerUnit) * price,
  };

  if (input.expectedUnits != null) {
    if (!finite(input.expectedUnits) || input.expectedUnits < 0) return err("Expected unit sales cannot be negative.");
    const revenue = input.expectedUnits * price;
    const profit = contributionPerUnit * input.expectedUnits - fixedCosts;
    const marginOfSafetyUnits = input.expectedUnits - result.breakEvenUnits;
    result.expected = {
      units: input.expectedUnits,
      revenue,
      profit,
      marginOfSafetyUnits,
      marginOfSafetyRevenue: marginOfSafetyUnits * price,
      marginOfSafetyRatio: input.expectedUnits === 0 ? null : marginOfSafetyUnits / input.expectedUnits,
    };
  }

  return ok(result);
}

export function cashCycleNarrative(cycleDays: number): string {
  if (!Number.isFinite(cycleDays)) return "The cash cycle could not be measured.";
  if (cycleDays < 0) {
    return `The cycle is negative (${cycleDays.toFixed(1)} days), so payables more than cover inventory and receivables. In this snapshot, suppliers are financing the operating cycle.`;
  }
  if (cycleDays < 30) return `Cash is tied up for about ${cycleDays.toFixed(1)} days. That is a short cycle.`;
  return `Cash is tied up for about ${cycleDays.toFixed(1)} days between paying suppliers and collecting from customers.`;
}

export function cashConversion(input: CashCycleInput): Result<CashCycleResult> {
  const days = input.days ?? 365;
  if (!finite(input.revenue) || input.revenue <= 0) return err("Revenue must be greater than zero.");
  if (!finite(input.cogs) || input.cogs <= 0) return err("COGS must be greater than zero to measure inventory and payable days.");
  if (!finite(input.inventory) || input.inventory < 0) return err("Inventory cannot be negative.");
  if (!finite(input.receivables) || input.receivables < 0) return err("Receivables cannot be negative.");
  if (!finite(input.payables) || input.payables < 0) return err("Payables cannot be negative.");
  if (!finite(days) || days <= 0 || days > 366) return err("Day count must be between 1 and 366.");

  const dso = (input.receivables / input.revenue) * days;
  const dio = (input.inventory / input.cogs) * days;
  const dpo = (input.payables / input.cogs) * days;
  const netWorkingCapital = input.receivables + input.inventory - input.payables;
  return ok({
    days,
    dso,
    dio,
    dpo,
    cashConversionCycle: dso + dio - dpo,
    netWorkingCapital,
    nwcToRevenue: netWorkingCapital / input.revenue,
  });
}

export function guaranteeRate(noteAmount: number): number {
  return noteAmount <= SBA_SMALL_LOAN_MAX ? SBA_GUARANTY_SMALL : SBA_GUARANTY_LARGE;
}

export function guaranteedAmount(noteAmount: number): number {
  return noteAmount * guaranteeRate(noteAmount);
}

export function upfrontGuaranteeFee(guaranteed: number, termMonths: number): number {
  if (guaranteed <= 0) return 0;
  if (termMonths <= SBA_SHORT_TERM_MONTHS) return guaranteed * SBA_SHORT_TERM_FEE_RATE;
  let remaining = guaranteed;
  let lower = 0;
  let fee = 0;
  for (const tier of SBA_FEE_TIERS) {
    const width = Math.max(0, Math.min(remaining, tier.upTo - lower));
    fee += width * tier.rate;
    remaining -= width;
    lower = tier.upTo;
    if (remaining <= 1e-8) break;
  }
  return fee;
}

export function feeForNote(noteAmount: number, termMonths: number): number {
  return upfrontGuaranteeFee(guaranteedAmount(noteAmount), termMonths);
}

export function solveFinancedNote(proceeds: number, termMonths: number): { note: number; fee: number } {
  let low = proceeds;
  let high = proceeds / 0.95 + 1_000;
  for (let step = 0; step < 80; step += 1) {
    const mid = (low + high) / 2;
    const net = mid - feeForNote(mid, termMonths);
    if (net < proceeds) low = mid;
    else high = mid;
  }
  const note = high;
  return { note, fee: feeForNote(note, termMonths) };
}

export function sbaEstimate(input: SbaInput): Result<SbaResult> {
  if (!finite(input.proceeds) || input.proceeds <= 0) return err("Proceeds must be greater than zero.");
  if (input.proceeds > 1e12) return err("Proceeds are too large for this illustration.");
  if (!finite(input.annualRatePercent) || input.annualRatePercent < 0 || input.annualRatePercent > 100) {
    return err("Enter an annual interest rate from 0% to 100%.");
  }
  if (!whole(input.termMonths, 1, 600)) return err("Term must be a whole number of months from 1 to 600.");

  const solved = input.financeFee
    ? solveFinancedNote(input.proceeds, input.termMonths)
    : { note: input.proceeds, fee: feeForNote(input.proceeds, input.termMonths) };
  const noteAmount = solved.note;
  const fee = solved.fee;
  const monthlyPayment = levelPayment(noteAmount, input.annualRatePercent, input.termMonths);
  const totalPaid = monthlyPayment * input.termMonths;
  return ok({
    proceeds: input.proceeds,
    guaranteeRate: guaranteeRate(noteAmount),
    guaranteedAmount: guaranteedAmount(noteAmount),
    fee,
    noteAmount,
    feeFinanced: input.financeFee,
    monthlyPayment,
    totalPaid,
    totalInterest: totalPaid - noteAmount,
    termMonths: input.termMonths,
    aboveTypicalProgramMax: noteAmount > 5_000_000,
  });
}

export function annuityFactor(rate: number, periods: number): number {
  if (periods <= 0) return 0;
  if (Math.abs(rate) < 1e-15) return periods;
  return (1 - (1 + rate) ** -periods) / rate;
}

export function netPresentValue(rate: number, cashFlows: readonly number[]): number {
  return cashFlows.reduce((sum, cashFlow, period) => sum + cashFlow / (1 + rate) ** period, 0);
}

export function equivalentAnnualCost(npv: number, rate: number, years: number): number {
  const factor = annuityFactor(rate, years);
  if (factor === 0) return 0;
  return -npv / factor;
}

function bookValue(assetCost: number, depreciationYears: number, year: number): number {
  const taken = Math.min(Math.max(year, 0), depreciationYears);
  const book = assetCost - (assetCost / depreciationYears) * taken;
  return Math.abs(book) < 1e-6 ? 0 : book;
}

function debtByYear(
  loanAmount: number,
  annualRatePercent: number,
  loanTermYears: number,
  holdYears: number,
): Result<{ payment: number; interest: number; principal: number }[]> {
  const buckets = Array.from({ length: holdYears }, () => ({ payment: 0, interest: 0, principal: 0 }));
  if (loanAmount <= 0) return ok(buckets);
  const loanMonths = loanTermYears * 12;
  const schedule = amortization({
    principal: loanAmount,
    annualRatePercent,
    amortizationMonths: loanMonths,
    interestOnlyMonths: 0,
    maturityMonths: Math.min(holdYears * 12, loanMonths),
  });
  if (!schedule.ok) return schedule;
  for (const row of schedule.value.rows) {
    const index = Math.floor((row.month - 1) / 12);
    const bucket = buckets[index];
    if (!bucket) continue;
    bucket.payment += row.payment + row.balloon;
    bucket.interest += row.interest;
    bucket.principal += row.principal + row.balloon;
  }
  return ok(buckets);
}

export function leaseVsBuy(input: LeaseVsBuyInput): Result<LeaseVsBuyResult> {
  if (!whole(input.years, 1, 40)) return err("Hold period must be a whole number of years from 1 to 40.");
  if (!finite(input.discountRatePercent) || input.discountRatePercent < 0 || input.discountRatePercent > 100) {
    return err("Discount rate must be from 0% to 100%.");
  }
  if (!finite(input.taxRatePercent) || input.taxRatePercent < 0 || input.taxRatePercent > 100) {
    return err("Tax rate must be from 0% to 100%.");
  }
  if (!finite(input.assetCost) || input.assetCost <= 0 || input.assetCost > 1e12) {
    return err("Asset cost must be greater than zero.");
  }
  if (!finite(input.downPayment) || input.downPayment < 0 || input.downPayment > input.assetCost) {
    return err("Down payment must be between zero and the asset cost.");
  }
  if (!finite(input.loanRatePercent) || input.loanRatePercent < 0 || input.loanRatePercent > 100) {
    return err("Loan rate must be from 0% to 100%.");
  }
  if (!whole(input.loanTermYears, 1, 40)) return err("Loan term must be a whole number of years from 1 to 40.");
  if (!whole(input.depreciationYears, 1, 50)) return err("Depreciation life must be a whole number of years from 1 to 50.");
  if (!finite(input.salvageValue) || input.salvageValue < 0) return err("Salvage value cannot be negative.");
  if (!finite(input.buyMaintenance) || input.buyMaintenance < 0) return err("Buy-side maintenance cannot be negative.");
  if (!finite(input.annualLeasePayment) || input.annualLeasePayment < 0) return err("Lease payment cannot be negative.");
  if (!finite(input.leaseUpfront) || input.leaseUpfront < 0) return err("Upfront lease cost cannot be negative.");
  if (!finite(input.leaseMaintenance) || input.leaseMaintenance < 0) return err("Lease maintenance cannot be negative.");
  if (!finite(input.leasePurchaseOption) || input.leasePurchaseOption < 0) return err("Purchase option cannot be negative.");

  const tax = input.taxRatePercent / 100;
  const discount = input.discountRatePercent / 100;
  const loanAmount = roundCents(input.assetCost - input.downPayment);
  const debt = debtByYear(loanAmount, input.loanRatePercent, input.loanTermYears, input.years);
  if (!debt.ok) return debt;

  const buyFlows = [-input.downPayment];
  const leaseFlows = [-input.leaseUpfront * (1 - tax)];
  const yearsDetail: LeaseYear[] = [
    {
      year: 0,
      buyCashFlow: buyFlows[0],
      leaseCashFlow: leaseFlows[0],
      interest: 0,
      principal: 0,
      depreciation: 0,
      bookValue: input.assetCost,
    },
  ];

  for (let year = 1; year <= input.years; year += 1) {
    const bucket = debt.value[year - 1];
    const book = bookValue(input.assetCost, input.depreciationYears, year);
    const priorBook = bookValue(input.assetCost, input.depreciationYears, year - 1);
    const depreciation = priorBook - book;
    let buy = -bucket.payment - input.buyMaintenance + tax * (bucket.interest + input.buyMaintenance + depreciation);
    if (year === input.years) {
      buy += input.salvageValue - tax * (input.salvageValue - book);
    }
    const lease =
      -(input.annualLeasePayment + input.leaseMaintenance) * (1 - tax) -
      (year === input.years ? input.leasePurchaseOption : 0);
    buyFlows.push(buy);
    leaseFlows.push(lease);
    yearsDetail.push({
      year,
      buyCashFlow: buy,
      leaseCashFlow: lease,
      interest: bucket.interest,
      principal: bucket.principal,
      depreciation,
      bookValue: book,
    });
  }

  const buyNpv = netPresentValue(discount, buyFlows);
  const leaseNpv = netPresentValue(discount, leaseFlows);
  const delta = leaseNpv - buyNpv;
  const preferred = Math.abs(delta) < 1 ? "tie" : delta > 0 ? "lease" : "buy";
  return ok({
    loanAmount,
    monthlyLoanPayment: loanAmount > 0 ? levelPayment(loanAmount, input.loanRatePercent, input.loanTermYears * 12) : 0,
    buyNpv,
    leaseNpv,
    buyEac: equivalentAnnualCost(buyNpv, discount, input.years),
    leaseEac: equivalentAnnualCost(leaseNpv, discount, input.years),
    preferred,
    npvAdvantage: Math.abs(delta),
    yearsDetail,
  });
}
