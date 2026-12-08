import { flexibleNumber, money, parseNumber } from "../lib/format";
import {
  RANGE_NOTE,
  SAMPLE_ASSETS,
  SAMPLE_DCF,
  SAMPLE_EBITDA_ADD_BACKS,
  SAMPLE_LIABILITIES,
  SAMPLE_MULTIPLE,
  SAMPLE_SDE_ADD_BACKS,
  VALUATION_NOTE,
  type AddBack,
  type EarningsBasis,
  type NavLine,
  type ValueRange,
  axisBounds,
  barGeometry,
  dcfEquityRange,
  multipleValuation,
  netAssetValue,
  normalizeRange,
  valueDcfFromForm,
} from "../lib/valuation";
import { renderRelated } from "../related";
import { alertMessage, dataTable, el, formula, nest, stat, statGrid } from "../ui";

renderRelated("valuation", document.querySelector("#related"));

const toolMount = document.querySelector("#tool");
if (!(toolMount instanceof HTMLElement)) throw new Error("Missing valuation mount.");
const tool: HTMLElement = toolMount;

const SDE_HINT =
  "Start from net income. Add back owner pay, personal expenses, interest, taxes, depreciation, amortization, and one-time items that belong in seller's discretionary earnings.";
const EBITDA_HINT =
  "Start from EBITDA. Add back only normalization items such as excess owner pay, personal costs, and one-time items. Do not add interest or depreciation again.";

let basis: EarningsBasis = "sde";
let addBacks: AddBack[] = SAMPLE_SDE_ADD_BACKS.map((row) => ({ ...row }));
let assets: NavLine[] = SAMPLE_ASSETS.map((row) => ({ ...row }));
let liabilities: NavLine[] = SAMPLE_LIABILITIES.map((row) => ({ ...row }));

const basisSelect = document.createElement("select");
const baseInput = document.createElement("input");
const lowInput = document.createElement("input");
const midInput = document.createElement("input");
const highInput = document.createElement("input");
const basisHint = el("span", "hint", SDE_HINT);
const addBackMount = el("div");
const marketSlot = el("div");

const yearInput = document.createElement("input");
const growthInput = document.createElement("input");
const yearsInput = document.createElement("input");
const discountInput = document.createElement("input");
const debtInput = document.createElement("input");
const terminalSelect = document.createElement("select");
const terminalGrowthInput = document.createElement("input");
const exitInput = document.createElement("input");
const dcfSlot = el("div");

const assetMount = el("div");
const liabilityMount = el("div");
const assetSlot = el("div");
const summarySlot = el("div");

function numericInput(input: HTMLInputElement, value: string, label: string): void {
  input.type = "text";
  input.inputMode = "decimal";
  input.autocomplete = "off";
  input.spellcheck = false;
  input.value = value;
  input.setAttribute("aria-label", label);
  input.addEventListener("input", () => refresh());
}

function labeled(label: string, input: HTMLInputElement | HTMLSelectElement, hint?: string, wide = false): HTMLLabelElement {
  const wrap = el("label", wide ? "field wide" : "field");
  wrap.append(el("span", "lbl", label), input);
  if (hint) wrap.append(el("span", "hint", hint));
  return wrap;
}

function renderAddBacks(): void {
  addBackMount.replaceChildren();
  addBacks.forEach((row, index) => {
    const label = document.createElement("input");
    label.value = row.label;
    label.autocomplete = "off";
    label.setAttribute("aria-label", `Add-back ${index + 1} description`);
    label.addEventListener("input", () => {
      addBacks[index].label = label.value;
      refresh();
    });
    const amount = document.createElement("input");
    numericInput(amount, String(row.amount), `Add-back ${index + 1} amount`);
    amount.addEventListener("input", () => {
      const parsed = parseNumber(amount.value);
      addBacks[index].amount = parsed === null ? Number.NaN : parsed;
      refresh();
    });
    const remove = el("button", "btn", "Remove");
    remove.type = "button";
    remove.addEventListener("click", () => {
      addBacks.splice(index, 1);
      renderAddBacks();
      refresh();
    });
    addBackMount.append(nest("div", "add-row", label, amount, remove));
  });
}

