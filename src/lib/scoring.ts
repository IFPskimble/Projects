import { err, ok, type Result } from "./result";

export const SCORECARD_NOTE =
  "Weights are a teaching judgment so the method is visible. They are not a bank policy, a regulator's model, or a credit decision.";

export const FACTORS = [
  {
    id: "dscr",
    label: "DSCR",
    weight: 22,
    definition: "Cash flow available for debt service divided by annual debt service.",
  },
  {
    id: "debtToEbitda",
    label: "Leverage",
    weight: 16,
    definition: "Total debt divided by EBITDA.",
  },
  {
    id: "currentRatio",
    label: "Liquidity",
    weight: 12,
    definition: "Current assets divided by current liabilities.",
  },
  {
    id: "yearsInBusiness",
    label: "Time in business",
    weight: 10,
    definition: "Years the business has operated under current ownership.",
  },
  {
    id: "creditScore",
    label: "Credit score",
    weight: 18,
    definition: "Owner personal credit score on a 300–850 scale.",
  },
  {
    id: "collateralCoverage",
    label: "Collateral coverage",
    weight: 12,
    definition: "Collateral value divided by the requested loan amount.",
  },
  {
    id: "industryRisk",
    label: "Industry risk",
    weight: 6,
    definition: "A qualitative view of how volatile or failure-prone the trade is.",
  },
  {
    id: "revenueTrendPct",
    label: "Revenue trend",
    weight: 4,
    definition: "Percent change in revenue versus the prior year.",
  },
] as const;

export type FactorId = (typeof FACTORS)[number]["id"];

export const INDUSTRY_SCORES = {
  low: 100,
  moderate: 72,
  elevated: 42,
  high: 15,
} as const;

export type IndustryRisk = keyof typeof INDUSTRY_SCORES;

export const INDUSTRY_LABELS: Record<IndustryRisk, string> = {
  low: "Low",
  moderate: "Moderate",
  elevated: "Elevated",
  high: "High",
};

/** Linear between points. Flat outside the first and last point. */
export const SCALES: Record<Exclude<FactorId, "industryRisk">, readonly { value: number; score: number }[]> = {
  dscr: [
    { value: 0.5, score: 0 },
    { value: 1, score: 30 },
    { value: 1.25, score: 65 },
    { value: 1.5, score: 85 },
    { value: 2, score: 100 },
  ],
  debtToEbitda: [
    { value: 0, score: 100 },
    { value: 1.5, score: 90 },
    { value: 2.5, score: 75 },
    { value: 3.5, score: 55 },
    { value: 4.5, score: 35 },
    { value: 6, score: 10 },
    { value: 8, score: 0 },
  ],
  currentRatio: [
    { value: 0.5, score: 0 },
    { value: 1, score: 40 },
    { value: 1.25, score: 65 },
    { value: 1.5, score: 80 },
    { value: 2, score: 95 },
    { value: 2.5, score: 100 },
  ],
  yearsInBusiness: [
    { value: 0, score: 10 },
    { value: 1, score: 25 },
    { value: 2, score: 45 },
    { value: 5, score: 70 },
    { value: 10, score: 90 },
    { value: 20, score: 100 },
  ],
  creditScore: [
    { value: 500, score: 0 },
    { value: 600, score: 25 },
    { value: 650, score: 50 },
    { value: 700, score: 70 },
    { value: 750, score: 88 },
    { value: 800, score: 100 },
  ],
  collateralCoverage: [
    { value: 0, score: 0 },
    { value: 0.5, score: 25 },
    { value: 0.8, score: 45 },
    { value: 1, score: 65 },
    { value: 1.25, score: 85 },
    { value: 1.5, score: 100 },
  ],
  revenueTrendPct: [
    { value: -20, score: 0 },
    { value: -10, score: 25 },
    { value: 0, score: 55 },
    { value: 5, score: 75 },
    { value: 10, score: 90 },
    { value: 20, score: 100 },
  ],
};

