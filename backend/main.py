"""Python FastAPI + Pandas companion backend for LogiPulse — AI-Powered Logistics & Delivery Analytics Dashboard.

Note: Inside AI Studio's Node.js runtime, the live web server runs via server.ts (Express + Vite).
This module provides the standalone FastAPI + Pandas + MySQL-ready API implementation matching
the exact KPI formulas, strict date-based on-time logic, duplicate handling, and currency detection
used by the React frontend.
"""

import io
import re
from typing import Dict, List, Optional
import pandas as pd
from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware

EXPECTED_COLUMNS = [
    "Order_ID",
    "Order_Date",
    "Delivery_Date",
    "Customer_City",
    "Warehouse",
    "Delivery_Partner",
    "Shipping_Cost",
    "Delivery_Status",
    "Expected_Delivery_Date",
    "Actual_Delivery_Date",
    "Distance_KM",
    "Payment_Mode",
]

DATE_COLUMNS = ["Order_Date", "Delivery_Date", "Expected_Delivery_Date", "Actual_Delivery_Date"]
NUMERIC_COLUMNS = ["Shipping_Cost", "Distance_KM"]
MISSING_TOKENS = {"", "null", "na", "n/a", "nan", "none"}

app = FastAPI(title="LogiPulse Logistics & Delivery Analytics API", version="1.1.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


def clean_header(col: str) -> str:
    return re.sub(r"[\s\-()]+", "_", str(col).strip().lower()).strip("_")


def normalize_column_name(col: str) -> Optional[str]:
    cleaned = clean_header(col)
    for target in EXPECTED_COLUMNS:
        if cleaned == target.lower():
            return target
    stripped = re.sub(r"_(usd|inr|eur|gbp|cad|aud|aed|sgd)$", "", cleaned)
    if stripped == "shipping_cost":
        return "Shipping_Cost"
    return None


def detect_currency(raw_headers: List[str], df: pd.DataFrame) -> Dict[str, Optional[str]]:
    currency_patterns = [
        ("USD", "$", re.compile(r"\busd\b|\$", re.I)),
        ("INR", "₹", re.compile(r"\binr\b|₹|\brs\.?\b", re.I)),
        ("EUR", "€", re.compile(r"\beur\b|€", re.I)),
        ("GBP", "£", re.compile(r"\bgbp\b|£", re.I)),
    ]
    for h in raw_headers:
        if clean_header(h) in {"currency", "currency_code", "cost_currency"}:
            vals = {str(v).strip().upper() for v in df[h].dropna() if str(v).strip().lower() not in MISSING_TOKENS}
            if len(vals) == 1:
                code = next(iter(vals))
                return {"code": code, "label": code, "source": "column"}
            if len(vals) > 1:
                return {"code": None, "label": "Mixed currencies", "source": "mixed"}

    cost_headers = [h for h in raw_headers if normalize_column_name(h) == "Shipping_Cost"]
    if cost_headers:
        header = cost_headers[0]
        for code, sym, pat in currency_patterns:
            if pat.search(header):
                return {"code": code, "label": f"{code} ({sym})", "source": "header"}
        found = set()
        for val in df[header].dropna():
            s = str(val).strip()
            for code, _, pat in currency_patterns:
                if pat.search(s):
                    found.add(code)
                    break
        if len(found) == 1:
            code = next(iter(found))
            sym = next(s for c, s, _ in currency_patterns if c == code)
            return {"code": code, "label": f"{code} ({sym})", "source": "cell_symbol"}
        if len(found) > 1:
            return {"code": None, "label": "Mixed currencies", "source": "mixed"}

    return {"code": None, "label": "Currency unspecified", "source": "unspecified"}


def normalize_status(value: object) -> str:
    s = str(value).strip().lower() if pd.notna(value) else ""
    if not s or s in MISSING_TOKENS:
        return "Unknown"
    if any(tok in s for tok in ("cancel", "returned", "rto")):
        return "Cancelled"
    if any(tok in s for tok in ("delay", "late", "overdue")):
        return "Delayed"
    if any(tok in s for tok in ("pending", "transit", "processing", "dispatch", "out for delivery", "shipped")):
        return "Pending"
    if any(tok in s for tok in ("deliver", "complet", "on time")):
        return "Delivered"
    return "Other"


def clean_numeric_series(series: pd.Series) -> pd.Series:
    cleaned = series.astype(str).str.strip().str.replace(r"[$,\s₹€£]", "", regex=True)
    cleaned = cleaned.str.replace(r"^(USD|INR|EUR|GBP|CAD|AUD|AED|SGD|Rs\.?)", "", regex=True, case=False)
    cleaned = cleaned.where(~series.isna() & ~series.astype(str).str.strip().str.lower().isin(MISSING_TOKENS), None)
    return pd.to_numeric(cleaned, errors="coerce")


@app.get("/api/health")
def health_check():
    return {"status": "ok", "service": "logipulse-fastapi"}


@app.post("/api/analyze-csv")
async def analyze_csv(file: UploadFile = File(...)):
    if not file.filename or not file.filename.lower().endswith(".csv"):
        raise HTTPException(status_code=400, detail="Please upload a valid .csv file.")

    content = await file.read()
    if not content:
        raise HTTPException(status_code=400, detail="Uploaded CSV file is empty.")

    try:
        raw_df = pd.read_csv(io.BytesIO(content), dtype=str, keep_default_na=False)
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"Unable to parse CSV: {exc}") from exc

    if raw_df.empty:
        raise HTTPException(status_code=400, detail="CSV contains headers but no data rows.")

    raw_headers = [str(c).strip() for c in raw_df.columns]
    raw_df.columns = raw_headers
    currency = detect_currency(raw_headers, raw_df)

    rename_map: Dict[str, str] = {}
    seen_canonical = set()
    for col in raw_headers:
        matched = normalize_column_name(col)
        if matched and matched not in seen_canonical:
            rename_map[col] = matched
            seen_canonical.add(matched)
    df = raw_df.rename(columns=rename_map).copy()

    present_columns = [c for c in EXPECTED_COLUMNS if c in df.columns]
    missing_columns = [c for c in EXPECTED_COLUMNS if c not in df.columns]

    missing_values: Dict[str, int] = {}
    for col in df.columns:
        null_count = int(df[col].astype(str).str.strip().str.lower().isin(MISSING_TOKENS).sum())
        if null_count > 0:
            missing_values[col] = null_count

    type_issues: List[Dict[str, object]] = []
    for col in DATE_COLUMNS:
        if col in df.columns:
            raw_vals = df[col].astype(str).str.strip()
            non_empty = raw_vals[~raw_vals.str.lower().isin(MISSING_TOKENS)]
            parsed = pd.to_datetime(non_empty, errors="coerce")
            bad_count = int(parsed.isna().sum())
            if bad_count > 0:
                type_issues.append({"column": col, "expected_type": "date", "invalid_count": bad_count})
            df[col] = pd.to_datetime(df[col].where(~raw_vals.str.lower().isin(MISSING_TOKENS), None), errors="coerce")

    for col in NUMERIC_COLUMNS:
        if col in df.columns:
            raw_vals = df[col].astype(str).str.strip()
            non_empty_mask = ~raw_vals.str.lower().isin(MISSING_TOKENS)
            parsed = clean_numeric_series(df[col])
            bad_count = int(parsed[non_empty_mask].isna().sum())
            if bad_count > 0:
                type_issues.append({"column": col, "expected_type": "numeric", "invalid_count": bad_count})
            df[col] = parsed

    if "Order_ID" in df.columns:
        dedupe_mask = df["Order_ID"].astype(str).str.strip().str.lower().duplicated(keep="first")
    else:
        dedupe_mask = df.duplicated(keep="first")

    duplicate_rows = int(dedupe_mask.sum())
    total_rows = len(df)
    active = df[~dedupe_mask].copy()
    unique_orders = len(active)

    delivered_orders = pending_orders = delayed_orders = cancelled_orders = other_orders = None
    completed_deliveries = None
    success_rate = None

    if "Delivery_Status" in active.columns:
        statuses = active["Delivery_Status"].apply(normalize_status)
        delivered_orders = int((statuses == "Delivered").sum())
        delayed_orders = int((statuses == "Delayed").sum())
        pending_orders = int((statuses == "Pending").sum())
        cancelled_orders = int((statuses == "Cancelled").sum())
        other_orders = int((statuses.isin(["Other", "Unknown"])).sum())
        completed_deliveries = delivered_orders + delayed_orders
        success_rate = round((completed_deliveries / unique_orders) * 100, 1) if unique_orders > 0 else None

    total_shipping_cost = avg_shipping_cost = None
    cost_sample_size = 0
    if "Shipping_Cost" in active.columns:
        valid_costs = active["Shipping_Cost"].dropna()
        cost_sample_size = int(len(valid_costs))
        if cost_sample_size > 0:
            total_shipping_cost = round(float(valid_costs.sum()), 2)
            avg_shipping_cost = round(float(valid_costs.mean()), 2)

    avg_delivery_days = None
    delivery_time_sample_size = 0
    delivery_col = (
        "Actual_Delivery_Date"
        if "Actual_Delivery_Date" in active.columns
        else ("Delivery_Date" if "Delivery_Date" in active.columns else None)
    )
    if delivery_col and "Order_Date" in active.columns:
        diff = (active[delivery_col] - active["Order_Date"]).dt.days
        valid_diff = diff[(diff.notna()) & (diff >= 0)]
        delivery_time_sample_size = int(len(valid_diff))
        if delivery_time_sample_size > 0:
            avg_delivery_days = round(float(valid_diff.mean()), 2)

    # Strict on-time delivery: valid Expected_Delivery_Date & Actual_Delivery_Date only
    on_time_pct = None
    on_time_count = 0
    on_time_sample_size = 0
    if "Actual_Delivery_Date" in active.columns and "Expected_Delivery_Date" in active.columns:
        mask = active["Actual_Delivery_Date"].notna() & active["Expected_Delivery_Date"].notna()
        on_time_sample_size = int(mask.sum())
        if on_time_sample_size > 0:
            on_time_count = int((active.loc[mask, "Actual_Delivery_Date"] <= active.loc[mask, "Expected_Delivery_Date"]).sum())
            on_time_pct = round((on_time_count / on_time_sample_size) * 100, 1)

    return {
        "filename": file.filename,
        "currency": currency,
        "quality": {
            "total_rows": total_rows,
            "unique_orders": unique_orders,
            "present_columns": present_columns,
            "missing_columns": missing_columns,
            "duplicate_rows": duplicate_rows,
            "missing_values": missing_values,
            "type_issues": type_issues,
        },
        "kpis": {
            "total_orders": unique_orders,
            "delivered_orders": delivered_orders,
            "delayed_orders": delayed_orders,
            "pending_orders": pending_orders,
            "cancelled_orders": cancelled_orders,
            "other_or_unknown_orders": other_orders,
            "avg_delivery_days": avg_delivery_days,
            "delivery_time_sample_size": delivery_time_sample_size,
            "on_time_count": on_time_count,
            "on_time_sample_size": on_time_sample_size,
            "on_time_delivery_pct": on_time_pct,
            "total_shipping_cost": total_shipping_cost,
            "avg_shipping_cost": avg_shipping_cost,
            "cost_sample_size": cost_sample_size,
            "completed_deliveries_count": completed_deliveries,
            "delivery_success_rate": success_rate,
        },
    }