function renderLines(lines: NavLine[], mount: HTMLElement, kind: "asset" | "liability"): void {
  mount.replaceChildren();
  lines.forEach((line, index) => {
    const label = document.createElement("input");
    label.value = line.label;
    label.autocomplete = "off";
    label.setAttribute("aria-label", `${kind} ${index + 1} description`);
    label.addEventListener("input", () => {
      lines[index].label = label.value;
      refresh();
    });
    const book = document.createElement("input");
    numericInput(book, String(line.book), `${kind} ${index + 1} book amount`);
    book.addEventListener("input", () => {
      const parsed = parseNumber(book.value);
      lines[index].book = parsed === null ? Number.NaN : parsed;
      refresh();
    });
    const adjustment = document.createElement("input");
    numericInput(adjustment, String(line.adjustment), `${kind} ${index + 1} fair-value adjustment`);
    adjustment.addEventListener("input", () => {
      const parsed = parseNumber(adjustment.value);
      lines[index].adjustment = parsed === null ? Number.NaN : parsed;
      refresh();
    });
    const remove = el("button", "btn", "Remove");
    remove.type = "button";
    remove.addEventListener("click", () => {
      lines.splice(index, 1);
      renderLines(lines, mount, kind);
      refresh();
    });
    mount.append(nest("div", "line-row", label, book, adjustment, remove));
  });
}

function loadMultipleSample(next: EarningsBasis): void {
  basis = next;
  basisSelect.value = next;
  if (next === "ebitda") {
    baseInput.value = String(SAMPLE_MULTIPLE.ebitdaBase);
    addBacks = SAMPLE_EBITDA_ADD_BACKS.map((row) => ({ ...row }));
    basisHint.textContent = EBITDA_HINT;
  } else {
    baseInput.value = String(SAMPLE_MULTIPLE.baseEarnings);
    addBacks = SAMPLE_SDE_ADD_BACKS.map((row) => ({ ...row }));
    basisHint.textContent = SDE_HINT;
  }
  lowInput.value = String(SAMPLE_MULTIPLE.lowMultiple);
  midInput.value = String(SAMPLE_MULTIPLE.baseMultiple);
  highInput.value = String(SAMPLE_MULTIPLE.highMultiple);
  renderAddBacks();
}

function loadAllSamples(): void {
  loadMultipleSample("sde");
  yearInput.value = String(SAMPLE_DCF.yearOneCashFlow);
  growthInput.value = String(SAMPLE_DCF.growthPercent);
  yearsInput.value = String(SAMPLE_DCF.years);
  discountInput.value = String(SAMPLE_DCF.discountPercent);
  debtInput.value = String(SAMPLE_DCF.netDebt);
  terminalSelect.value = SAMPLE_DCF.terminalMethod;
  terminalGrowthInput.value = String(SAMPLE_DCF.terminalGrowthPercent);
  exitInput.value = String(SAMPLE_DCF.exitMultiple);
  assets = SAMPLE_ASSETS.map((row) => ({ ...row }));
  liabilities = SAMPLE_LIABILITIES.map((row) => ({ ...row }));
  renderLines(assets, assetMount, "asset");
  renderLines(liabilities, liabilityMount, "liability");
  refresh();
}

