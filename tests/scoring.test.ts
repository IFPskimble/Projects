import { describe, expect, it } from "vitest";
import {
  FACTORS,
  GRADE_THRESHOLDS,
  SAMPLE_BORROWERS,
  SCALES,
  SCORECARD_NOTE,
  gradeFor,
  interpolateScore,
  scoreBorrower,
  weightTotal,
} from "../src/lib/scoring";
import { unwrap } from "./helpers";

describe("scorecard structure", () => {
  it("publishes weights that sum to 100", () => {
    expect(weightTotal()).toBe(100);
    expect(FACTORS.reduce((sum, factor) => sum + factor.weight, 0)).toBe(100);
    expect(new Set(FACTORS.map((factor) => factor.id)).size).toBe(FACTORS.length);
  });

  it("keeps grade thresholds in descending order", () => {
    const mins = GRADE_THRESHOLDS.map((band) => band.min);
    expect(mins).toEqual([...mins].sort((a, b) => b - a));
  });

  it("states that the weights are not a bank policy", () => {
    expect(SCORECARD_NOTE.toLowerCase()).toContain("not a bank policy");
  });
});

describe("interpolateScore", () => {
  it("is flat outside the ends and linear between points", () => {
    expect(interpolateScore(0.2, SCALES.dscr)).toBe(0);
    expect(interpolateScore(3, SCALES.dscr)).toBe(100);
    expect(interpolateScore(1, SCALES.dscr)).toBe(30);
    expect(interpolateScore(1.125, SCALES.dscr)).toBeCloseTo(47.5, 8);
    expect(interpolateScore(0.75, SCALES.debtToEbitda)).toBeCloseTo(95, 8);
  });
});

describe("gradeFor", () => {
  it("uses the published cutoffs", () => {
    expect(gradeFor(100).letter).toBe("A");
    expect(gradeFor(85).letter).toBe("A");
    expect(gradeFor(84.999).letter).toBe("B");
    expect(gradeFor(75).letter).toBe("B");
    expect(gradeFor(74.999).letter).toBe("C");
    expect(gradeFor(65).letter).toBe("C");
    expect(gradeFor(64.999).letter).toBe("D");
    expect(gradeFor(55).letter).toBe("D");
    expect(gradeFor(54.999).letter).toBe("E");
    expect(gradeFor(0).letter).toBe("E");
  });
});

describe("sample borrowers", () => {
  it("scores profile A as a strong credit", () => {
    const result = unwrap(scoreBorrower(SAMPLE_BORROWERS[0].inputs));
    const scores = Object.fromEntries(result.factors.map((factor) => [factor.id, factor.score]));
    expect(scores.dscr).toBeCloseTo(95.5, 4);
    expect(scores.debtToEbitda).toBeCloseTo(85.5, 4);
    expect(scores.currentRatio).toBeCloseTo(96, 4);
    expect(scores.yearsInBusiness).toBeCloseTo(94, 4);
    expect(scores.creditScore).toBeCloseTo(90.4, 4);
    expect(scores.collateralCoverage).toBeCloseTo(94, 4);
    expect(scores.industryRisk).toBe(100);
    expect(scores.revenueTrendPct).toBeCloseTo(78, 4);
    expect(result.score).toBeCloseTo(92.282, 3);
    expect(result.grade.letter).toBe("A");
    expect(result.rationale).toContain("grade A");
    expect(result.rationale).toContain("Every factor scores 60 or above");
  });

  it("scores profile B as a watch credit", () => {
    const result = unwrap(scoreBorrower(SAMPLE_BORROWERS[1].inputs));
    const scores = Object.fromEntries(result.factors.map((factor) => [factor.id, factor.score]));
    expect(scores.dscr).toBeCloseTo(67.4, 4);
    expect(scores.debtToEbitda).toBeCloseTo(61, 4);
    expect(scores.currentRatio).toBeCloseTo(68, 4);
    expect(scores.yearsInBusiness).toBeCloseTo(74, 4);
    expect(scores.creditScore).toBeCloseTo(71.8, 4);
    expect(scores.collateralCoverage).toBeCloseTo(60, 4);
    expect(scores.industryRisk).toBe(72);
    expect(scores.revenueTrendPct).toBeCloseTo(91, 4);
    expect(result.score).toBeCloseTo(68.232, 3);
    expect(result.grade.letter).toBe("C");
    expect(result.rationale).toContain("grade C");
  });

  it("scores profile C as a weak credit and names the coverage gap", () => {
    const result = unwrap(scoreBorrower(SAMPLE_BORROWERS[2].inputs));
    const scores = Object.fromEntries(result.factors.map((factor) => [factor.id, factor.score]));
    expect(scores.dscr).toBeCloseTo(25.2, 4);
    expect(scores.debtToEbitda).toBeCloseTo(20, 4);
    expect(scores.currentRatio).toBeCloseTo(28, 4);
    expect(scores.yearsInBusiness).toBeCloseTo(35, 4);
    expect(scores.creditScore).toBeCloseTo(40, 4);
    expect(scores.collateralCoverage).toBeCloseTo(28.3333, 3);
    expect(scores.industryRisk).toBe(42);
    expect(scores.revenueTrendPct).toBeCloseTo(31, 4);
    expect(result.score).toBeCloseTo(29.964, 3);
    expect(result.grade.letter).toBe("E");
    expect(result.rationale).toContain("grade E");
    expect(result.rationale).toContain("DSCR");
    expect(result.rationale).toContain("high for a typical senior credit");
    expect(result.factors.find((factor) => factor.id === "dscr")?.commentary).toContain("does not cover debt service");
  });
});

describe("scoreBorrower validation", () => {
  const base = SAMPLE_BORROWERS[0].inputs;

  it("rejects a credit score outside 300–850 and a negative DSCR", () => {
    expect(scoreBorrower({ ...base, creditScore: 200 }).ok).toBe(false);
    expect(scoreBorrower({ ...base, dscr: -0.1 }).ok).toBe(false);
    expect(scoreBorrower({ ...base, industryRisk: "nope" as "low" }).ok).toBe(false);
  });
});
