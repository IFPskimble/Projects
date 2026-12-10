import {
  LEASE_ASSUMPTIONS,
  SAMPLE_AMORTIZATION,
  SAMPLE_BREAK_EVEN,
  SAMPLE_CASH_CYCLE,
  SAMPLE_DSCR,
  SAMPLE_LEASE,
  SAMPLE_SBA,
  SBA_FEE_TIERS,
  SBA_NOTE,
  SBA_SHORT_TERM_FEE_RATE,
  SBA_SMALL_LOAN_MAX,
  amortization,
  breakEven,
  breakEvenNarrative,
  cashConversion,
  cashCycleNarrative,
  leaseVsBuy,
  levelPayment,
  sbaEstimate,
  sizeDebt,
} from "../lib/calculators";
import { flexibleNumber, money, multiple, number, parseNumber, signedPercent } from "../lib/format";
import { renderRelated } from "../related";
import { alertMessage, dataTable, el, formula, nest, stat, statGrid } from "../ui";

renderRelated("business-calculators", document.querySelector("#related"));

interface FieldSpec {
  key: string;
  label: string;
  hint?: string;
  wide?: boolean;
  kind?: "checkbox";
}

interface View {
  results: HTMLElement;
  method: HTMLElement;
}

interface Calculator {
  id: string;
  label: string;
  fields: FieldSpec[];
  initial: () => Record<string, string>;
  render: (values: Record<string, string>, view: View) => void;
}

const tool = document.querySelector("#tool");
if (!(tool instanceof HTMLElement)) throw new Error("Missing calculator mount.");

const tablist = el("div", "tablist");
tablist.setAttribute("role", "tablist");
tablist.setAttribute("aria-label", "Calculators");
const layout = el("div", "tool-grid");
const form = document.createElement("form");
form.className = "panel";
form.noValidate = true;
form.addEventListener("submit", (event) => event.preventDefault());
const results = el("section", "panel results");
results.id = "calc-results";
results.setAttribute("role", "tabpanel");
const method = el("section", "panel method");
layout.append(form, results);
tool.append(nest("div", "tool", tablist, layout, method));

function strings(source: object): Record<string, string> {
  const values: Record<string, string> = {};
  for (const [key, value] of Object.entries(source)) {
    if (value === null || value === undefined) values[key] = "";
    else if (typeof value === "boolean") values[key] = String(value);
    else values[key] = String(value);
  }
  return values;
}

function heading(parent: HTMLElement, id: string, text: string): void {
  const node = el("h2", undefined, text);
  node.id = id;
  parent.append(node);
}

function showError(view: View, title: string, message: string, methodNodes: Node[]): void {
  view.results.replaceChildren();
  heading(view.results, "calc-result-title", title);
  view.results.append(alertMessage(message));
  view.method.replaceChildren(...methodNodes);
}