export const GRADE_THRESHOLDS = [
  { letter: "A", label: "Strong", min: 85 },
  { letter: "B", label: "Acceptable", min: 75 },
  { letter: "C", label: "Watch", min: 65 },
  { letter: "D", label: "Marginal", min: 55 },
  { letter: "E", label: "Weak", min: 0 },
] as const;

const GRADE_SUMMARY: Record<(typeof GRADE_THRESHOLDS)[number]["letter"], string> = {
  A: "Repayment capacity looks strong on the factors in this scorecard.",
  B: "Repayment capacity looks acceptable on this scorecard.",
  C: "The profile is workable and belongs on a watch list. One or more factors are only moderate.",
  D: "The profile is marginal. Weaker factors would need an explanation or a tighter structure.",
  E: "The profile is weak on this scorecard. Important factors sit below a typical approval range.",
};

export interface Grade {
  letter: (typeof GRADE_THRESHOLDS)[number]["letter"];
  label: string;
  summary: string;
}

export interface BorrowerInputs {
  dscr: number;
  debtToEbitda: number;
  currentRatio: number;
  yearsInBusiness: number;
  creditScore: number;
  collateralCoverage: number;
  industryRisk: IndustryRisk;
  revenueTrendPct: number;
}

export interface FactorResult {
  id: FactorId;
  label: string;
  weight: number;
  score: number;
  contribution: number;
  displayValue: string;
  commentary: string;
}

export interface ScoreResult {
  score: number;
  grade: Grade;
  factors: FactorResult[];
  rationale: string;
}

export interface SampleBorrower {
  id: string;
  name: string;
  blurb: string;
  inputs: BorrowerInputs;
}

export const SAMPLE_BORROWERS: readonly SampleBorrower[] = [
  {
    id: "a",
    name: "Profile A · Mature light manufacturing",
    blurb: "Long track record, conservative leverage, and cash flow well above debt service. Fictional sample.",
    inputs: {
      dscr: 1.85,
      debtToEbitda: 1.8,
      currentRatio: 2.1,
      yearsInBusiness: 14,
      creditScore: 760,
      collateralCoverage: 1.4,
      industryRisk: "low",
      revenueTrendPct: 6,
    },
  },
  {
    id: "b",
    name: "Profile B · Growing professional services",
    blurb: "Healthy growth with moderate leverage and coverage just above 1.25×. Fictional sample.",
    inputs: {
      dscr: 1.28,
      debtToEbitda: 3.2,
      currentRatio: 1.3,
      yearsInBusiness: 6,
      creditScore: 705,
      collateralCoverage: 0.95,
      industryRisk: "moderate",
      revenueTrendPct: 11,
    },
  },
  {
    id: "c",
    name: "Profile C · Early specialty retail",
    blurb: "Short history, thin liquidity, and cash flow below debt service. Fictional sample.",
    inputs: {
      dscr: 0.92,
      debtToEbitda: 5.4,
      currentRatio: 0.85,
      yearsInBusiness: 1.5,
      creditScore: 630,
      collateralCoverage: 0.55,
      industryRisk: "elevated",
      revenueTrendPct: -8,
    },
  },
];

export function weightTotal(): number {
  return FACTORS.reduce((sum, factor) => sum + factor.weight, 0);
}

export function parseIndustry(value: string): IndustryRisk | null {
  if (value in INDUSTRY_SCORES) return value as IndustryRisk;
  return null;
}

export function interpolateScore(value: number, points: readonly { value: number; score: number }[]): number {
  if (!Number.isFinite(value) || points.length === 0) return 0;
  const sorted = [...points].sort((a, b) => a.value - b.value);
  if (value <= sorted[0].value) return sorted[0].score;
  const last = sorted[sorted.length - 1];
  if (value >= last.value) return last.score;
  for (let index = 0; index < sorted.length - 1; index += 1) {
    const left = sorted[index];
    const right = sorted[index + 1];
    if (value <= right.value) {
      const span = right.value - left.value;
      const t = span === 0 ? 0 : (value - left.value) / span;
      return left.score + t * (right.score - left.score);
    }
  }
  return last.score;
}

