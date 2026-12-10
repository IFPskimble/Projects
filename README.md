# Projects

Public project site for [Seth Kimble](https://github.com/IFPskimble), an accountant and small-business advisor. The site is a shelf of interactive tools for credit, calculation, and valuation. Every tool runs in the browser. The figures are samples, or numbers you type in. Nothing here is client work, and none of it is financial advice.

After GitHub Pages is enabled, the site is published at [https://ifpskimble.github.io/Projects/](https://ifpskimble.github.io/Projects/).

## What's here

### Lender Scoring Model

A small-business scorecard. Eight factors — DSCR, leverage (debt/EBITDA), liquidity (current ratio), time in business, owner credit score, collateral coverage, industry risk, and revenue trend — are scored from published breakpoints and combined with published weights. The page shows a 0–100 score, a letter grade, a plain-English rationale, and the full scale. Three fictional borrower profiles can be loaded.

### Business Calculators

Six calculators, each with the formula next to the result:

- Loan amortization with an interest-only period and a balloon if maturity is shorter than the amortization term
- DSCR and maximum loan size, plus an optional proposed-loan check
- Break-even and contribution margin, including a target profit and margin of safety
- Cash conversion cycle and net working capital
- An illustrative SBA 7(a)-style payment, with a fixed teaching fee schedule (not the current SBA notice)
- Lease versus buy, comparing after-tax present value over a hold period

### Simplified Valuation Models

Educational sketches for a fictional owner-operated business, explicitly not an appraisal:

- SDE or EBITDA multiple, with editable add-backs
- A simple discounted cash flow with growth, an explicit forecast, a discount rate, and either Gordon growth or an exit multiple
- An asset approach (fair value = book + adjustment)
- A football-field range chart across the methods that ran

## Run locally

Requires Node.js 22 or newer.

```bash
npm install
npm test
npm start
```

`npm start` and `npm run dev` are the same command. Open [http://127.0.0.1:5173/Projects/](http://127.0.0.1:5173/Projects/). A request to `http://127.0.0.1:5173/` is redirected there. The `/Projects/` base path matches the GitHub project-site URL, so asset and page links behave the same locally and in production.

```bash
npm run build
npm run preview
```

The production build is written to `dist/`. Preview it at [http://localhost:4173/Projects/](http://localhost:4173/Projects/).

## Add a project

The home page does not hard-code the cards. It renders `src/data/projects.ts`.

1. Add an object to `src/data/projects.ts` with a unique `slug`, title, summary, tags, and `href` of `projects/<slug>/`.
2. Create `projects/<slug>/index.html`. Copy an existing project page, keep the shared header, footer, and disclaimer, and point the module script at a new file under `src/pages/`.
3. Put calculations in `src/lib/` as plain functions that return numbers and a `Result` for validation errors. Keep the page module responsible for the DOM only.
4. Add unit tests in `tests/` that lock the math with hand-checked values, not just a second copy of the same formula.
5. Run `npm test` and `npm run build`.

Vite picks up every `projects/<slug>/index.html` automatically. Use relative links between pages (or `import.meta.env.BASE_URL` when building a URL in script) so the site keeps working under `/Projects/`.

## Deploy

[`.github/workflows/pages.yml`](.github/workflows/pages.yml) installs dependencies, runs the tests, builds the site, and deploys `dist/` to GitHub Pages with `actions/deploy-pages` on every push to `main`.

One-time repository settings:

1. **Settings → Pages → Build and deployment → Source: GitHub Actions.** Pull request checks only install, test, and build, so they pass before Pages exists. The deploy job on `main` asks `actions/configure-pages` to enable the site; if that step is refused, set the source here and re-run the workflow. The first successful deploy creates the `github-pages` environment.
2. The repository needs to be **public**, or on a GitHub plan that allows Pages for private repositories. A private repository on GitHub Free will not serve the site.

The Vite `base` is `/Projects/` because this is a project site (`https://<user>.github.io/Projects/`), not a user site at the domain root.

## Stack

TypeScript, Vite, and Vitest. There is no runtime dependency and no backend. Shared visual styles live in `src/styles.css`.

## Disclaimer

Educational tools only. They use sample or hypothetical inputs, and they are not financial, tax, credit, legal, or valuation advice. Nothing here is an appraisal or a credit decision.