function build(): void {
  for (const [value, label] of [
    ["sde", "SDE from net income"],
    ["ebitda", "EBITDA"],
  ] as const) {
    const option = document.createElement("option");
    option.value = value;
    option.textContent = label;
    basisSelect.append(option);
  }
  basisSelect.addEventListener("change", () => {
    loadMultipleSample(basisSelect.value === "ebitda" ? "ebitda" : "sde");
    refresh();
  });
  numericInput(baseInput, String(SAMPLE_MULTIPLE.baseEarnings), "Base earnings");
  numericInput(lowInput, String(SAMPLE_MULTIPLE.lowMultiple), "Low multiple");
  numericInput(midInput, String(SAMPLE_MULTIPLE.baseMultiple), "Base multiple");
  numericInput(highInput, String(SAMPLE_MULTIPLE.highMultiple), "High multiple");

  numericInput(yearInput, String(SAMPLE_DCF.yearOneCashFlow), "Year-1 free cash flow");
  numericInput(growthInput, String(SAMPLE_DCF.growthPercent), "Annual growth percent");
  numericInput(yearsInput, String(SAMPLE_DCF.years), "Forecast years");
  numericInput(discountInput, String(SAMPLE_DCF.discountPercent), "Discount rate percent");
  numericInput(debtInput, String(SAMPLE_DCF.netDebt), "Net debt");
  numericInput(terminalGrowthInput, String(SAMPLE_DCF.terminalGrowthPercent), "Terminal growth percent");
  numericInput(exitInput, String(SAMPLE_DCF.exitMultiple), "Exit multiple");
  for (const [value, label] of [
    ["gordon", "Gordon growth"],
    ["exitMultiple", "Exit multiple on final-year cash flow"],
  ] as const) {
    const option = document.createElement("option");
    option.value = value;
    option.textContent = label;
    terminalSelect.append(option);
  }
  terminalSelect.addEventListener("change", () => refresh());

  const reset = el("button", "btn", "Reload sample company");
  reset.type = "button";
  reset.addEventListener("click", () => loadAllSamples());

  const addAddBack = el("button", "btn", "Add add-back");
  addAddBack.type = "button";
  addAddBack.addEventListener("click", () => {
    addBacks.push({ label: "Additional adjustment", amount: 0 });
    renderAddBacks();
    refresh();
  });
  const addAsset = el("button", "btn", "Add asset");
  addAsset.type = "button";
  addAsset.addEventListener("click", () => {
    assets.push({ label: "New asset", book: 0, adjustment: 0 });
    renderLines(assets, assetMount, "asset");
    refresh();
  });
  const addLiability = el("button", "btn", "Add liability");
  addLiability.type = "button";
  addLiability.addEventListener("click", () => {
    liabilities.push({ label: "New liability", book: 0, adjustment: 0 });
    renderLines(liabilities, liabilityMount, "liability");
    refresh();
  });

  const market = el("section", "panel");
  const marketTitle = el("h2", undefined, "Market multiple");
  marketTitle.id = "market-heading";
  market.setAttribute("aria-labelledby", "market-heading");
  const marketGrid = el("div", "form-grid");
  marketGrid.append(
    labeled("Earnings basis", basisSelect, undefined, true),
    labeled("Base earnings", baseInput, undefined, true),
    labeled("Low multiple", lowInput),
    labeled("Base multiple", midInput),
    labeled("High multiple", highInput),
  );
  market.append(
    marketTitle,
    el(
      "p",
      "hint",
      "A negative add-back is a subtraction, such as the extra salary needed to replace an underpaid owner. Changing the earnings basis loads that basis’s sample add-backs.",
    ),
    basisHint,
    marketGrid,
    el("h3", undefined, "Add-backs"),
    addBackMount,
    addAddBack,
    marketSlot,
  );

  const dcf = el("section", "panel");
  const dcfTitle = el("h2", undefined, "Discounted cash flow");
  dcfTitle.id = "dcf-heading";
  dcf.setAttribute("aria-labelledby", "dcf-heading");
  const dcfGrid = el("div", "form-grid");
  dcfGrid.append(
    labeled("Year-1 free cash flow", yearInput, "Unlevered cash flow to the firm, after a market owner salary and reinvestment."),
    labeled("Annual growth (%)", growthInput, "Applied after year 1. Year 1 is the amount you entered."),
    labeled("Forecast years", yearsInput),
    labeled("Discount rate (%)", discountInput, "A private-company rate is often well above a public-company WACC."),
    labeled("Net debt", debtInput, "Debt minus cash. Use a negative number for net cash.", true),
    labeled("Terminal method", terminalSelect, undefined, true),
    labeled("Terminal growth (%)", terminalGrowthInput, "Used for Gordon growth. Must stay below the discount rate."),
    labeled("Exit multiple", exitInput, "Used when the terminal method is an exit multiple on the final cash flow."),
  );
  dcf.append(dcfTitle, dcfGrid, dcfSlot);

  const asset = el("section", "panel");
  const assetTitle = el("h2", undefined, "Asset approach");
  assetTitle.id = "asset-heading";
  asset.setAttribute("aria-labelledby", "asset-heading");
  asset.append(
    assetTitle,
    el("p", undefined, "Fair value = book amount + adjustment. Use a negative adjustment for items worth less than book, such as stale inventory or doubtful receivables."),
    el("h3", undefined, "Assets"),
    el("p", "hint", "Description, book amount, and fair-value adjustment."),
    assetMount,
    addAsset,
    el("h3", undefined, "Liabilities"),
    liabilityMount,
    addLiability,
    assetSlot,
  );

  const summary = el("aside", "panel val-summary");
  const summaryTitle = el("h2", undefined, "Illustrative range");
  summaryTitle.id = "range-heading";
  summary.setAttribute("aria-labelledby", "range-heading");
  summary.append(summaryTitle, el("p", "callout", VALUATION_NOTE), summarySlot);

  const methods = el("div", "val-methods");
  methods.append(market, dcf, asset);
  const layout = el("div", "val-layout");
  layout.append(methods, summary);
  const root = el("div", "tool");
  root.append(reset, layout);
  tool.append(root);

  renderAddBacks();
  renderLines(assets, assetMount, "asset");
  renderLines(liabilities, liabilityMount, "liability");
}