function roundScore(score: number): number {
  return Math.round(score * 10000) / 10000;
}

export function gradeFor(score: number): Grade {
  const band = GRADE_THRESHOLDS.find((item) => score >= item.min) ?? GRADE_THRESHOLDS[GRADE_THRESHOLDS.length - 1];
  return { letter: band.letter, label: band.label, summary: GRADE_SUMMARY[band.letter] };
}

function times(value: number, digits = 2): string {
  return `${value.toFixed(digits)}×`;
}

function commentary(id: FactorId, input: BorrowerInputs): string {
  switch (id) {
    case "dscr":
      if (input.dscr < 1) return `At ${times(input.dscr)} DSCR, cash flow does not cover debt service.`;
      if (input.dscr < 1.25) return `At ${times(input.dscr)} DSCR, coverage is thin relative to a common 1.25× cushion.`;
      if (input.dscr < 1.5) return `At ${times(input.dscr)} DSCR, coverage clears a 1.25× cushion with a modest margin.`;
      return `At ${times(input.dscr)} DSCR, coverage is a strength.`;
    case "debtToEbitda":
      if (input.debtToEbitda > 4.5) return `${times(input.debtToEbitda)} debt / EBITDA is high for a typical senior credit.`;
      if (input.debtToEbitda > 3.5) return `${times(input.debtToEbitda)} debt / EBITDA is elevated and uses much of a common leverage budget.`;
      if (input.debtToEbitda > 2.5) return `${times(input.debtToEbitda)} debt / EBITDA is moderate.`;
      return `${times(input.debtToEbitda)} debt / EBITDA is conservative.`;
    case "currentRatio":
      if (input.currentRatio < 1) return `A current ratio of ${times(input.currentRatio)} means current liabilities exceed current assets.`;
      if (input.currentRatio < 1.25) return `A current ratio of ${times(input.currentRatio)} is only a slim liquidity cushion.`;
      return `A current ratio of ${times(input.currentRatio)} is a liquidity support.`;
    case "yearsInBusiness":
      if (input.yearsInBusiness < 2) return `${input.yearsInBusiness.toFixed(1)} years in business is an early track record.`;
      if (input.yearsInBusiness < 5) return `${input.yearsInBusiness.toFixed(1)} years in business is a developing track record.`;
      return `${input.yearsInBusiness.toFixed(1)} years in business is an established track record.`;
    case "creditScore":
      if (input.creditScore < 650) return `An owner credit score of ${Math.round(input.creditScore)} is below a common small-loan threshold.`;
      if (input.creditScore < 720) return `An owner credit score of ${Math.round(input.creditScore)} is in a middle band.`;
      return `An owner credit score of ${Math.round(input.creditScore)} is strong.`;
    case "collateralCoverage":
      if (input.collateralCoverage < 1) {
        return `Collateral covers ${times(input.collateralCoverage)} the loan, short of a dollar-for-dollar pledge.`;
      }
      return `Collateral covers ${times(input.collateralCoverage)} the loan.`;
    case "industryRisk":
      if (input.industryRisk === "low") return "Low industry risk supports the score.";
      if (input.industryRisk === "moderate") return "Moderate industry risk is a neutral factor.";
      if (input.industryRisk === "elevated") return "Elevated industry risk is a drag on the score.";
      return "High industry risk is a primary drag on the score.";
    case "revenueTrendPct": {
      const direction = input.revenueTrendPct < 0 ? "declining" : input.revenueTrendPct > 0 ? "growing" : "flat";
      return `Revenue is ${direction} at ${input.revenueTrendPct.toFixed(1)}% versus the prior year.`;
    }
  }
}