const calculators: Calculator[] = [
  {
    id: "amortization",
    label: "Amortization",
    fields: [
      { key: "principal", label: "Principal", hint: "Amount borrowed." },
      { key: "annualRatePercent", label: "Annual interest rate (%)", hint: "Nominal annual rate, compounded monthly in this model." },
      { key: "amortizationMonths", label: "Amortization (months)", hint: "Term used to set the principal-and-interest payment." },
      { key: "interestOnlyMonths", label: "Interest-only months", hint: "Opening months that pay interest and no principal." },
      { key: "maturityMonths", label: "Maturity (months)", hint: "When the remaining balance is due. Shorter than amortization creates a balloon.", wide: true },
    ],
    initial: () => strings(SAMPLE_AMORTIZATION),
    render: renderAmortization,
  },
  {
    id: "dscr",
    label: "DSCR & loan size",
    fields: [
      { key: "cashFlow", label: "Annual cash flow for debt service", hint: "EBITDA, SDE, or another cash-flow figure you are using consistently." },
      { key: "targetDscr", label: "Target minimum DSCR", hint: "Cash flow divided by total annual debt service." },
      { key: "existingAnnualDebtService", label: "Existing annual debt service", hint: "Debt payments that stay in place." },
      { key: "annualRatePercent", label: "Annual interest rate (%)" },
      { key: "amortizationMonths", label: "Amortization (months)" },
      { key: "proposedLoan", label: "Proposed new loan", hint: "Optional. Leave blank to size only the maximum.", wide: true },
    ],
    initial: () => strings({ ...SAMPLE_DSCR, proposedLoan: SAMPLE_DSCR.proposedLoan ?? "" }),
    render: renderDscr,
  },
  {
    id: "break-even",
    label: "Break-even",
    fields: [
      { key: "price", label: "Price per unit" },
      { key: "variableCost", label: "Variable cost per unit" },
      { key: "fixedCosts", label: "Fixed costs", hint: "Costs that do not change with the units in this illustration." },
      { key: "targetProfit", label: "Target profit", hint: "Use zero to stop at break-even." },
      { key: "expectedUnits", label: "Expected unit sales", hint: "Optional. Used for margin of safety.", wide: true },
    ],
    initial: () => strings({ ...SAMPLE_BREAK_EVEN, expectedUnits: SAMPLE_BREAK_EVEN.expectedUnits ?? "" }),
    render: renderBreakEven,
  },
  {
    id: "cash-cycle",
    label: "Cash conversion",
    fields: [
      { key: "revenue", label: "Annual revenue" },
      { key: "cogs", label: "Annual COGS", hint: "Cost of goods sold, used for inventory and payable days." },
      { key: "receivables", label: "Accounts receivable", hint: "A point-in-time balance. Average balances would be more refined." },
      { key: "inventory", label: "Inventory" },
      { key: "payables", label: "Accounts payable" },
      { key: "days", label: "Day count", hint: "365 is the usual simple year." },
    ],
    initial: () => strings({ ...SAMPLE_CASH_CYCLE, days: 365 }),
    render: renderCashCycle,
  },
  {
    id: "sba",
    label: "SBA 7(a)-style",
    fields: [
      { key: "proceeds", label: "Amount the business needs", hint: "Cash the business wants before the guaranty fee." },
      { key: "annualRatePercent", label: "Annual interest rate (%)" },
      { key: "termMonths", label: "Term (months)", hint: "Fully amortizing estimate. 12 months or less uses the short-term fee." },
      { key: "financeFee", label: "Finance the guaranty fee into the note", kind: "checkbox", wide: true },
    ],
    initial: () => strings(SAMPLE_SBA),
    render: renderSba,
  },
  {
    id: "lease",
    label: "Lease vs buy",
    fields: [
      { key: "years", label: "Hold period (years)" },
      { key: "discountRatePercent", label: "After-tax discount rate (%)" },
      { key: "taxRatePercent", label: "Tax rate (%)" },
      { key: "assetCost", label: "Asset cost" },
      { key: "downPayment", label: "Down payment", hint: "The rest is financed." },
      { key: "loanRatePercent", label: "Loan interest rate (%)" },
      { key: "loanTermYears", label: "Loan term (years)" },
      { key: "depreciationYears", label: "Straight-line life (years)" },
      { key: "salvageValue", label: "Salvage value", hint: "What you could sell the asset for at the end of the hold." },
      { key: "buyMaintenance", label: "Annual maintenance if owned" },
      { key: "annualLeasePayment", label: "Annual lease payment" },
      { key: "leaseUpfront", label: "Upfront lease cost" },
      { key: "leaseMaintenance", label: "Annual lease maintenance" },
      { key: "leasePurchaseOption", label: "Purchase option at the end", hint: "Zero means the asset is returned.", wide: true },
    ],
    initial: () => strings(SAMPLE_LEASE),
    render: renderLease,
  },
];

const state: Record<string, Record<string, string>> = {};
for (const calculator of calculators) state[calculator.id] = calculator.initial();

let activeId = calculators.some((calculator) => calculator.id === location.hash.slice(1))
  ? location.hash.slice(1)
  : calculators[0].id;

