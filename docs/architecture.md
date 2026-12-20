# Architecture Overview

## Folder Layout
- `src/`: React + TypeScript + Tailwind CSS frontend (dashboard views, Recharts visualizations, CSV validation & analytics engine).
- `server.ts`: Live full-stack Node/Express server serving Vite in development, `/api/sample-csv`, and server-side `/api/insights` & `/api/insights/ask` powered by `@google/genai` (`gemini-helium`).
- `backend/`: Standalone Python FastAPI + Pandas companion backend (`main.py`, `database.py`, `models.py`, `schema.sql`, `requirements.txt`) with MySQL-ready SQLAlchemy models.
- `data/`: Sample logistics CSV dataset (`sample_logistics_orders.csv`) containing 120 realistic shipment rows including intentional data-quality anomalies (missing cells, duplicate Order IDs, and malformed date/numeric entries) for testing validation.
- `docs/`: Technical architecture notes.

## Data Flow
1. User uploads a CSV file (or clicks **Load sample dataset**).
2. `src/utils/analytics.ts` parses rows with PapaParse, matches headers to canonical columns (case/delimiter tolerant), checks missing cells, duplicate Order IDs (or full-row duplicates), and invalid date/number formats.
3. Duplicate rows are excluded from KPI and chart aggregations so totals are not skewed; missing columns disable only the affected analyses and show explicit explanations.
4. On the **AI Insights** tab, only the computed aggregate JSON summary (never raw guesses or hardcoded figures) is sent to `/api/insights`, where the server calls Gemini with strict grounding instructions and returns structured JSON.
