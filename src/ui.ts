export function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className?: string,
  text?: string,
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

export function nest(
  tag: keyof HTMLElementTagNameMap,
  className: string | undefined,
  ...children: Array<Node | string>
): HTMLElement {
  const node = el(tag, className);
  for (const child of children) node.append(child);
  return node;
}

export function stat(label: string, value: string): HTMLElement {
  const wrap = el("div", "stat");
  wrap.append(el("b", undefined, value), el("span", undefined, label));
  return wrap;
}

export function statGrid(stats: HTMLElement[]): HTMLElement {
  const grid = el("div", "stat-grid");
  grid.append(...stats);
  return grid;
}

export function formula(text: string): HTMLElement {
  return el("p", "formula", text);
}

export function alertMessage(message: string): HTMLElement {
  const node = el("p", "error", message);
  node.setAttribute("role", "alert");
  return node;
}

export function dataTable(headers: string[], rows: string[][], caption?: string): HTMLElement {
  const wrap = el("div", "table-wrap");
  const table = document.createElement("table");
  const thead = document.createElement("thead");
  const headRow = document.createElement("tr");
  for (const header of headers) headRow.append(el("th", undefined, header));
  thead.append(headRow);
  const tbody = document.createElement("tbody");
  for (const row of rows) {
    const tr = document.createElement("tr");
    for (const cell of row) tr.append(el("td", undefined, cell));
    tbody.append(tr);
  }
  table.append(thead, tbody);
  if (caption) {
    const cap = el("caption", undefined, caption);
    table.append(cap);
  }
  wrap.append(table);
  return wrap;
}