function activeCalculator(): Calculator {
  return calculators.find((calculator) => calculator.id === activeId) ?? calculators[0];
}

function renderTabs(): void {
  tablist.replaceChildren();
  calculators.forEach((calculator, index) => {
    const button = el("button", undefined, calculator.label);
    button.type = "button";
    button.id = `tab-${calculator.id}`;
    button.setAttribute("role", "tab");
    button.setAttribute("aria-controls", "calc-results");
    button.setAttribute("aria-selected", calculator.id === activeId ? "true" : "false");
    button.tabIndex = calculator.id === activeId ? 0 : -1;
    button.addEventListener("click", () => select(calculator.id));
    button.addEventListener("keydown", (event) => {
      const key = event.key;
      let next = index;
      if (key === "ArrowRight") next = (index + 1) % calculators.length;
      else if (key === "ArrowLeft") next = (index - 1 + calculators.length) % calculators.length;
      else if (key === "Home") next = 0;
      else if (key === "End") next = calculators.length - 1;
      else return;
      event.preventDefault();
      select(calculators[next].id);
      const target = tablist.querySelectorAll("button")[next];
      if (target instanceof HTMLButtonElement) target.focus();
    });
    tablist.append(button);
  });
}

function select(id: string): void {
  activeId = id;
  history.replaceState(null, "", `#${id}`);
  renderTabs();
  renderForm();
  renderOutput();
}

function renderForm(): void {
  const calculator = activeCalculator();
  const values = state[calculator.id];
  form.replaceChildren();
  heading(form, "calc-inputs-heading", `${calculator.label} inputs`);
  form.setAttribute("aria-labelledby", "calc-inputs-heading");
  const reset = el("button", "btn", "Load sample");
  reset.type = "button";
  reset.addEventListener("click", () => {
    state[calculator.id] = calculator.initial();
    renderForm();
    renderOutput();
  });
  form.append(el("p", "hint", "Sample figures are already loaded. Change any input to use your own hypothetical numbers."), reset);
  const grid = el("div", "form-grid");
  for (const field of calculator.fields) {
    if (field.kind === "checkbox") {
      const label = el("label", field.wide ? "check wide" : "check");
      const input = document.createElement("input");
      input.type = "checkbox";
      input.checked = values[field.key] === "true";
      input.addEventListener("change", () => {
        values[field.key] = String(input.checked);
        renderOutput();
      });
      label.append(input, document.createTextNode(field.label));
      grid.append(label);
      continue;
    }
    const label = el("label", field.wide ? "field wide" : "field");
    label.append(el("span", "lbl", field.label));
    const input = document.createElement("input");
    input.type = "text";
    input.inputMode = "decimal";
    input.autocomplete = "off";
    input.spellcheck = false;
    input.value = values[field.key] ?? "";
    input.addEventListener("input", () => {
      values[field.key] = input.value;
      renderOutput();
    });
    label.append(input);
    if (field.hint) label.append(el("span", "hint", field.hint));
    grid.append(label);
  }
  form.append(grid);
}

function renderOutput(): void {
  results.setAttribute("aria-labelledby", `tab-${activeId}`);
  activeCalculator().render(state[activeId], { results, method });
}

function need(values: Record<string, string>, key: string, label: string): number | string {
  const value = parseNumber(values[key] ?? "");
  if (value === null) return `Enter a number for ${label}.`;
  return value;
}

function nums(items: Array<number | string>): number[] | string {
  for (const item of items) {
    if (typeof item === "string") return item;
  }
  return items as number[];
}

