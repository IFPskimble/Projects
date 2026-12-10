import { describe, expect, it } from "vitest";
import {
  LEASE_ASSUMPTIONS,
  SAMPLE_BREAK_EVEN,
  SAMPLE_CASH_CYCLE,
  SBA_FEE_TIERS,
  SBA_NOTE,
  amortization,
  annualDebtService,
  annuityFactor,
  breakEven,
  breakEvenNarrative,
  cashConversion,
  cashCycleNarrative,
  equivalentAnnualCost,
  feeForNote,
  leaseVsBuy,
  levelPayment,
  sbaEstimate,
  sizeDebt,
  solveFinancedNote,
  upfrontGuaranteeFee,
} from "../src/lib/calculators";
import { roundCents } from "../src/lib/format";
import { unwrap } from "./helpers";

describe("level payment", () => {
  it("matches the standard fully amortizing mortgage payment", () => {
    expect(levelPayment(100_000, 6, 360)).toBeCloseTo(599.55, 2);
  });

  it("divides a zero-rate loan evenly", () => {
    expect(levelPayment(12_000, 0, 12)).toBe(1_000);
  });

  it("charges interest only on the outstanding principal during an interest-only period", () => {
    expect(roundCents(250_000 * 0.075 / 12)).toBeCloseTo(1_562.5, 2);
  });
});

describe("amortization", () => {
  it("pays a zero-rate loan down exactly", () => {
    const result = unwrap(
      amortization({
        principal: 12_000,
        annualRatePercent: 0,
        amortizationMonths: 12,
        interestOnlyMonths: 0,
        maturityMonths: 12,
      }),
    );
    expect(result.amortizingPayment).toBe(1_000);
    expect(result.totalInterest).toBe(0);
    expect(result.balloon).toBe(0);
    expect(result.totalPrincipal).toBe(12_000);
    expect(result.rows[11].balance).toBe(0);
  });

  it("defers principal during interest-only months and ties out a balloon note", () => {
    const result = unwrap(
      amortization({
        principal: 250_000,
        annualRatePercent: 7.5,
        amortizationMonths: 120,
        interestOnlyMonths: 6,
        maturityMonths: 84,
      }),
    );
    expect(result.interestOnlyPayment).toBeCloseTo(1_562.5, 2);
    expect(result.rows.slice(0, 6).every((row) => row.principal === 0 && row.phase === "interest-only")).toBe(true);
    expect(result.rows[6].principal).toBeGreaterThan(0);
    expect(result.balloon).toBeGreaterThan(0);
    expect(result.totalPrincipal).toBeCloseTo(250_000, 2);
    expect(result.rows[result.rows.length - 1].balance).toBe(0);
    const closed = levelPayment(250_000, 7.5, 114);
    expect(result.amortizingPayment).toBeCloseTo(roundCents(closed), 2);
  });

  it("clears a fully amortizing balance without a balloon", () => {
    const result = unwrap(
      amortization({
        principal: 10_000,
        annualRatePercent: 6,
        amortizationMonths: 24,
        interestOnlyMonths: 0,
        maturityMonths: 24,
      }),
    );
    expect(result.balloon).toBe(0);
    expect(result.totalPrincipal).toBeCloseTo(10_000, 2);
    expect(result.totalInterest).toBeGreaterThan(0);
  });

  it("rejects a maturity longer than amortization", () => {
    const result = amortization({
      principal: 10_000,
      annualRatePercent: 5,
      amortizationMonths: 12,
      interestOnlyMonths: 0,
      maturityMonths: 24,
    });
    expect(result.ok).toBe(false);
  });
});

describe("DSCR sizing", () => {
  it("inverts a zero-rate loan back to the target coverage", () => {
    const result = unwrap(
      sizeDebt({
        cashFlow: 150_000,
        targetDscr: 1.25,
        existingAnnualDebtService: 0,
        annualRatePercent: 0,
        amortizationMonths: 120,
      }),
    );
    expect(result.maxNewAnnualDebtService).toBeCloseTo(120_000, 6);
    expect(result.maxLoan).toBeCloseTo(1_200_000, 6);
    expect(annualDebtService(result.maxLoan, 0, 120)).toBeCloseTo(120_000, 4);
  });

  it("sizes a priced loan so the resulting DSCR matches the target", () => {
    const input = {
      cashFlow: 250_000,
      targetDscr: 1.35,
      existingAnnualDebtService: 15_000,
      annualRatePercent: 9.5,
      amortizationMonths: 84,
    };
    const result = unwrap(sizeDebt(input));
    const totalDebtService = annualDebtService(result.maxLoan, input.annualRatePercent, input.amortizationMonths) + input.existingAnnualDebtService;
    expect(input.cashFlow / totalDebtService).toBeCloseTo(input.targetDscr, 6);
  });

  it("reports no new capacity when existing debt already uses the cushion", () => {
    const result = unwrap(
      sizeDebt({
        cashFlow: 100_000,
        targetDscr: 1.25,
        existingAnnualDebtService: 90_000,
        annualRatePercent: 8,
        amortizationMonths: 120,
      }),
    );
    expect(result.maxNewAnnualDebtService).toBe(0);
    expect(result.maxLoan).toBe(0);
  });

  it("checks a proposed loan against the target", () => {
    const result = unwrap(
      sizeDebt({
        cashFlow: 150_000,
        targetDscr: 1.25,
        existingAnnualDebtService: 0,
        annualRatePercent: 0,
        amortizationMonths: 120,
        proposedLoan: 500_000,
      }),
    );
    expect(result.proposed?.annualDebtService).toBeCloseTo(50_000, 6);
    expect(result.proposed?.dscr).toBeCloseTo(3, 6);
    expect(result.proposed?.meetsTarget).toBe(true);
  });
});

