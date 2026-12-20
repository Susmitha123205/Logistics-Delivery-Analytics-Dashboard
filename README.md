# LogiPulse — AI-Powered Logistics & Delivery Analytics Dashboard

A portfolio-ready, full-stack logistics analytics application for monitoring shipments, auditing CSV data quality, calculating delivery KPIs with transparent denominators, analyzing freight costs, and generating grounded operational insights exclusively from uploaded dataset results.

## Business Problem
Logistics teams often rely on spreadsheets with duplicate order IDs, blank cells, inconsistent headers, malformed dates, or ambiguous currency formatting. Making SLA or carrier decisions on unvalidated data hides bottlenecks and misranks delivery partners.

## Project Objective
Provide a transparent, dynamic analytics dashboard where **every KPI, chart, table, and AI insight is calculated exclusively from the user's uploaded CSV dataset**. Missing columns, blank tokens (`""`, `null`, `NA`, `N/A`), duplicate records, and malformed data types are surfaced clearly without silently deleting original records or fabricating placeholder statistics.

## Key Features
- **Overview Dashboard**:
  - 8 dynamic KPI cards (Total Unique Orders, Delivered, Pending, Delayed, Avg Delivery Time, On-Time Delivery %, Total Shipping Cost, Delivery Success Rate) showing exact formulas and denominators.
  - Distinct status separation (`Delivered`, `Delayed`, `Pending`, `Cancelled`, `Other/Unknown`).
  - Monthly delivery trend line chart, delivery status donut chart, delayed cities table with sample-size reliability indicators (`n < 3`), date-verified On-time vs Late summary, and safe top-partner guardrails.
- **CSV Upload & Data Quality**:
  - Drag-and-drop or file picker upload supporting any valid CSV (not just the sample file).
  - Case-, space-, and hyphen-tolerant header alias matching across 12 canonical logistics columns (including currency-suffixed cost headers such as `Shipping_Cost (INR)`).
  - Non-destructive raw record preservation: duplicates and invalid values remain visible for auditability.
  - Missing-value counts (`""`, `null`, `NA`, `N/A`), duplicate `Order_ID` (or full-row) detection, date/numeric validation with offending samples, explicit list of unavailable analyses when columns are missing, and completeness score.
  - Dataset preview with **All rows** and **Flagged only** filter modes, plus CSV export.
- **Interactive Analytics (Recharts)**:
  - 5-KPI summary strip and distinct status breakdown bar.
  - Monthly delivery trends line chart.
  - City-wise delivery stacked bar chart (`Delivered`, `Delayed`, `Pending`, `Cancelled`).
  - Delivery partner performance composed chart (date-verified on-time % vs avg transit days) and scorecard table with safe rank suppression for `0%` or small-sample carriers (`n < 3`).
  - Warehouse-wise volume and delay analysis.
  - Shipping cost analysis by city, monthly spend trend, and distance band, plus payment mode breakdown.
  - Honest currency detection (`Currency` column → header token → cell symbols → `Mixed` or `Currency unspecified` without fabricating `$`).
- **Shipment Management**:
  - Full shipment table with live search (`Order_ID`, city, partner), simultaneous multi-dropdown filters (`Status`, `City`, `Warehouse`, `Partner`), sorting across all 8 columns, pagination (`20` rows/page), filtered CSV export, and slide-over detail drawer.
  - Filter, search, pagination, and drawer state reset cleanly whenever a new dataset is uploaded.
- **AI-Powered Insights (Server-Side Gemini API)**:
  - Executive summary, delayed cities, delivery partner comparison, warehouse bottlenecks, shipping cost drivers, operational risks, recommended improvements, and data limitations grounded strictly in computed JSON metrics (`seed: 42`).
  - Grounded follow-up Q&A interface with correlation-vs-causation guardrails.
  - Full KPI definitions and denominators audit table.
- **Companion Python FastAPI + MySQL-Ready Backend (`backend/`)**:
  - Standalone Pandas analysis service implementing the same deduplication, strict date-only on-time calculation, missing-token handling, currency detection, and status separation rules.
  - SQLAlchemy ORM models and MySQL DDL (`backend/schema.sql`).

## Technologies Used
- **Frontend**: React 19, TypeScript, Tailwind CSS v4, Recharts, PapaParse, Lucide React
- **Live Server**: Node.js, Express, Vite, `@google/genai` (`gemini-helium` via Interactions API)
- **Companion Python Backend**: FastAPI, Pandas, SQLAlchemy, PyMySQL
- **Database Schema**: MySQL-ready DDL (`backend/schema.sql`)
- **Automated Testing**: Node.js built-in test runner (`node:test`) with `tsx`