function displayValue(id: FactorId, input: BorrowerInputs): string {
  switch (id) {
    case "dscr":
      return times(input.dscr);
    case "debtToEbitda":
      return times(input.debtToEbitda);
    case "currentRatio":
      return times(input.currentRatio);
    case "yearsInBusiness":
      return `${input.yearsInBusiness.toFixed(1)} years`;
    case "creditScore":
      return String(Math.round(input.creditScore));
    case "collateralCoverage":
      return times(input.collateralCoverage);
    case "industryRisk":
      return INDUSTRY_LABELS[input.industryRisk];
    case "revenueTrendPct": {
      const sign = input.revenueTrendPct > 0 ? "+" : "";
      return `${sign}${input.revenueTrendPct.toFixed(1)}%`;
    }
  }
}

function factorScore(id: FactorId, input: BorrowerInputs): number {
  if (id === "industryRisk") return INDUSTRY_SCORES[input.industryRisk];
  const scale = SCALES[id];
  const value = input[id];
  return roundScore(interpolateScore(value, scale));
}

export function buildRationale(result: Pick<ScoreResult, "score" | "grade" | "factors">): string {
  const strongest = [...result.factors]
    .sort((a, b) => b.score - a.score)
    .slice(0, 2)
    .map((factor) => `${factor.label} (${factor.score.toFixed(1)})`)
    .join(" and ");
  const concerns = result.factors
    .filter((factor) => factor.score < 60)
    .sort((a, b) => a.score - b.score);
  const weakest = [...result.factors].sort((a, b) => a.score - b.score)[0];
  const sentences = [
    `Composite score ${result.score.toFixed(1)} maps to grade ${result.grade.letter} (${result.grade.label}). ${result.grade.summary}`,
    `The strongest factors are ${strongest}.`,
  ];
  if (concerns.length === 0) {
    sentences.push("Every factor scores 60 or above on this scale.");
  } else {
    sentences.push(`Factors under 60: ${concerns.map((factor) => `${factor.label} (${factor.score.toFixed(1)})`).join(", ")}.`);
  }
  if (weakest) sentences.push(weakest.commentary);
  return sentences.join(" ");
}

export function scoreBorrower(input: BorrowerInputs): Result<ScoreResult> {
  if (!Number.isFinite(input.dscr) || input.dscr < 0) return err("DSCR cannot be negative.");
  if (!Number.isFinite(input.debtToEbitda) || input.debtToEbitda < 0) return err("Leverage cannot be negative.");
  if (!Number.isFinite(input.currentRatio) || input.currentRatio < 0) return err("Current ratio cannot be negative.");
  if (!Number.isFinite(input.yearsInBusiness) || input.yearsInBusiness < 0 || input.yearsInBusiness > 100) {
    return err("Time in business must be between 0 and 100 years.");
  }
  if (!Number.isFinite(input.creditScore) || input.creditScore < 300 || input.creditScore > 850) {
    return err("Credit score must be between 300 and 850.");
  }
  if (!Number.isFinite(input.collateralCoverage) || input.collateralCoverage < 0) {
    return err("Collateral coverage cannot be negative.");
  }
  if (!(input.industryRisk in INDUSTRY_SCORES)) return err("Choose an industry risk.");
  if (!Number.isFinite(input.revenueTrendPct) || input.revenueTrendPct < -100 || input.revenueTrendPct > 200) {
    return err("Enter a revenue trend between -100% and 200%.");
  }

  const totalWeight = weightTotal();
  const factors: FactorResult[] = FACTORS.map((factor) => {
    const score = factorScore(factor.id, input);
    return {
      id: factor.id,
      label: factor.label,
      weight: factor.weight,
      score,
      contribution: (factor.weight * score) / totalWeight,
      displayValue: displayValue(factor.id, input),
      commentary: commentary(factor.id, input),
    };
  });
  const score = factors.reduce((sum, factor) => sum + factor.weight * factor.score, 0) / totalWeight;
  const grade = gradeFor(score);
  const partial = { score, grade, factors };
  return ok({ ...partial, rationale: buildRationale(partial) });
}