function renderAmortization(values: Record<string, string>, view: View): void {
  const symbolic = [
    el("h2", undefined, "How this is calculated"),
    formula(
      "Monthly rate r = annual rate / 12\nInterest-only payment = principal × r\nLevel payment M = P × r(1+r)^n / ((1+r)^n − 1)\nn = amortization months − interest-only months\nIf maturity is shorter than amortization, the unpaid principal at maturity is the balloon, due in addition to that month's payment.",
    ),
    el("p", undefined, "The schedule rounds interest and principal to the cent. When the note runs the full amortization term, the last payment is adjusted so the balance ends at zero."),
  ];
  const principal = need(values, "principal", "principal");
  const rate = need(values, "annualRatePercent", "the interest rate");
  const amortMonths = need(values, "amortizationMonths", "the amortization term");
  const ioMonths = need(values, "interestOnlyMonths", "the interest-only period");
  const maturity = need(values, "maturityMonths", "maturity");
  const parsed = nums([principal, rate, amortMonths, ioMonths, maturity]);
  if (typeof parsed === "string") return showError(view, "Amortization results", parsed, symbolic);
  const [principalN, rateN, amortN, ioN, maturityN] = parsed;
  const result = amortization({
    principal: principalN,
    annualRatePercent: rateN,
    amortizationMonths: amortN,
    interestOnlyMonths: ioN,
    maturityMonths: maturityN,
  });
  if (!result.ok) return showError(view, "Amortization results", result.error, symbolic);
  const value = result.value;
  view.results.replaceChildren();
  heading(view.results, "calc-result-title", "Amortization results");
  const live = el("div");
  live.setAttribute("aria-live", "polite");
  const stats = [
    stat("Amortizing payment", money(value.amortizingPayment, 2)),
    stat("Balloon", money(value.balloon, 2)),
    stat("Total interest", money(value.totalInterest, 2)),
    stat("Total paid", money(value.totalPaid, 2)),
  ];
  if (ioN > 0) stats.unshift(stat("Interest-only payment", money(value.interestOnlyPayment, 2)));
  const payment = stats[0].querySelector("b");
  payment?.setAttribute("data-result", ioN > 0 ? "io-payment" : "amortizing-payment");
  live.append(statGrid(stats));
  view.results.append(live);
  const schedule = dataTable(
    ["Month", "Phase", "Payment", "Interest", "Principal", "Balloon", "Balance"],
    value.rows.map((row) => [
      String(row.month),
      row.phase === "interest-only" ? "Interest only" : "Principal & interest",
      money(row.payment, 2),
      money(row.interest, 2),
      money(row.principal, 2),
      money(row.balloon, 2),
      money(row.balance, 2),
    ]),
    "Balloon is due in addition to that month's payment. Scroll for the full schedule.",
  );
  const n = amortN - ioN;
  const unrounded = levelPayment(principalN, rateN, n);
  const scheduleTitle = el("h2", undefined, "Payment schedule");
  view.method.replaceChildren(
    scheduleTitle,
    schedule,
    ...symbolic,
    formula(
      `r = ${rateN}% / 12\nInterest-only payment = ${money(principalN, 2)} × r = ${money(value.interestOnlyPayment, 2)}\nn = ${amortN} − ${ioN} = ${n}\nUnrounded level payment = ${money(unrounded, 2)}\nSchedule uses ${money(value.amortizingPayment, 2)}, rounded to the cent.`,
    ),
  );
}