## Project Structure
```text
├── src/
│   ├── components/         # Overview, Upload & Quality, Analytics, Shipments, AI Insights, Sidebar
│   ├── types/logistics.ts  # Shared domain models, currency, comparison, and KPI definition types
│   ├── utils/analytics.ts  # CSV parser, data-quality checks, KPI engine, currency detector, AI payload builder
│   ├── App.tsx             # Navigation shell, dataset version reset keys, section empty states
│   └── index.css           # Tailwind v4 theme tokens and tabular numeral utilities
├── server.ts               # Express + Vite middleware + /api/sample-csv & /api/insights routes
├── backend/                # Standalone Python FastAPI + Pandas + MySQL-ready companion backend
│   ├── main.py
│   ├── database.py
│   ├── models.py
│   ├── schema.sql
│   └── requirements.txt
├── tests/
│   └── analytics.test.ts   # Automated unit & integration tests (10 test cases)
├── data/
│   └── sample_logistics_orders.csv
├── docs/
│   └── architecture.md
├── .env.example
└── README.md
```

## KPI Definitions & Exact Formulas
All aggregations operate on **deduplicated unique records** (deduplicated by `Order_ID`, or full-row signature if `Order_ID` is absent). Original raw rows are preserved for inspection in **Upload & Quality**.

| KPI | Exact Formula | Denominator | Notes |
| --- | --- | --- | --- |
| **Total Unique Orders** | `Total CSV rows − Duplicate rows` | All unique shipment records in file | Duplicate rows remain visible in Upload & Quality preview (`Flagged only` filter). |
| **Order Status Counts** | Count per normalized `Delivery_Status` | `Total unique orders` | `Delivered`, `Delayed`, `Pending`, `Cancelled`, and `Other/Unknown` sum exactly to `Total unique orders`. |
| **On-Time Delivery %** | `(Orders where Actual_Delivery_Date <= Expected_Delivery_Date) ÷ Evaluated orders × 100` | Unique orders with **both** valid `Expected_Delivery_Date` and `Actual_Delivery_Date` | Strictly date-based. Never falls back to `Delivery_Status` or `Delivery_Date`; displays `Unavailable` if required dates are missing. |
| **Average Delivery Time** | `Sum(delivery date − Order_Date) ÷ Valid pairs` | Unique orders with valid `Order_Date` and delivery date (`Actual_Delivery_Date` preferred, else `Delivery_Date`) | Negative or unparseable transit durations are excluded. |
| **Delivery Success Rate** | `(Delivered + Delayed) ÷ Total unique orders × 100` | `Total unique orders` | Measures completed deliveries that reached the customer regardless of punctuality. Excludes `Pending`, `Cancelled`, and `Other/Unknown`. |
| **Total Shipping Cost** | `Sum(valid numeric Shipping_Cost)` | Unique orders with valid numeric `Shipping_Cost` | Currency is never assumed; displays `Currency unspecified` when no code or symbol is present. |
| **Average Shipping Cost** | `Sum(valid numeric Shipping_Cost) ÷ Valid cost rows` | Unique orders with valid numeric `Shipping_Cost` | Paired with currency label or `Currency unspecified`. |
| **Avg Cost per KM** | `Mean(Shipping_Cost ÷ Distance_KM)` | Unique orders with valid `Shipping_Cost` and `Distance_KM > 0` | Displays `Unavailable` if either column is absent. |
| **Partner Top-Performer Rank** | Ranked by highest on-time % (tie-broken by lower avg days, then sample size, then total orders) | Eligible partners only: `onTimeRate !== null && onTimeRate > 0 && onTimeSampleSize >= 3` | Carriers with `0%` on-time rate or fewer than `3` date-verified orders receive `Rank: —` and are never labeled top performers. |

## Dataset Format & Sample Data
Recognized CSV columns (all optional — unavailable analyses are reported explicitly when absent):

| Column | Description | Accepted Aliases (examples) |
| --- | --- | --- |
| `Order_ID` | Unique shipment identifier | `orderid`, `id`, `shipment_id`, `tracking_id` |
| `Order_Date` | Date order was placed | `orderdate`, `created_at`, `dispatch_date` |
| `Delivery_Date` | Delivery completion date | `deliverydate`, `delivered_date` |
| `Expected_Delivery_Date` | Promised ETA (for on-time %) | `expected_date`, `eta`, `promised_date` |
| `Actual_Delivery_Date` | Actual arrival date (for on-time %) | `actual_date`, `completed_date` |
| `Customer_City` | Destination city | `city`, `destination_city`, `destination` |
| `Warehouse` | Origin fulfillment hub | `hub`, `origin_warehouse`, `fulfillment_center` |
| `Delivery_Partner` | Carrier / courier name | `partner`, `carrier`, `courier`, `logistics_partner` |
| `Shipping_Cost` | Numeric freight cost | `cost`, `freight_cost`, `Shipping_Cost (INR)`, `Shipping_Cost_USD` |
| `Delivery_Status` | `Delivered`, `Delayed`, `Pending`, `Cancelled` | `status`, `shipment_status`, `order_status` |
| `Distance_KM` | Numeric route distance (km) | `distance`, `km`, `route_distance` |
| `Payment_Mode` | Payment method | `payment_method`, `payment`, `payment_type` |

