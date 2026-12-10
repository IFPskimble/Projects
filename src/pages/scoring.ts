import { flexibleNumber, number } from "../lib/format";
import {
  FACTORS,
  GRADE_THRESHOLDS,
  INDUSTRY_LABELS,
  SAMPLE_BORROWERS,
  SCALES,
  SCORECARD_NOTE,
  type BorrowerInputs,
  type FactorId,
  type IndustryRisk,
  parseIndustry,
  scoreBorrower,
  weightTotal,
} from "../lib/scoring";
import { renderRelated } from "../related";
import { alertMessage, el, formula, nest } from "../ui";

renderRelated("lender-scoring", document.querySelector("#related"));

const tool = document.querySelector("#tool");
if (!(tool instanceof HTMLElement)) {
  throw new Error("Missing scoring tool mount.");
}

const inputs = new Map<string, HTMLInputElement | HTMLSelectElement>();
let activeSample = SAMPLE_BORROWERS[0].id;

const shell = el("div", "tool");
const grid = el("div", "tool-grid");
const form = document.createElement("form");
form.className = "panel";
form.noValidate = true;
form.addEventListener("submit", (event) => event.preventDefault());
const results = el("section", "panel results");
results.setAttribute("aria-labelledby", "score-results-heading");
const factorsPanel = el("section", "panel");
factorsPanel.setAttribute("aria-labelledby", "factor-heading");
const method = el("section", "panel method");
method.setAttribute("aria-labelledby", "method-heading");

grid.append(form, results);
shell.append(grid, factorsPanel, method);
tool.append(shell);

const sampleRow = el("div", "cluster");
const status = el("p", "status");
status.setAttribute("role", "status");

function field(id: string, label: string, hint: string, value: string, wide = false): HTMLLabelElement {
  const wrap = el("label", wide ? "field wide" : "field");
  wrap.append(el("span", "lbl", label));
  const input = document.createElement("input");
  input.id = id;
  input.type = "text";
  input.inputMode = "decimal";
  input.autocomplete = "off";
  input.spellcheck = false;
  input.value = value;
  input.addEventListener("input", () => {
    activeSample = "";
    refresh();
  });
  inputs.set(id, input);
  wrap.append(input, el("span", "hint", hint));
  return wrap;
}

function buildForm(): void {
  form.replaceChildren(el("h2", undefined, "Borrower inputs"));
  sampleRow.replaceChildren();
  for (const sample of SAMPLE_BORROWERS) {
    const button = el("button", "btn", sample.name.replace(" · ", ": "));
    button.type = "button";
    button.dataset.sample = sample.id;
    button.addEventListener("click", () => loadSample(sample.id));
    sampleRow.append(button);
  }
  form.append(sampleRow, status);
  const gridEl = el("div", "form-grid");
  const initial = SAMPLE_BORROWERS[0].inputs;
  gridEl.append(
    field("dscr", "DSCR", FACTORS[0].definition, String(initial.dscr)),
    field("debtToEbitda", "Debt / EBITDA", FACTORS[1].definition, String(initial.debtToEbitda)),
    field("currentRatio", "Current ratio", FACTORS[2].definition, String(initial.currentRatio)),
    field("yearsInBusiness", "Years in business", FACTORS[3].definition, String(initial.yearsInBusiness)),
    field("creditScore", "Owner credit score", FACTORS[4].definition, String(initial.creditScore)),
    field("collateralCoverage", "Collateral coverage", FACTORS[5].definition, String(initial.collateralCoverage)),
  );
  const industry = el("label", "field wide");
  industry.append(el("span", "lbl", "Industry risk"));
  const select = document.createElement("select");
  select.id = "industryRisk";
  for (const [value, label] of Object.entries(INDUSTRY_LABELS)) {
    const option = document.createElement("option");
    option.value = value;
    option.textContent = label;
    option.selected = value === initial.industryRisk;
    select.append(option);
  }
  select.addEventListener("change", () => {
    activeSample = "";
    refresh();
  });
  inputs.set("industryRisk", select);
  industry.append(select, el("span", "hint", "A teaching label for how volatile the trade is. It is not an industry code."));
  gridEl.append(industry);
  gridEl.append(
    field(
      "revenueTrendPct",
      "Revenue trend (%)",
      "Percent change versus the prior year. Use a negative number for a decline.",
      String(initial.revenueTrendPct),
      true,
    ),
  );
  form.append(gridEl);
}