describe("break-even", () => {
  it("computes contribution margin, break-even, and margin of safety", () => {
    const result = unwrap(breakEven(SAMPLE_BREAK_EVEN));
    expect(result.contributionPerUnit).toBe(48);
    expect(result.contributionRatio).toBeCloseTo(0.4, 8);
    expect(result.breakEvenUnits).toBe(3_750);
    expect(result.breakEvenRevenue).toBe(450_000);
    expect(result.unitsForTarget).toBe(5_000);
    expect(result.revenueForTarget).toBe(600_000);
    expect(result.expected?.profit).toBe(60_000);
    expect(result.expected?.marginOfSafetyUnits).toBe(1_250);
    expect(result.expected?.marginOfSafetyRatio).toBeCloseTo(0.25, 8);
    expect(breakEvenNarrative(result)).toContain("25.0%");
  });

  it("rejects a non-positive contribution margin", () => {
    expect(breakEven({ price: 10, variableCost: 10, fixedCosts: 5, targetProfit: 0 }).ok).toBe(false);
  });

  it("describes a loss when expected sales miss break-even", () => {
    const result = unwrap(breakEven({ ...SAMPLE_BREAK_EVEN, expectedUnits: 100 }));
    expect(result.expected && result.expected.profit).toBeLessThan(0);
    expect(breakEvenNarrative(result)).toContain("loss");
  });
});

describe("cash conversion cycle", () => {
  it("uses a 365-day year and the standard cycle identity", () => {
    const clean = unwrap(
      cashConversion({ revenue: 365, cogs: 365, inventory: 2, receivables: 1, payables: 1, days: 365 }),
    );
    expect(clean.dso).toBeCloseTo(1, 8);
    expect(clean.dio).toBeCloseTo(2, 8);
    expect(clean.dpo).toBeCloseTo(1, 8);
    expect(clean.cashConversionCycle).toBeCloseTo(2, 8);
    expect(clean.netWorkingCapital).toBe(2);

    const sample = unwrap(cashConversion(SAMPLE_CASH_CYCLE));
    expect(sample.dso).toBeCloseTo((100_000 / 1_200_000) * 365, 8);
    expect(sample.dio).toBeCloseTo((90_000 / 720_000) * 365, 8);
    expect(sample.dpo).toBeCloseTo((60_000 / 720_000) * 365, 8);
    expect(sample.cashConversionCycle).toBeCloseTo(sample.dso + sample.dio - sample.dpo, 8);
    expect(sample.netWorkingCapital).toBe(130_000);
    expect(cashCycleNarrative(sample.cashConversionCycle)).toContain("days");
  });

  it("describes a negative cycle as supplier financing", () => {
    expect(cashCycleNarrative(-12).toLowerCase()).toContain("suppliers are financing");
  });
});