A built-in sample dataset (`data/sample_logistics_orders.csv`, **120 rows**: 118 unique + 2 duplicate Order IDs `ORD-1004` and `ORD-1020`, 22 missing cells, 3 malformed values, unspecified currency) is provided strictly for demonstration and QA testing via the **Load sample dataset** button.

## Installation & Running Locally in VS Code

### Prerequisites
- **Node.js** 20+ and **npm**
- **VS Code**
- Optional: **Python** 3.10+ (for companion FastAPI backend) and **MySQL** 8+ (optional persistence)
- Optional: A **Gemini API key** (required only for live `/api/insights` generation; all CSV parsing, KPIs, charts, and shipment filtering work offline without a key)

### 1. Open Project & Install Dependencies
1. Extract or clone the repository and open the folder in VS Code (`File > Open Folder`).
2. Open the VS Code integrated terminal (`Ctrl+\`` / `Cmd+\``).
3. Install Node dependencies:
   ```bash
   npm install
   ```

### 2. Configure Environment Variables
Copy `.env.example` to `.env`:
```bash
cp .env.example .env
```
Set your server-side Gemini API key (never prefix with `VITE_` so it stays off the client):
```env
GEMINI_API_KEY="YOUR_GEMINI_API_KEY"
```

### 3. Run the Dashboard
```bash
npm run dev
```
Open `http://localhost:3000` in your browser. Click **Load sample dataset** or upload your own CSV file.

### 4. Production Build & Start
```bash
npm run build
npm start
```

### 5. Optional: Run the Companion Python FastAPI + MySQL Backend
```bash
python3 -m venv .venv
source .venv/bin/activate   # Windows: .venv\Scripts\activate
pip install -r backend/requirements.txt
```
To enable MySQL storage, run `backend/schema.sql` in MySQL and set:
```env
DATABASE_URL="mysql+pymysql://user:password@localhost:3306/logistics_analytics"
```
Start FastAPI:
```bash
uvicorn backend.main:app --reload --port 8000
```

## Testing & Quality Checks
Run the automated calculation suite, TypeScript type check, and production build:
```bash
npm test         # 10 unit & integration tests (CSV parsing, KPI reconciliation, currency, missing tokens, partner guards, AI payload)
npm run lint     # TypeScript strict type-check (tsc --noEmit)
npm run build    # Vite production bundle check
```
Optional Python syntax check for the companion backend:
```bash
python3 -m py_compile backend/main.py backend/database.py backend/models.py
```

## Publishing to GitHub
1. Ensure `.env` and `node_modules/` are ignored by `.gitignore` (never commit API keys or secrets).
2. Create a new empty repository on GitHub (e.g., `logipulse-analytics-dashboard`).
3. Run the following commands from the project root in your VS Code terminal:
   ```bash
   git init
   git add .
   git status            # Verify .env is NOT listed
   git commit -m "Complete LogiPulse logistics analytics dashboard"
   git branch -M main
   git remote add origin https://github.com/<your-username>/<your-repo>.git
   git push -u origin main
   ```

## Screenshots
_Capture and save screenshots of the running app under `docs/screenshots/`:_
- `docs/screenshots/overview.png` — Dynamic KPI cards, monthly trend, status donut, and delayed cities
- `docs/screenshots/upload-quality.png` — Column mapping, missing values, duplicates, flagged-only preview
- `docs/screenshots/analytics.png` — City, warehouse, partner performance, and shipping cost charts
- `docs/screenshots/shipments.png` — Search, multi-filter, sorting, export, and detail drawer
- `docs/screenshots/ai-insights.png` — Grounded AI operational insights and KPI audit table

## Limitations & Future Improvements
- **AI Insights require `GEMINI_API_KEY`**: Without a server-side API key, `/api/insights` and `/api/insights/ask` honestly return HTTP `503` rather than fabricating insights.
- **Standalone Python/MySQL Companion**: The live web preview runs on Express + Vite with client-side CSV analytics; the FastAPI + MySQL backend in `backend/` is provided for local/production SQL deployment and is not auto-provisioned in the static preview container.
- **Ambiguous date formats**: Non-ISO dates such as `01/02/2026` follow `MM/DD/YYYY` when both values are `<= 12`; `YYYY-MM-DD` is recommended.
- **Planned Enhancements**: Saved historical upload comparison across batches, multi-sheet Excel (`.xlsx`) import, configurable SLA threshold rules per city/partner, and automated end-to-end Playwright browser tests.
