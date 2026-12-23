# FileSure Company Intelligence

FileSure Company Intelligence turns a set of filing records into a readable company overview, financial story, filing history, and searchable source register. The application is a client-side React and TypeScript site built with Vite.

> **Fictional sample data:** Tarangini Packaging Private Limited and every filing and figure supplied for this project are fictional sample data. They are not verified real-world company information. Reported values are presented as supplied; unusual movements are flagged without inferring causes.

## Features

- **Company overview** with the available accounts period, the missing financial year, and a short description of reported revenue movement.
- **Financial story** with revenue and profit charts, year selection, calculated profit margins, and clearly labelled year-over-year comparisons.
- **Company timeline** that presents filing events in date order and allows each event's original source record to be inspected.
- **Filing explorer** with case-insensitive search across filing identifiers, types, dates, financial years, people, lenders, and source fields. Filing type, financial year, and inclusive filing date-range filters can be combined or reset.
- **Data-quality handling** that preserves duplicate and revised records for reference, excludes invalid records from validated analysis, and explains missing or unusual information.
- **Responsive layout** for desktop, tablet, and mobile screens.

## Technology

- React 18 and React DOM
- TypeScript
- Vite
- Tailwind CSS 4 through `@tailwindcss/postcss`
- Recharts for financial charts
- Lucide React for interface icons
- Vitest and jsdom for automated tests

## Run locally

Use a Node.js version compatible with the packages in `package-lock.json` (the project was checked with Node.js 22).

```bash
npm ci
npm run dev
```

Vite prints the local development URL in the terminal.

## Test and build

The commands below are the scripts defined in `package.json`:

```bash
npm test
npm run build
```

`npm test` runs the Vitest suite once. `npm run build` runs the TypeScript project build and then creates the production site in `dist/`. To serve the production build locally:

```bash
npm run preview
```

## Data pipeline and financial methodology

The source file is [`public/data/filings.json`](public/data/filings.json). It is fetched by `src/data/loadFilings.ts` and passed to `src/data/validate.ts` for record-by-record validation. The original JSON is kept as supplied; valid records retain a reference to their raw source object, and invalid records retain their original values and validation messages for inspection.

### Architecture and flow

The app is a static client-side React application. Its data and UI flow is:

1. `src/app/App.tsx` starts in a loading state and calls `loadFilings()` from `src/data/loadFilings.ts`. The loader requests `/data/filings.json`, reports HTTP or JSON parsing failures, and passes parsed input to the dataset analyzer.
2. `src/data/validate.ts` checks source records individually. `src/data/parseDate.ts` accepts the supported source date formats, and `src/data/normalize.ts` converts valid account amounts to INR while retaining their source amounts and units. The analyzer returns validated filings, invalid records with reasons, data-quality issues, selected financial-year filings, and calculated metrics.
3. `src/app/App.tsx` owns the loading, error, and ready states. In the ready state it composes the overview, invalid-record review, financial story, filing explorer, and company timeline.
4. The overview components in `src/features/overview/` summarize available financial history and expose invalid source records. `src/features/financials/FinancialStory.tsx` presents selected financial metrics and the Recharts chart; `growthPresentation.ts` labels and contextualizes calculated changes.
5. `src/features/timeline/timelineData.ts` creates plain-language events from validated source records, and `CompanyTimeline.tsx` renders them chronologically with expandable source details. `FilingExplorer.tsx` uses the separate pure filtering logic in `filterFilings.ts` to combine text, type, year, and date filters without dropping duplicates from the raw filing view.

There is no application backend or remote data API; the browser loads the static JSON asset shipped with the site. Shared record/result types are in `src/types/filing.ts`, and display formatting helpers are in `src/utils/format.ts`.

The validation layer checks each record's shape, filing identifier, supported filing form, filing date, financial year where applicable, and required values. A malformed record is isolated as an invalid record rather than causing the remaining records to be discarded. ISO dates (`YYYY-MM-DD`) and day/month/year dates (`DD/MM/YYYY`) are supported. Unsupported or impossible dates are flagged.