function loadSample(id: string): void {
  const sample = SAMPLE_BORROWERS.find((item) => item.id === id);
  if (!sample) return;
  activeSample = id;
  for (const [key, value] of Object.entries(sample.inputs)) {
    const control = inputs.get(key);
    if (control) control.value = String(value);
  }
  refresh();
}

function readNumber(id: string): number | null {
  const control = inputs.get(id);
  if (!(control instanceof HTMLInputElement)) return null;
  const trimmed = control.value.trim().replace(/[$,%\s]/g, "").replace(/,/g, "");
  if (trimmed === "" || trimmed === "-" || trimmed === ".") return null;
  const value = Number(trimmed);
  return Number.isFinite(value) ? value : null;
}

function readBorrower(): BorrowerInputs | string {
  const dscr = readNumber("dscr");
  const debtToEbitda = readNumber("debtToEbitda");
  const currentRatio = readNumber("currentRatio");
  const yearsInBusiness = readNumber("yearsInBusiness");
  const creditScore = readNumber("creditScore");
  const collateralCoverage = readNumber("collateralCoverage");
  const revenueTrendPct = readNumber("revenueTrendPct");
  const industry = inputs.get("industryRisk");
  const industryRisk = industry ? parseIndustry(industry.value) : null;
  if (dscr === null) return "Enter a DSCR.";
  if (debtToEbitda === null) return "Enter debt / EBITDA.";
  if (currentRatio === null) return "Enter a current ratio.";
  if (yearsInBusiness === null) return "Enter years in business.";
  if (creditScore === null) return "Enter a credit score.";
  if (collateralCoverage === null) return "Enter collateral coverage.";
  if (revenueTrendPct === null) return "Enter a revenue trend.";
  if (!industryRisk) return "Choose an industry risk.";
  return { dscr, debtToEbitda, currentRatio, yearsInBusiness, creditScore, collateralCoverage, industryRisk, revenueTrendPct };
}

function breakpointLabel(id: FactorId, value: number): string {
  if (id === "yearsInBusiness") return `${flexibleNumber(value)} yrs`;
  if (id === "creditScore") return flexibleNumber(value);
  if (id === "revenueTrendPct") return `${flexibleNumber(value)}%`;
  return `${number(value, value % 1 === 0 ? 0 : 2)}×`;
}

function renderMethod(): void {
  const methodTitle = el("h2", undefined, "How the score is built");
  methodTitle.id = "method-heading";
  method.replaceChildren(methodTitle, el("p", undefined, SCORECARD_NOTE));
  const weightTable = document.createElement("table");
  weightTable.className = "scale-table";
  const head = document.createElement("tr");
  for (const label of ["Factor", "Weight", "What it measures"]) head.append(el("th", undefined, label));
  weightTable.append(head);
  for (const factor of FACTORS) {
    const row = document.createElement("tr");
    row.append(el("td", undefined, factor.label), el("td", undefined, String(factor.weight)), el("td", undefined, factor.definition));
    weightTable.append(row);
  }
  const total = document.createElement("tr");
  total.append(el("td", undefined, "Total"), el("td", undefined, String(weightTotal())), el("td", undefined, ""));
  weightTable.append(total);
  method.append(weightTable);
  method.append(
    formula(
      "Factor scores run from 0 to 100. Between two published points the score is a straight line. Outside the ends, the score stays at the end value.\nComposite = Σ (weight × factor score) / Σ weights",
    ),
  );
  const bands = GRADE_THRESHOLDS.map((band, index) => {
    const next = GRADE_THRESHOLDS[index - 1];
    const ceiling = next ? ` to ${number(next.min - 0.1, 1)}` : " and above";
    return `${band.letter} (${band.label}): ${band.min === 0 ? "below 55" : `${band.min}${ceiling}`}`;
  });
  method.append(el("p", undefined, `Grades: ${bands.join(". ")}.`));
  const details = document.createElement("details");
  details.open = true;
  const summary = document.createElement("summary");
  summary.textContent = "Factor scales";
  details.append(summary);
  (Object.keys(SCALES) as Array<keyof typeof SCALES>).forEach((id) => {
    const factor = FACTORS.find((item) => item.id === id);
    details.append(el("h3", undefined, factor?.label ?? id));
    const table = document.createElement("table");
    table.className = "scale-table";
    const row = document.createElement("tr");
    row.append(el("th", undefined, "Input"), el("th", undefined, "Score"));
    table.append(row);
    for (const point of SCALES[id]) {
      const line = document.createElement("tr");
      line.append(el("td", undefined, breakpointLabel(id, point.value)), el("td", undefined, String(point.score)));
      table.append(line);
    }
    details.append(table);
  });
  details.append(el("h3", undefined, "Industry risk"));
  const industryList = document.createElement("ul");
  for (const [key, score] of Object.entries({ low: 100, moderate: 72, elevated: 42, high: 15 })) {
    industryList.append(el("li", undefined, `${INDUSTRY_LABELS[key as IndustryRisk]}: ${score}`));
  }
  details.append(industryList);
  method.append(details);
}