function renderDscr(values: Record<string, string>, view: View): void {
  const symbolic = [
    el("h2", undefined, "How this is calculated"),
    formula(
      "DSCR = cash flow available for debt service / total annual debt service\nMax new annual debt service = cash flow / target DSCR − existing debt service\nMax loan = max new annual debt service / (monthly payment on $1 × 12)\nThe monthly payment is the same level-payment formula as the amortization calculator.",
    ),
  ];
  const cashFlow = need(values, "cashFlow", "cash flow");
  const target = need(values, "targetDscr", "the target DSCR");
  const existing = need(values, "existingAnnualDebtService", "existing debt service");
  const rate = need(values, "annualRatePercent", "the interest rate");
  const months = need(values, "amortizationMonths", "the amortization term");
  const parsed = nums([cashFlow, target, existing, rate, months]);
  if (typeof parsed === "string") return showError(view, "Loan-sizing results", parsed, symbolic);
  const [cashFlowN, targetN, existingN, rateN, monthsN] = parsed;
  const proposedRaw = (values.proposedLoan ?? "").trim();
  let proposedLoan: number | null = null;
  if (proposedRaw !== "") {
    proposedLoan = parseNumber(proposedRaw);
    if (proposedLoan === null) return showError(view, "Loan-sizing results", "Enter a proposed loan, or leave it blank.", symbolic);
  }
  const result = sizeDebt({
    cashFlow: cashFlowN,
    targetDscr: targetN,
    existingAnnualDebtService: existingN,
    annualRatePercent: rateN,
    amortizationMonths: monthsN,
    proposedLoan,
  });
  if (!result.ok) return showError(view, "Loan-sizing results", result.error, symbolic);
  const value = result.value;
  view.results.replaceChildren();
  heading(view.results, "calc-result-title", "Loan-sizing results");
  const live = el("div");
  live.setAttribute("aria-live", "polite");
  const stats = [
    stat("Max new annual debt service", money(value.maxNewAnnualDebtService, 0)),
    stat("Maximum new loan", money(value.maxLoan, 0)),
    stat("Payment at that loan", money(value.maxMonthlyPayment, 2)),
  ];
  if (value.proposed) {
    stats.push(stat("Proposed DSCR", value.proposed.dscr === null ? "No debt" : multiple(value.proposed.dscr)));
    stats.push(stat("Meets target", value.proposed.meetsTarget ? "Yes" : "No"));
  }
  live.append(statGrid(stats));
  const sentence =
    value.maxNewAnnualDebtService <= 0
      ? "There is no room for new debt at the target DSCR once existing debt service is counted."
      : `A new loan up to ${money(value.maxLoan, 0)} uses the cash flow allowed by a ${multiple(targetN)} target.`;
  let proposedText = "";
  if (value.proposed?.dscr != null) {
    proposedText = value.proposed.meetsTarget
      ? ` The proposed loan produces ${multiple(value.proposed.dscr)}, which meets the target.`
      : ` The proposed loan produces ${multiple(value.proposed.dscr)}, which is short of the target.`;
  }
  live.append(el("p", "rationale", sentence + proposedText));
  view.results.append(live);
  view.method.replaceChildren(
    ...symbolic,
    formula(
      `Max new annual debt service = ${money(cashFlowN, 0)} / ${number(targetN, 2)} − ${money(existingN, 0)} = ${money(value.maxNewAnnualDebtService, 2)}\nAnnual debt service per $1 = ${number(value.annualDebtServicePerDollar, 6)}\nMax loan = ${money(value.maxNewAnnualDebtService, 2)} / ${number(value.annualDebtServicePerDollar, 6)} = ${money(value.maxLoan, 2)}`,
    ),
  );
}

