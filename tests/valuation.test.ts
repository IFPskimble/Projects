import { describe, expect, it } from "vitest";
import {
  RANGE_NOTE,
  SAMPLE_ASSETS,
  SAMPLE_DCF,
  SAMPLE_EBITDA_ADD_BACKS,
  SAMPLE_LIABILITIES,
  SAMPLE_MULTIPLE,
  VALUATION_NOTE,
  adjustedEarnings,
  axisBounds,
  barGeometry,
  dcfEquityRange,
  multipleValuation,
  netAssetValue,
  normalizeRange,
  presentValue,
  projectCashFlows,
  valueDcf,
  valueDcfFromForm,
} from "../src/lib/valuation";
import { unwrap } from "./helpers";

describe("earnings multiples", () => {
  it("adds back adjustments and applies each multiple", () => {
    const result = unwrap(multipleValuation(SAMPLE_MULTIPLE));
    expect(result.adjusted).toBe(267_500);
    expect(result.low).toBe(668_750);
    expect(result.base).toBe(869_375);
    expect(result.high).toBe(1_070_000);
    expect(adjustedEarnings(210_000, SAMPLE_EBITDA_ADD_BACKS)).toBe(239_500);
  });

  it("allows a negative add-back and rejects a blank label", () => {
    const result = unwrap(
      multipleValuation({
        baseEarnings: 100,
        addBacks: [{ label: "Below-market owner salary", amount: -20 }],
        lowMultiple: 2,
        baseMultiple: 3,
        highMultiple: 4,
      }),
    );
    expect(result.adjusted).toBe(80);
    expect(result.base).toBe(240);
    expect(
      multipleValuation({
        baseEarnings: 100,
        addBacks: [{ label: "  ", amount: 5 }],
        lowMultiple: 1,
        baseMultiple: 1,
        highMultiple: 1,
      }).ok,
    ).toBe(false);
  });
});

describe("discounted cash flow", () => {
  it("prices a flat perpetuity at cash flow divided by the discount rate", () => {
    const flows = projectCashFlows(100_000, 0, 5);
    expect(flows).toEqual([100_000, 100_000, 100_000, 100_000, 100_000]);
    const result = unwrap(
      valueDcf({
        cashFlows: flows,
        discountRate: 0.1,
        terminal: { method: "gordon", growth: 0 },
        netDebt: 0,
      }),
    );
    expect(result.enterpriseValue).toBeCloseTo(1_000_000, 4);
    expect(result.equityValue).toBeCloseTo(1_000_000, 4);
    expect(result.terminalValue).toBeCloseTo(1_000_000, 4);
    expect(result.pvCashFlows + result.pvTerminal).toBeCloseTo(result.enterpriseValue, 6);
  });

  it("grows explicit cash flows and discounts the Gordon terminal value at the horizon", () => {
    const flows = projectCashFlows(100_000, 0.1, 3);
    expect(flows[1]).toBeCloseTo(110_000, 6);
    expect(flows[2]).toBeCloseTo(121_000, 6);
    const result = unwrap(valueDcfFromForm(SAMPLE_DCF));
    const expectedFlows = projectCashFlows(SAMPLE_DCF.yearOneCashFlow, SAMPLE_DCF.growthPercent / 100, SAMPLE_DCF.years);
    const last = expectedFlows[expectedFlows.length - 1];
    const terminal = (last * 1.02) / (0.18 - 0.02);
    expect(result.terminalValue).toBeCloseTo(terminal, 6);
    expect(result.years[0].presentValue).toBeCloseTo(presentValue(expectedFlows[0], 0.18, 1), 6);
    expect(result.equityValue).toBeCloseTo(result.enterpriseValue - SAMPLE_DCF.netDebt, 6);
    expect(result.pvTerminal).toBeCloseTo(presentValue(terminal, 0.18, 5), 4);
  });

  it("rejects terminal growth that is not below the discount rate", () => {
    const result = valueDcf({
      cashFlows: [100],
      discountRate: 0.1,
      terminal: { method: "gordon", growth: 0.1 },
      netDebt: 0,
    });
    expect(result.ok).toBe(false);
  });

  it("values an exit multiple on the final cash flow and subtracts net debt", () => {
    const result = unwrap(
      valueDcf({
        cashFlows: [100],
        discountRate: 0.1,
        terminal: { method: "exitMultiple", multiple: 8 },
        netDebt: 50,
      }),
    );
    expect(result.terminalValue).toBe(800);
    expect(result.enterpriseValue).toBeCloseTo(900 / 1.1, 8);
    expect(result.equityValue).toBeCloseTo(900 / 1.1 - 50, 8);
  });

  it("widens equity value when the discount rate moves against and with the cash flows", () => {
    const range = unwrap(dcfEquityRange(SAMPLE_DCF));
    expect(range.low).toBeLessThan(range.base);
    expect(range.high).toBeGreaterThan(range.base);
  });
});

describe("asset approach and range chart", () => {
  it("nets fair liabilities from fair assets", () => {
    const result = unwrap(netAssetValue(SAMPLE_ASSETS, SAMPLE_LIABILITIES));
    expect(result.totalAssets).toBe(320_000);
    expect(result.totalLiabilities).toBe(173_000);
    expect(result.nav).toBe(147_000);
  });

  it("places bars on a shared axis", () => {
    expect(normalizeRange(5, 2)).toEqual({ low: 2, high: 5 });
    expect(axisBounds([{ low: 0, high: 100 }])).toEqual({ min: -8, max: 108 });
    expect(barGeometry(0, 50, 0, 100)).toEqual({ leftPct: 0, widthPct: 50 });
    expect(VALUATION_NOTE.toLowerCase()).toContain("not a business appraisal");
    expect(RANGE_NOTE.toLowerCase()).toContain("does not average");
  });
});