function refresh(): void {
  for (const button of sampleRow.querySelectorAll("button")) {
    button.setAttribute("aria-pressed", button.dataset.sample === activeSample ? "true" : "false");
  }
  const loaded = SAMPLE_BORROWERS.find((sample) => sample.id === activeSample);
  status.textContent = loaded ? `Showing ${loaded.name}. ${loaded.blurb}` : "Custom inputs. Sample profiles are fictional.";

  const borrower = readBorrower();
  if (typeof borrower === "string") {
    results.replaceChildren(el("h2", undefined, "Score"), alertMessage(borrower));
    results.querySelector("h2")?.setAttribute("id", "score-results-heading");
    factorsPanel.replaceChildren();
    return;
  }
  const scored = scoreBorrower(borrower);
  if (!scored.ok) {
    results.replaceChildren(el("h2", undefined, "Score"), alertMessage(scored.error));
    results.querySelector("h2")?.setAttribute("id", "score-results-heading");
    factorsPanel.replaceChildren();
    return;
  }
  const value = scored.value;
  const heading = el("h2", undefined, "Score");
  heading.id = "score-results-heading";
  const letter = el("div", "grade-letter", value.grade.letter);
  letter.setAttribute("data-result", "grade");
  const scoreText = el("p", "grade-score", number(value.score, 1));
  scoreText.setAttribute("data-result", "score");
  const lockup = nest(
    "div",
    "grade-lockup",
    letter,
    nest("div", undefined, el("p", "grade-kicker", "Weighted score, 0–100"), scoreText, el("p", undefined, `${value.grade.label} capacity`)),
  );
  const rationale = el("p", "rationale", value.rationale);
  const live = el("div");
  live.setAttribute("aria-live", "polite");
  live.append(lockup, rationale);
  const terms = value.factors.map((factor) => `${factor.weight}×${factor.score.toFixed(1)}`).join(" + ");
  results.replaceChildren(heading, live, formula(`Composite = (${terms}) / ${weightTotal()} = ${value.score.toFixed(1)}`));

  const factorHeading = el("h2", undefined, "Factor scores");
  factorHeading.id = "factor-heading";
  const list = el("div", "factor-list");
  for (const factor of value.factors) {
    const bar = el("div", "bar");
    bar.setAttribute("role", "meter");
    bar.setAttribute("aria-valuemin", "0");
    bar.setAttribute("aria-valuemax", "100");
    bar.setAttribute("aria-valuenow", factor.score.toFixed(1));
    bar.setAttribute("aria-label", `${factor.label} score`);
    const fill = document.createElement("span");
    fill.style.width = `${Math.max(0, Math.min(100, factor.score))}%`;
    bar.append(fill);
    const title = nest("div", undefined, el("strong", undefined, factor.label), el("p", "hint", `${factor.displayValue} · weight ${factor.weight}`));
    list.append(nest("div", "factor", title, bar, el("div", "factor-score", factor.score.toFixed(1)), el("p", "hint", factor.commentary)));
  }
  factorsPanel.replaceChildren(factorHeading, list);
}

buildForm();
renderMethod();
refresh();