function renderBreakEven(values: Record<string, string>, view: View): void {
  const symbolic = [
    el("h2", undefined, "How this is calculated"),
    formula(
      "Contribution margin = price − variable cost\nContribution margin ratio = contribution margin / price\nBreak-even units = fixed costs / contribution margin\nBreak-even revenue = break-even units × price\nUnits for a target profit = (fixed costs + target profit) / contribution margin\nMargin of safety = expected units − break-even units",
    ),
  ];
  const price = need(values, "price", "price");
  const variable = need(values, "variableCost", "variable cost");
  const fixed = need(values, "fixedCosts", "fixed costs");
  const target = need(values, "targetProfit", "target profit");
  const parsed = nums([price, variable, fixed, target]);
  if (typeof parsed === "string") return showError(view, "Break-even results", parsed, symbolic);
  const [priceN, variableN, fixedN, targetN] = parsed;
  const expectedRaw = (values.expectedUnits ?? "").trim();
  let expectedUnits: number | null = null;
  if (expectedRaw !== "") {
    expectedUnits = parseNumber(expectedRaw);
    if (expectedUnits === null) return showError(view, "Break-even results", "Enter expected unit sales, or leave the field blank.", symbolic);
  }
  const result = breakEven({ price: priceN, variableCost: variableN, fixedCosts: fixedN, targetProfit: targetN, expectedUnits });
  if (!result.ok) return showError(view, "Break-even results", result.error, symbolic);
  const value = result.value;
  view.results.replaceChildren();
  heading(view.results, "calc-result-title", "Break-even results");
  const live = el("div");
  live.setAttribute("aria-live", "polite");
  const stats = [
    stat("Contribution per unit", money(value.contributionPerUnit, 2)),
    stat("Contribution ratio", signedPercent(value.contributionRatio * 100, 1).replace("+", "")),
    stat("Break-even units", flexibleNumber(value.breakEvenUnits)),
    stat("Break-even revenue", money(value.breakEvenRevenue, 0)),
    stat("Units for target profit", flexibleNumber(value.unitsForTarget)),
    stat("Revenue for target profit", money(value.revenueForTarget, 0)),
  ];
  if (value.expected) {
    stats.push(stat("Profit at expected sales", money(value.expected.profit, 0)));
    stats.push(stat("Margin of safety", flexibleNumber(value.expected.marginOfSafetyUnits) + " units"));
  }
  live.append(statGrid(stats), el("p", "rationale", breakEvenNarrative(value)));
  view.results.append(live);
  view.method.replaceChildren(
    ...symbolic,
    formula(
      `Contribution = ${money(priceN, 2)} − ${money(variableN, 2)} = ${money(value.contributionPerUnit, 2)}\nBreak-even units = ${money(fixedN, 2)} / ${money(value.contributionPerUnit, 2)} = ${flexibleNumber(value.breakEvenUnits)}\nUnits for target profit = (${money(fixedN, 2)} + ${money(targetN, 2)}) / ${money(value.contributionPerUnit, 2)} = ${flexibleNumber(value.unitsForTarget)}`,
    ),
  );
}

function renderCashCycle(values: Record<string, string>, view: View): void {
  const symbolic = [
    el("h2", undefined, "How this is calculated"),
    formula(
      "DSO = receivables / revenue × days\nDIO = inventory / COGS × days\nDPO = payables / COGS × days\nCash conversion cycle = DSO + DIO − DPO\nNet working capital = receivables + inventory − payables",
    ),
    el("p", undefined, "This uses the balances you enter as a simple snapshot. A tighter measure would use average balances over the year."),
  ];
  const revenue = need(values, "revenue", "revenue");
  const cogs = need(values, "cogs", "COGS");
  const receivables = need(values, "receivables", "receivables");
  const inventory = need(values, "inventory", "inventory");
  const payables = need(values, "payables", "payables");
  const days = need(values, "days", "the day count");
  const parsed = nums([revenue, cogs, receivables, inventory, payables, days]);
  if (typeof parsed === "string") return showError(view, "Cash-cycle results", parsed, symbolic);
  const [revenueN, cogsN, receivablesN, inventoryN, payablesN, daysN] = parsed;
  const result = cashConversion({
    revenue: revenueN,
    cogs: cogsN,
    receivables: receivablesN,
    inventory: inventoryN,
    payables: payablesN,
    days: daysN,
  });
  if (!result.ok) return showError(view, "Cash-cycle results", result.error, symbolic);
  const value = result.value;
  view.results.replaceChildren();
  heading(view.results, "calc-result-title", "Cash-cycle results");
  const live = el("div");
  live.setAttribute("aria-live", "polite");
  live.append(
    statGrid([
      stat("DSO", `${number(value.dso, 1)} days`),
      stat("DIO", `${number(value.dio, 1)} days`),
      stat("DPO", `${number(value.dpo, 1)} days`),
      stat("Cash conversion cycle", `${number(value.cashConversionCycle, 1)} days`),
      stat("Net working capital", money(value.netWorkingCapital, 0)),
      stat("Working capital / revenue", signedPercent(value.nwcToRevenue * 100, 1).replace("+", "")),
    ]),
    el("p", "rationale", cashCycleNarrative(value.cashConversionCycle)),
  );
  view.results.append(live);
  view.method.replaceChildren(
    ...symbolic,
    formula(
      `DSO = ${money(receivablesN, 0)} / ${money(revenueN, 0)} × ${daysN} = ${number(value.dso, 2)}\nDIO = ${money(inventoryN, 0)} / ${money(cogsN, 0)} × ${daysN} = ${number(value.dio, 2)}\nDPO = ${money(payablesN, 0)} / ${money(cogsN, 0)} × ${daysN} = ${number(value.dpo, 2)}\nCycle = ${number(value.dso, 2)} + ${number(value.dio, 2)} − ${number(value.dpo, 2)} = ${number(value.cashConversionCycle, 2)} days`,
    ),
  );
}

