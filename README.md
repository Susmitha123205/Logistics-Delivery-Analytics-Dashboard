# TalentPulse — AI-Powered Recruitment Intelligence Platform

A portfolio-ready, full-stack HR analytics application demonstrating CSV data validation, configurable data cleaning, KPI tracking with exact denominators, interactive filtering, Recharts visualizations, live applicant management, and data-grounded AI business insights.

## Features
- **Executive Overview**: 6 dynamic KPI cards (`Total Applicants`, `Selected Candidates`, `Rejected Candidates`, `Shortlisted Candidates`, `Pending Applications`, `Overall Selection Rate`), data-quality summary strip, monthly trend line chart, recruitment status donut chart, and role pipeline snapshot table.
- **Applicant Management**: Interactive table (`Candidate ID`, `Candidate Name`, `Email`, `Job Role`, `Experience`, `Application Date`, `Screening Score`, `Recruitment Status`) with live search, sorting on every column, inline status updates (instantly recalculating all KPIs and charts), Add Applicant modal, slide-over candidate detail drawer, pagination, and filtered CSV export.
- **Recruitment Analytics (Recharts)**:
  - Applications by Job Role (stacked bar)
  - Recruitment Status Distribution (donut + breakdown)
  - Monthly Application Trends (line chart)
  - Selection Rate by Job Role (with `n < 5` low-sample flagging)
  - Candidate Experience Distribution (stacked bar across 5 bands)
  - Screening Score Analysis (score band histogram + average score by outcome)
- **CSV Upload & Data Cleaning**:
  - Built-in 144-row realistic sample dataset loaded automatically on launch.
  - Flexible alias matching across 10 canonical HR columns.
  - Missing-value detection (`""`, `null`, `NA`, `N/A`, `none`, `-`), duplicate detection, date/numeric/email validation, and status label normalization.
  - Toggleable cleaning rules (`removeDuplicates`, `normalizeStatuses`, `trimAndFormatText`, `dropInvalidScores`, `dropInvalidExperience`, `fillMissingLabels`) that update all dashboards live without deleting raw rows.
  - Audit preview with **Flagged**, **Cleaned**, and **All raw** views, plus cleaned CSV export.
- **Global Filters**: Filter by **Job Role**, **Recruitment Status**, **Experience Level**, and **Application Date** range — dynamically updating KPIs, charts, applicant list, and AI insight context.
- **AI-Powered Insights (Server-Side Gemini API)**: Generates executive summary, highest-volume roles, low selection-rate roles, bottlenecks, screening score analysis, recommendations, and data limitations strictly from the active filtered metrics (`seed: 42`), plus grounded recruiter Q&A and a KPI definitions audit table.

## KPI Formulas
| KPI | Formula |
| --- | --- |
| Total Applicants | Count of cleaned records matching active filters |
| Selected / Shortlisted / Pending / Rejected | Count per normalized `Recruitment_Status` |
| Overall Selection Rate | `Selected Candidates ÷ Total Applicants × 100` |
| Decided Selection Rate *(context)* | `Selected ÷ (Selected + Rejected) × 100` |
| Average Screening Score | Mean of valid `Screening_Score` values (`0–100`) |
| Average Experience | Mean of valid `Experience` values (`0–50` yrs) |

## Tech Stack
- **Frontend**: React 19, TypeScript, Tailwind CSS v4, Recharts, PapaParse, Lucide React
- **Server**: Node.js, Express, Vite, `@google/genai` (`gemini-helium` via Interactions API)
- **Persistence**: `localStorage` for uploaded datasets, cleaning toggles, and applicant updates
- **Testing**: `node:test` via `tsx`

## Run Locally in VS Code
1. Open the project folder in VS Code and open the integrated terminal.
2. Install dependencies (use `--legacy-peer-deps` if npm reports a peer conflict on `esbuild`):
   ```bash
   npm install
   ```
3. *(Optional, required only for AI Insights)* Copy `.env.example` to `.env` and add `GEMINI_API_KEY`:
   - Windows PowerShell: `Copy-Item .env.example .env`
   - macOS / Linux: `cp .env.example .env`
4. Start the app:
   ```bash
   npm run dev
   ```
5. Open **`http://localhost:3000`**.

## Scripts
```bash
npm test      # Run 8 automated data cleaning & KPI tests
npm run lint  # TypeScript strict check (tsc --noEmit)
npm run build # Vite production build
```

## Sample Dataset
`data/sample_recruitment_data.csv` contains **144 raw rows** (`140` unique candidates + `4` intentional duplicate IDs), missing tokens (`""`, `NA`, `null`, `N/A`), inconsistent status casing/aliases (`SELECTED`, `pending`, `In Review`, `shortlist`, `rejected`), invalid dates (`bad-date`, `2026-02-30`), out-of-range score (`125`), non-numeric score (`not-a-score`), negative experience (`-2`), and an invalid email (`not-an-email`) to demonstrate real-world HR data cleaning.