function read(input: HTMLInputElement): number | null {
  return parseNumber(input.value);
}

function rangeText(low: number, high: number): string {
  const span = normalizeRange(low, high);
  if (Math.abs(span.high - span.low) < 1) return money(span.low, 0);
  return `${money(span.low, 0)} – ${money(span.high, 0)}`;
}

function drawField(ranges: ValueRange[]): HTMLElement {
  const normalized = ranges.map((range) => {
    const span = normalizeRange(range.low, range.high);
    return { ...range, low: span.low, high: span.high };
  });
  const axis = axisBounds(normalized);
  const chart = el("div", "field-chart");
  for (const range of normalized) {
    const track = el("div", "track");
    track.setAttribute("aria-hidden", "true");
    const point = Math.abs(range.high - range.low) < 1;
    if (!point) {
      const bar = el("span", "range-bar");
      const pos = barGeometry(range.low, range.high, axis.min, axis.max);
      bar.style.left = `${pos.leftPct}%`;
      bar.style.width = `${Math.max(pos.widthPct, 0.8)}%`;
      track.append(bar);
    }
    if (range.base !== undefined || point) {
      const tick = el("span", "range-tick");
      const at = point ? range.low : range.base ?? range.low;
      tick.style.left = `${barGeometry(at, at, axis.min, axis.max).leftPct}%`;
      track.append(tick);
    }
    chart.append(nest("div", "field-row", el("span", "field-label", range.label), track, el("span", "field-value", rangeText(range.low, range.high))));
  }
  const scale = el("div", "field-scale");
  scale.append(el("span", undefined, money(axis.min, 0)), el("span", undefined, money(axis.max, 0)));
  chart.append(scale);
  return chart;
}