function renderSba(values: Record<string, string>, view: View): void {
  const tiers = document.createElement("ul");
  for (const tier of SBA_FEE_TIERS) {
    tiers.append(el("li", undefined, `${tier.label}: ${(tier.rate * 100).toFixed(2)}%`));
  }
  const symbolic = [
    el("h2", undefined, "How this is calculated"),
    el("p", undefined, SBA_NOTE),
    el(
      "p",
      undefined,
      `Guaranty is 85% of the note up to ${money(SBA_SMALL_LOAN_MAX, 0)} and 75% above that. The upfront fee is charged on the guaranteed portion. Terms of 12 months or less use a flat ${(SBA_SHORT_TERM_FEE_RATE * 100).toFixed(2)}% fee. Longer terms use the tiers below.`,
    ),
    tiers,
    formula(
      "If the fee is financed, the note is solved so note − fee(note) = proceeds.\nMonthly payment is the standard fully amortizing payment on the note.\nTotal interest ≈ payment × months − note, before a final-cent adjustment.",
    ),
  ];
  const proceeds = need(values, "proceeds", "proceeds");
  const rate = need(values, "annualRatePercent", "the interest rate");
  const term = need(values, "termMonths", "the term");
  const parsed = nums([proceeds, rate, term]);
  if (typeof parsed === "string") return showError(view, "SBA-style results", parsed, symbolic);
  const [proceedsN, rateN, termN] = parsed;
  const result = sbaEstimate({
    proceeds: proceedsN,
    annualRatePercent: rateN,
    termMonths: termN,
    financeFee: values.financeFee === "true",
  });
  if (!result.ok) return showError(view, "SBA-style results", result.error, symbolic);
  const value = result.value;
  view.results.replaceChildren();
  heading(view.results, "calc-result-title", "SBA-style results");
  const live = el("div");
  live.setAttribute("aria-live", "polite");
  live.append(
    statGrid([
      stat("Guaranty", signedPercent(value.guaranteeRate * 100, 0).replace("+", "")),
      stat("Guaranteed amount", money(value.guaranteedAmount, 0)),
      stat("Upfront fee", money(value.fee, 2)),
      stat("Note amount", money(value.noteAmount, 2)),
      stat("Monthly payment", money(value.monthlyPayment, 2)),
      stat("Total interest", money(value.totalInterest, 0)),
    ]),
    el(
      "p",
      "rationale",
      value.feeFinanced
        ? "The fee is financed, so the note is larger than the cash the business receives."
        : "The fee is paid in cash, so the note equals the proceeds and the fee is extra cash at closing.",
    ),
  );
  if (value.aboveTypicalProgramMax) {
    live.append(el("p", "hint", "Many 7(a) loans are capped at $5 million. This tool still runs the arithmetic above that line."));
  }
  view.results.append(live);
  view.method.replaceChildren(
    ...symbolic,
    formula(
      `Note = ${money(value.noteAmount, 2)}\nFee = ${money(value.fee, 2)}\nProceeds after a financed fee, or before a cash fee = ${money(value.noteAmount - (value.feeFinanced ? value.fee : 0), 2)}\nMonthly payment = ${money(value.monthlyPayment, 2)}`,
    ),
  );
}

function preferenceSentence(preferred: "buy" | "lease" | "tie", advantage: number): string {
  if (preferred === "tie") return "The present values match within a dollar on these assumptions.";
  const which = preferred === "buy" ? "Buying" : "Leasing";
  return `${which} has the higher present value by ${money(advantage, 0)}. Higher means less costly here, because both results are costs.`;
}