Accounts values retain the reported amount and reported unit and are normalized to INR with these multipliers:

| Reported unit | Multiplier to INR |
| --- | ---: |
| Rupees | 1 |
| Lakhs | 100,000 |
| Crores | 10,000,000 |

The financial chart displays normalized INR lakhs. Expanded filing details and chart tooltips expose original reported values and units.

For each available financial year, headline calculations use one selected Accounts filing. Equivalent duplicate S1081 rows are preserved in the source records and timeline but deduplicated for financial calculations. Where multiple Accounts statements exist for the same year, a filing marked revised takes precedence: S1171 is used for FY 2021–22, while S1166 remains available for reference.

Revenue and profit growth are calculated only where a valid prior-year comparison is available and the financial years are consecutive. No growth is calculated across a missing year. Percentage profit growth is omitted when the previous year's profit is zero or negative; the absolute profit change is shown where available. Profit margin is calculated as profit divided by non-zero revenue. Invalid or unavailable values are not substituted with zero.

## Data-quality observations

These are observations from the supplied fictional source records. The application does not claim that suspicious values are wrong and does not assume an explanation that the source does not provide.

- **FY 2020–21:** no Accounts filing is present. It is shown as unavailable, and growth is not calculated across this gap.
- **S1081:** two source rows share this filing identifier and equivalent financial information. Both remain individually traceable; the filing is counted once in headline financial calculations.
- **FY 2021–22 statements:** S1166 is retained as the earlier filing, and revised S1171 is selected for headline calculations.
- **FY 2023–24 and FY 2024–25:** reported revenue and profit fall sharply in FY 2023–24 and rebound sharply in FY 2024–25. Both movements are flagged for verification. The records give no cause, so none is inferred.
- **Loan chronology:** the repayment record (S1190) is dated 30 June 2019, while the registration record (S1102) is dated 20 January 2020. Both list Sample Bank and INR 12,000,000. The recorded repayment date precedes the recorded registration date; the source does not explain the inconsistency. This is presented as a records chronology conflict, not as a claim about when a loan was actually repaid.
- **Source counts:** the JSON contains 19 raw rows: 10 Accounts rows, 3 annual returns, and 6 other filings. The Accounts count becomes 9 after the duplicate S1081 is deduplicated for financial calculations.

## Project structure

```text
public/
  data/filings.json                 Supplied source dataset
src/
  app/App.tsx                       Application shell and loading states
  data/                             Loading, validation, dates, normalization
  features/financials/              Financial chart and growth presentation
  features/filings/                 Filing search and filters
  features/overview/                Company summary and invalid-record review
  features/timeline/                Filing timeline and event descriptions
  types/filing.ts                   Shared filing and result types
  utils/format.ts                   Display formatting helpers
  main.tsx                          React entry point
  styles.css                        Tailwind import and global theme
tests/
  app.test.ts                       App loading, error, and success heading tests
  filings.test.ts                   Data pipeline, calculations, and explorer tests
index.html
package.json
package-lock.json
postcss.config.js
tsconfig.json
tsconfig.app.json
vite.config.ts
```

## Deploying with Vercel

This project is a Vite static site and is **not currently claimed to be deployed**. After the project is placed in a Git repository, import that repository into Vercel and use:

- **Framework preset:** Vite
- **Install command:** `npm ci`
- **Build command:** `npm run build`
- **Output directory:** `dist`

No backend or environment variables are required by the current application. Vercel will publish the generated static output after a successful build. Confirm the deployed page and `/data/filings.json` are reachable before sharing a public URL.

## Known limitations

- The application reads one static JSON dataset; it has no server-side data service, authentication, editing, or persistence.
- Duplicate S1081 and the loan chronology relationship are detected using the identifiers present in this supplied sample. The current rules are tailored to the known sample observations, not a general-purpose filing reconciliation engine.
- Search and filtering operate on the records already loaded in the browser.
- The production build currently emits a Vite warning because the main JavaScript chunk exceeds 500 kB minified. The latest checked build is approximately 606 kB minified and 176 kB gzip; it succeeds.