describe("SBA-style estimate", () => {
  it("uses the published illustrative tiers", () => {
    expect(SBA_NOTE.toLowerCase()).toContain("not the current sba");
    expect(SBA_FEE_TIERS.map((tier) => tier.rate)).toEqual([0.02, 0.03, 0.035, 0.0375]);
    expect(upfrontGuaranteeFee(750_000, 120)).toBeCloseTo(21_250, 6);
    expect(upfrontGuaranteeFee(85_000, 120)).toBeCloseTo(1_700, 6);
    expect(upfrontGuaranteeFee(85_000, 12)).toBeCloseTo(212.5, 6);
    expect(feeForNote(100_000, 120)).toBeCloseTo(1_700, 6);
    expect(feeForNote(200_000, 120)).toBeCloseTo(3_000, 6);
    expect(feeForNote(1_000_000, 120)).toBeCloseTo(21_250, 6);
  });

  it("grosses up a financed fee so the borrower still receives the requested proceeds", () => {
    const solved = solveFinancedNote(100_000, 120);
    expect(solved.note - solved.fee).toBeCloseTo(100_000, 4);
    expect(solved.note).toBeCloseTo(100_000 / 0.983, 4);

    const estimate = unwrap(
      sbaEstimate({ proceeds: 250_000, annualRatePercent: 10.5, termMonths: 120, financeFee: true }),
    );
    expect(estimate.noteAmount - estimate.fee).toBeCloseTo(250_000, 2);
    expect(estimate.guaranteeRate).toBe(0.75);
    expect(estimate.monthlyPayment).toBeCloseTo(levelPayment(estimate.noteAmount, 10.5, 120), 6);
    expect(estimate.totalInterest).toBeCloseTo(estimate.totalPaid - estimate.noteAmount, 6);
  });

  it("leaves the note equal to proceeds when the fee is paid in cash", () => {
    const estimate = unwrap(
      sbaEstimate({ proceeds: 250_000, annualRatePercent: 10.5, termMonths: 120, financeFee: false }),
    );
    expect(estimate.noteAmount).toBe(250_000);
    expect(estimate.fee).toBeCloseTo(4_125, 6);
    expect(estimate.guaranteedAmount).toBeCloseTo(187_500, 6);
  });
});

describe("lease versus buy", () => {
  it("uses the ordinary annuity factor", () => {
    expect(annuityFactor(0, 5)).toBe(5);
    expect(annuityFactor(0.1, 5)).toBeCloseTo(3.79078676986, 8);
    expect(equivalentAnnualCost(-100, 0, 5)).toBeCloseTo(20, 8);
    expect(LEASE_ASSUMPTIONS.join(" ").toLowerCase()).toContain("straight-line");
    expect(LEASE_ASSUMPTIONS.join(" ").toLowerCase()).toContain("macrs");
  });

  it("charges the full principal of a one-year zero-rate loan and the depreciation tax shield", () => {
    const noTax = unwrap(
      leaseVsBuy({
        years: 1,
        discountRatePercent: 0,
        taxRatePercent: 0,
        assetCost: 1_200,
        downPayment: 0,
        loanRatePercent: 0,
        loanTermYears: 1,
        depreciationYears: 1,
        salvageValue: 0,
        buyMaintenance: 0,
        annualLeasePayment: 0,
        leaseUpfront: 0,
        leaseMaintenance: 0,
        leasePurchaseOption: 0,
      }),
    );
    expect(noTax.yearsDetail[1].buyCashFlow).toBeCloseTo(-1_200, 2);
    expect(noTax.buyNpv).toBeCloseTo(-1_200, 2);

    const withTax = unwrap(
      leaseVsBuy({
        years: 1,
        discountRatePercent: 0,
        taxRatePercent: 20,
        assetCost: 1_200,
        downPayment: 0,
        loanRatePercent: 0,
        loanTermYears: 1,
        depreciationYears: 1,
        salvageValue: 0,
        buyMaintenance: 0,
        annualLeasePayment: 0,
        leaseUpfront: 0,
        leaseMaintenance: 0,
        leasePurchaseOption: 0,
      }),
    );
    expect(withTax.yearsDetail[1].depreciation).toBeCloseTo(1_200, 4);
    expect(withTax.yearsDetail[1].buyCashFlow).toBeCloseTo(-960, 2);
    expect(withTax.buyNpv).toBeCloseTo(-960, 2);
  });

  it("balloons the unpaid principal when the hold is shorter than the loan", () => {
    const result = unwrap(
      leaseVsBuy({
        years: 1,
        discountRatePercent: 0,
        taxRatePercent: 0,
        assetCost: 1_200,
        downPayment: 0,
        loanRatePercent: 0,
        loanTermYears: 2,
        depreciationYears: 2,
        salvageValue: 0,
        buyMaintenance: 0,
        annualLeasePayment: 0,
        leaseUpfront: 0,
        leaseMaintenance: 0,
        leasePurchaseOption: 0,
      }),
    );
    expect(result.yearsDetail[1].principal).toBeCloseTo(1_200, 2);
    expect(result.buyNpv).toBeCloseTo(-1_200, 2);
  });

  it("prefers the lower present-value cost", () => {
    const result = unwrap(
      leaseVsBuy({
        years: 1,
        discountRatePercent: 10,
        taxRatePercent: 0,
        assetCost: 1_000,
        downPayment: 1_000,
        loanRatePercent: 0,
        loanTermYears: 1,
        depreciationYears: 1,
        salvageValue: 0,
        buyMaintenance: 0,
        annualLeasePayment: 1_000,
        leaseUpfront: 0,
        leaseMaintenance: 0,
        leasePurchaseOption: 0,
      }),
    );
    expect(result.buyNpv).toBeCloseTo(-1_000, 4);
    expect(result.leaseNpv).toBeCloseTo(-1_000 / 1.1, 4);
    expect(result.preferred).toBe("lease");
  });
});