function renderLease(values: Record<string, string>, view: View): void {
  const assumptions = document.createElement("ul");
  for (const item of LEASE_ASSUMPTIONS) assumptions.append(el("li", undefined, item));
  const symbolic = [
    el("h2", undefined, "How this is calculated"),
    assumptions,
    formula(
      "NPV = Σ CF_t / (1 + d)^t, with the down payment or upfront cost at t = 0.\nEquivalent annual cost = −NPV / annuity factor.\nAnnuity factor = (1 − (1 + d)^(−n)) / d.",
    ),
  ];
  const keys = [
    ["years", "the hold period"],
    ["discountRatePercent", "the discount rate"],
    ["taxRatePercent", "the tax rate"],
    ["assetCost", "the asset cost"],
    ["downPayment", "the down payment"],
    ["loanRatePercent", "the loan rate"],
    ["loanTermYears", "the loan term"],
    ["depreciationYears", "the depreciation life"],
    ["salvageValue", "salvage value"],
    ["buyMaintenance", "buy-side maintenance"],
    ["annualLeasePayment", "the lease payment"],
    ["leaseUpfront", "the upfront lease cost"],
    ["leaseMaintenance", "lease maintenance"],
    ["leasePurchaseOption", "the purchase option"],
  ] as const;
  const parsed: Record<string, number> = {};
  for (const [key, label] of keys) {
    const value = need(values, key, label);
    if (typeof value === "string") return showError(view, "Lease versus buy", value, symbolic);
    parsed[key] = value;
  }
  const result = leaseVsBuy({
    years: parsed.years,
    discountRatePercent: parsed.discountRatePercent,
    taxRatePercent: parsed.taxRatePercent,
    assetCost: parsed.assetCost,
    downPayment: parsed.downPayment,
    loanRatePercent: parsed.loanRatePercent,
    loanTermYears: parsed.loanTermYears,
    depreciationYears: parsed.depreciationYears,
    salvageValue: parsed.salvageValue,
    buyMaintenance: parsed.buyMaintenance,
    annualLeasePayment: parsed.annualLeasePayment,
    leaseUpfront: parsed.leaseUpfront,
    leaseMaintenance: parsed.leaseMaintenance,
    leasePurchaseOption: parsed.leasePurchaseOption,
  });
  if (!result.ok) return showError(view, "Lease versus buy", result.error, symbolic);
  const value = result.value;
  view.results.replaceChildren();
  heading(view.results, "calc-result-title", "Lease versus buy");
  const live = el("div");
  live.setAttribute("aria-live", "polite");
  live.append(
    statGrid([
      stat("Loan amount", money(value.loanAmount, 0)),
      stat("Monthly loan payment", money(value.monthlyLoanPayment, 2)),
      stat("Buy NPV", money(value.buyNpv, 0)),
      stat("Lease NPV", money(value.leaseNpv, 0)),
      stat("Buy equivalent annual cost", money(value.buyEac, 0)),
      stat("Lease equivalent annual cost", money(value.leaseEac, 0)),
    ]),
    el("p", "rationale", preferenceSentence(value.preferred, value.npvAdvantage)),
  );
  view.results.append(live);
  const cashFlowTitle = el("h2", undefined, "Year-by-year cash flows");
  view.method.replaceChildren(
    cashFlowTitle,
    dataTable(
      ["Year", "Buy cash flow", "Lease cash flow", "Interest", "Principal", "Depreciation", "Book value"],
      value.yearsDetail.map((row) => [
        String(row.year),
        money(row.buyCashFlow, 0),
        money(row.leaseCashFlow, 0),
        money(row.interest, 0),
        money(row.principal, 0),
        money(row.depreciation, 0),
        money(row.bookValue, 0),
      ]),
      "Cash flows are after tax. Year 0 is the down payment or the upfront lease cost.",
    ),
    ...symbolic,
  );
}

renderTabs();
renderForm();
renderOutput();
