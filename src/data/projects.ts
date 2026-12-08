export interface Project {
  slug: string;
  title: string;
  eyebrow: string;
  summary: string;
  tags: readonly string[];
  href: string;
}

/** Home-page cards and cross-links are rendered from this list. */
export const projects: readonly Project[] = [
  {
    slug: "lender-scoring",
    title: "Lender Scoring Model",
    eyebrow: "Credit",
    summary:
      "A small-business scorecard. Eight factors, published weights, a letter grade, and a plain-English rationale you can trace back to the inputs.",
    tags: ["Scorecard", "DSCR", "Sample profiles"],
    href: "projects/lender-scoring/",
  },
  {
    slug: "business-calculators",
    title: "Business Calculators",
    eyebrow: "Math",
    summary:
      "Amortization with interest-only and balloon periods, DSCR loan sizing, break-even, cash conversion, an illustrative SBA 7(a)-style payment, and lease versus buy.",
    tags: ["Amortization", "DSCR", "Working capital"],
    href: "projects/business-calculators/",
  },
  {
    slug: "valuation",
    title: "Simplified Valuation Models",
    eyebrow: "Value",
    summary:
      "SDE or EBITDA multiples with add-backs, a teaching DCF with terminal value, and an asset-based net asset value, drawn together on a range chart.",
    tags: ["SDE", "DCF", "Football field"],
    href: "projects/valuation/",
  },
];