function refresh(): void {
  const ranges: ValueRange[] = [];
  const baseEarnings = read(baseInput);
  const lowMultiple = read(lowInput);
  const baseMultiple = read(midInput);
  const highMultiple = read(highInput);
  if (baseEarnings === null || lowMultiple === null || baseMultiple === null || highMultiple === null) {
    marketSlot.replaceChildren(alertMessage("Enter base earnings and three multiples."));
  } else {
    const result = multipleValuation({ baseEarnings, addBacks, lowMultiple, baseMultiple, highMultiple });
    if (!result.ok) {
      marketSlot.replaceChildren(alertMessage(result.error));
    } else {
      const value = result.value;
      const adjusted = el("b", undefined, money(value.adjusted, 0));
      adjusted.setAttribute("data-result", "adjusted");
      const grid = statGrid([
        stat("Adjusted earnings", money(value.adjusted, 0)),
        stat("Low value", money(value.low, 0)),
        stat("Base value", money(value.base, 0)),
        stat("High value", money(value.high, 0)),
      ]);
      grid.querySelector(".stat b")?.replaceWith(adjusted);
      const notes = [formula(`Adjusted earnings = ${money(baseEarnings, 2)} + add-backs = ${money(value.adjusted, 2)}\nValue = adjusted earnings × multiple`)];
      if (value.adjusted < 0) {
        notes.push(el("p", "hint", "Negative earnings make a multiple less meaningful. The asset method may be the clearer illustration."));
      }
      if (lowMultiple > highMultiple) {
        notes.push(el("p", "hint", "The low multiple is above the high multiple. The chart uses the smaller and larger results as the range."));
      }
      marketSlot.replaceChildren(grid, ...notes);
      ranges.push({ label: basis === "sde" ? "SDE multiple" : "EBITDA multiple", low: value.low, high: value.high, base: value.base });
    }
  }

  const yearOne = read(yearInput);
  const growth = read(growthInput);
  const years = read(yearsInput);
  const discount = read(discountInput);
  const netDebt = read(debtInput);
  const terminalGrowth = read(terminalGrowthInput);
  const exitMultiple = read(exitInput);
  const terminalMethod = terminalSelect.value === "exitMultiple" ? "exitMultiple" : "gordon";
  if (yearOne === null || growth === null || years === null || discount === null || netDebt === null || terminalGrowth === null || exitMultiple === null) {
    dcfSlot.replaceChildren(alertMessage("Enter every DCF input. Use a negative net debt figure for net cash."));
  } else {
    const form = {
      yearOneCashFlow: yearOne,
      growthPercent: growth,
      years,
      discountPercent: discount,
      terminalMethod,
      terminalGrowthPercent: terminalGrowth,
      exitMultiple,
      netDebt,
    } as const;
    const result = valueDcfFromForm(form);
    const range = dcfEquityRange(form);
    if (!result.ok) {
      dcfSlot.replaceChildren(alertMessage(result.error));
    } else {
      const value = result.value;
      const equity = el("b", undefined, money(value.equityValue, 0));
      equity.setAttribute("data-result", "equity");
      const grid = statGrid([
        stat("Enterprise value", money(value.enterpriseValue, 0)),
        stat("Equity value", money(value.equityValue, 0)),
        stat("Terminal value", money(value.terminalValue, 0)),
        stat("PV of terminal value", money(value.pvTerminal, 0)),
      ]);
      const figures = grid.querySelectorAll(".stat b");
      if (figures[1]) figures[1].replaceWith(equity);
      const terminalFormula =
        terminalMethod === "gordon"
          ? `TV = CF_n × (1 + g) / (r − g) = ${money(value.terminalValue, 0)}`
          : `TV = final cash flow × ${flexibleNumber(exitMultiple)} = ${money(value.terminalValue, 0)}`;
      const pieces = [
        grid,
        dataTable(
          ["Year", "Free cash flow", "Present value"],
          value.years.map((row) => [String(row.year), money(row.cashFlow, 0), money(row.presentValue, 0)]),
          "Cash flows are discounted at the end of each year. The terminal value is discounted from the final year.",
        ),
        formula(`EV = Σ CF_t / (1 + r)^t + TV / (1 + r)^n\n${terminalFormula}\nEquity value = EV − net debt = ${money(value.equityValue, 0)}`),
      ];
      if (terminalMethod === "gordon" && value.years[value.years.length - 1].cashFlow < 0) {
        pieces.push(el("p", "hint", "The last cash flow is negative, so a perpetuity formula is a poor fit. A different forecast would be more useful."));
      }
      dcfSlot.replaceChildren(...pieces);
      if (range.ok) {
        ranges.push({ label: "DCF equity", low: range.value.low, high: range.value.high, base: range.value.base });
      }
    }
  }

  const nav = netAssetValue(assets, liabilities);
  if (!nav.ok) {
    assetSlot.replaceChildren(alertMessage(nav.error));
  } else {
    const navFigure = el("b", undefined, money(nav.value.nav, 0));
    navFigure.setAttribute("data-result", "nav");
    const grid = statGrid([
      stat("Fair assets", money(nav.value.totalAssets, 0)),
      stat("Fair liabilities", money(nav.value.totalLiabilities, 0)),
      stat("Net asset value", money(nav.value.nav, 0)),
    ]);
    const figures = grid.querySelectorAll(".stat b");
    if (figures[2]) figures[2].replaceWith(navFigure);
    assetSlot.replaceChildren(
      grid,
      formula(
        `Fair assets ${money(nav.value.totalAssets, 0)} − fair liabilities ${money(nav.value.totalLiabilities, 0)} = net asset value ${money(nav.value.nav, 0)}`,
      ),
    );
    ranges.push({ label: "Net assets", low: nav.value.nav, high: nav.value.nav, base: nav.value.nav });
  }

  if (ranges.length === 0) {
    summarySlot.replaceChildren(el("p", undefined, "Fix the inputs above to draw the range."));
    return;
  }
  const low = Math.min(...ranges.map((range) => Math.min(range.low, range.high)));
  const high = Math.max(...ranges.map((range) => Math.max(range.low, range.high)));
  const live = el("div");
  live.setAttribute("aria-live", "polite");
  live.append(
    el("p", "rationale", `Across the methods that ran, the illustrative values span ${money(low, 0)} to ${money(high, 0)}.`),
    drawField(ranges),
    el(
      "p",
      "hint",
      "Gold marks are the base case. The DCF bar shades a one-point discount-rate move, plus half a point of terminal growth or one turn of exit multiple. " + RANGE_NOTE,
    ),
  );
  summarySlot.replaceChildren(live);
}

build();
refresh();
