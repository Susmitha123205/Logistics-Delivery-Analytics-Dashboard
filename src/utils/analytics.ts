import Papa from 'papaparse';
import {
  CANONICAL_COLUMNS,
  CanonicalColumn,
  CityMetric,
  ColumnMatch,
  ComparisonSummary,
  CurrencyInfo,
  DATE_COLUMNS,
  DataQualityReport,
  DatasetAnalytics,
  KpiDefinition,
  KpiMetrics,
  MIN_ORDERS_FOR_COMPARISON,
  MonthlyTrend,
  NUMERIC_COLUMNS,
  NormalizedStatus,
  OnTimeVsDelayed,
  PartnerMetric,
  PaymentModeMetric,
  ShipmentRecord,
  StatusBreakdown,
  TypeIssue,
  UnavailableAnalysis,
  WarehouseMetric,
} from '../types/logistics';

const COLUMN_ALIASES: Record<CanonicalColumn, string[]> = {
  Order_ID: ['order_id', 'orderid', 'id', 'shipment_id', 'tracking_id'],
  Order_Date: ['order_date', 'orderdate', 'created_at', 'dispatch_date', 'ship_date'],
  Delivery_Date: ['delivery_date', 'deliverydate', 'delivered_date'],
  Customer_City: ['customer_city', 'city', 'destination_city', 'destination'],
  Warehouse: ['warehouse', 'hub', 'origin_warehouse', 'fulfillment_center', 'origin'],
  Delivery_Partner: ['delivery_partner', 'partner', 'carrier', 'courier', 'logistics_partner'],
  Shipping_Cost: ['shipping_cost', 'cost', 'freight_cost', 'delivery_cost', 'shipping_fee'],
  Delivery_Status: ['delivery_status', 'status', 'shipment_status', 'order_status'],
  Expected_Delivery_Date: ['expected_delivery_date', 'expected_date', 'eta', 'promised_date'],
  Actual_Delivery_Date: ['actual_delivery_date', 'actual_date', 'completed_date'],
  Distance_KM: ['distance_km', 'distance', 'km', 'route_distance'],
  Payment_Mode: ['payment_mode', 'payment_method', 'payment', 'payment_type'],
};

const KNOWN_CURRENCIES: Array<{ code: string; symbol: string; patterns: RegExp[] }> = [
  { code: 'USD', symbol: '$', patterns: [/\busd\b/i, /\$/] },
  { code: 'INR', symbol: '₹', patterns: [/\binr\b/i, /₹/, /\brs\.?\b/i] },
  { code: 'EUR', symbol: '€', patterns: [/\beur\b/i, /€/] },
  { code: 'GBP', symbol: '£', patterns: [/\bgbp\b/i, /£/] },
  { code: 'CAD', symbol: 'CA$', patterns: [/\bcad\b/i] },
  { code: 'AUD', symbol: 'A$', patterns: [/\baud\b/i] },
  { code: 'AED', symbol: 'AED ', patterns: [/\baed\b/i] },
  { code: 'SGD', symbol: 'S$', patterns: [/\bsgd\b/i] },
];

function cleanHeaderKey(header: string): string {
  return header.trim().toLowerCase().replace(/[\s\-()]+/g, '_').replace(/^_+|_+$/g, '');
}

function matchHeaderToCanonical(header: string): CanonicalColumn | null {
  const cleaned = cleanHeaderKey(header);
  for (const canonical of CANONICAL_COLUMNS) {
    if (cleaned === canonical.toLowerCase()) {
      return canonical;
    }
    if (COLUMN_ALIASES[canonical].includes(cleaned)) {
      return canonical;
    }
    // Also match Shipping_Cost headers that embed currency e.g. "Shipping_Cost (USD)" or "Shipping_Cost_INR"
    if (canonical === 'Shipping_Cost') {
      const stripped = cleaned.replace(/_(usd|inr|eur|gbp|cad|aud|aed|sgd)$/i, '');
      if (stripped === 'shipping_cost' || COLUMN_ALIASES.Shipping_Cost.includes(stripped)) {
        return 'Shipping_Cost';
      }
    }
  }
  return null;
}

function detectCurrency(
  rawHeaders: string[],
  rows: Record<string, string>[],
  shippingCostHeader: string | null
): CurrencyInfo {
  // 1. Dedicated Currency column in CSV
  const currencyCol = rawHeaders.find((h) => ['currency', 'currency_code', 'cost_currency'].includes(cleanHeaderKey(h)));
  if (currencyCol) {
    const foundCodes = new Set<string>();
    for (const row of rows) {
      const raw = String(row[currencyCol] ?? '').trim();
      if (!raw) continue;
      const match = KNOWN_CURRENCIES.find((c) => c.code === raw.toUpperCase() || c.patterns.some((p) => p.test(raw)));
      if (match) foundCodes.add(match.code);
      else foundCodes.add(raw.toUpperCase());
    }
    if (foundCodes.size === 1) {
      const code = Array.from(foundCodes)[0];
      const known = KNOWN_CURRENCIES.find((c) => c.code === code);
      return {
        code,
        symbol: known?.symbol ?? `${code} `,
        label: known ? `${known.code} (${known.symbol.trim()})` : code,
        source: 'column',
      };
    }
    if (foundCodes.size > 1) {
      return {
        code: null,
        symbol: null,
        label: `Mixed currencies (${Array.from(foundCodes).slice(0, 3).join(', ')})`,
        source: 'mixed',
      };
    }
  }

  // 2. Currency token inside Shipping_Cost header name (e.g. "Shipping_Cost (USD)" or "Shipping_Cost_INR")
  if (shippingCostHeader) {
    for (const c of KNOWN_CURRENCIES) {
      if (c.patterns.some((p) => p.test(shippingCostHeader))) {
        return {
          code: c.code,
          symbol: c.symbol,
          label: `${c.code} (${c.symbol.trim()})`,
          source: 'header',
        };
      }
    }

    // 3. Currency symbol present inside actual Shipping_Cost cell values
    const symbolCodes = new Set<string>();
    for (const row of rows) {
      const val = String(row[shippingCostHeader] ?? '').trim();
      if (!val) continue;
      for (const c of KNOWN_CURRENCIES) {
        if (c.patterns.some((p) => p.test(val))) {
          symbolCodes.add(c.code);
          break;
        }
      }
    }
    if (symbolCodes.size === 1) {
      const code = Array.from(symbolCodes)[0];
      const known = KNOWN_CURRENCIES.find((c) => c.code === code)!;
      return {
        code: known.code,
        symbol: known.symbol,
        label: `${known.code} (${known.symbol.trim()})`,
        source: 'cell_symbol',
      };
    }
    if (symbolCodes.size > 1) {
      return {
        code: null,
        symbol: null,
        label: `Mixed currencies (${Array.from(symbolCodes).join(', ')})`,
        source: 'mixed',
      };
    }
  }

  // 4. Honest fallback: dataset does not specify currency
  return {
    code: null,
    symbol: null,
    label: 'Currency unspecified',
    source: 'unspecified',
  };
}

export function parseDateSafe(value: string): Date | null {
  const trimmed = value.trim();
  if (!trimmed) return null;
  const isoMatch = /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})(?:[T\s].*)?$/.exec(trimmed);
  if (isoMatch) {
    const year = Number(isoMatch[1]);
    const month = Number(isoMatch[2]);
    const day = Number(isoMatch[3]);
    if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      const date = new Date(Date.UTC(year, month - 1, day));
      if (
        date.getUTCFullYear() === year &&
        date.getUTCMonth() === month - 1 &&
        date.getUTCDate() === day
      ) {
        return date;
      }
    }
    return null;
  }
  const dmyMatch = /^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/.exec(trimmed);
  if (dmyMatch) {
    const a = Number(dmyMatch[1]);
    const b = Number(dmyMatch[2]);
    const year = Number(dmyMatch[3]);
    const month = a > 12 ? b : a;
    const day = a > 12 ? a : b;
    if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      const date = new Date(Date.UTC(year, month - 1, day));
      if (
        date.getUTCFullYear() === year &&
        date.getUTCMonth() === month - 1 &&
        date.getUTCDate() === day
      ) {
        return date;
      }
    }
    return null;
  }
  const timestamp = Date.parse(trimmed);
  if (Number.isNaN(timestamp)) return null;
  return new Date(timestamp);
}

export function parseNumberSafe(value: string): number | null {
  const trimmed = value.trim();
  if (!trimmed) return null;
  const cleaned = trimmed.replace(/[$,\s₹€£]/g, '').replace(/^(USD|INR|EUR|GBP|CAD|AUD|AED|SGD|Rs\.?)/i, '');
  if (!/^-?\d+(\.\d+)?$/.test(cleaned)) return null;
  const parsed = Number(cleaned);
  return Number.isFinite(parsed) ? parsed : null;
}

function normalizeStatus(raw: string): NormalizedStatus {
  const trimmed = raw.trim().toLowerCase();
  if (!trimmed) return 'Unknown';
  if (trimmed.includes('cancel') || trimmed.includes('returned') || trimmed.includes('rto')) {
    return 'Cancelled';
  }
  if (trimmed.includes('delay') || trimmed.includes('late') || trimmed.includes('overdue')) {
    return 'Delayed';
  }
  if (
    trimmed.includes('pending') ||
    trimmed.includes('transit') ||
    trimmed.includes('processing') ||
    trimmed.includes('dispatch') ||
    trimmed.includes('out for delivery') ||
    trimmed.includes('shipped')
  ) {
    return 'Pending';
  }
  if (trimmed.includes('deliver') || trimmed.includes('complet') || trimmed.includes('on time')) {
    return 'Delivered';
  }
  return 'Other';
}

function diffDays(start: Date | null, end: Date | null): number | null {
  if (!start || !end) return null;
  const ms = end.getTime() - start.getTime();
  const days = ms / (1000 * 60 * 60 * 24);
  if (!Number.isFinite(days) || days < 0) return null;
  return Math.round(days * 10) / 10;
}

function average(values: number[]): number | null {
  if (values.length === 0) return null;
  return values.reduce((acc, v) => acc + v, 0) / values.length;
}

function round(value: number | null, decimals = 1): number | null {
  if (value === null || !Number.isFinite(value)) return null;
  const factor = Math.pow(10, decimals);
  return Math.round(value * factor) / factor;
}

function buildUnavailableAnalyses(presentSet: Set<CanonicalColumn>): UnavailableAnalysis[] {
  const unavailable: UnavailableAnalysis[] = [];
  const hasAny = (...cols: CanonicalColumn[]) => cols.some((c) => presentSet.has(c));

  if (!presentSet.has('Delivery_Status')) {
    unavailable.push({
      name: 'Delivery Status Breakdown & Success Rate',
      reason: 'Cannot distinguish delivered, delayed, pending, or cancelled orders without Delivery_Status.',
      missingColumns: ['Delivery_Status'],
    });
  }
  if (!presentSet.has('Order_Date') || !hasAny('Actual_Delivery_Date', 'Delivery_Date')) {
    const missing: string[] = [];
    if (!presentSet.has('Order_Date')) missing.push('Order_Date');
    if (!hasAny('Actual_Delivery_Date', 'Delivery_Date')) missing.push('Actual_Delivery_Date / Delivery_Date');
    unavailable.push({
      name: 'Average Delivery Time',
      reason: 'Requires both an order date and a delivery date to measure transit duration.',
      missingColumns: missing,
    });
  }
  if (!presentSet.has('Expected_Delivery_Date') || !presentSet.has('Actual_Delivery_Date')) {
    const missing: string[] = [];
    if (!presentSet.has('Expected_Delivery_Date')) missing.push('Expected_Delivery_Date');
    if (!presentSet.has('Actual_Delivery_Date')) missing.push('Actual_Delivery_Date');
    unavailable.push({
      name: 'On-Time Delivery % (Date-Verified)',
      reason: 'On-time delivery is calculated strictly from valid Expected_Delivery_Date and Actual_Delivery_Date pairs only (no fallback to status labels).',
      missingColumns: missing,
    });
  }
  if (!presentSet.has('Customer_City')) {
    unavailable.push({
      name: 'City-Wise Delivery Performance',
      reason: 'Customer_City column is required to rank cities by volume, delays, and shipping cost.',
      missingColumns: ['Customer_City'],
    });
  }
  if (!presentSet.has('Warehouse')) {
    unavailable.push({
      name: 'Warehouse-Wise Order Performance',
      reason: 'Warehouse column is required to evaluate fulfillment hub throughput and delays.',
      missingColumns: ['Warehouse'],
    });
  }
  if (!presentSet.has('Delivery_Partner')) {
    unavailable.push({
      name: 'Delivery Partner Performance',
      reason: 'Delivery_Partner column is required to compare carriers.',
      missingColumns: ['Delivery_Partner'],
    });
  }
  if (!presentSet.has('Order_Date')) {
    unavailable.push({
      name: 'Monthly Order Trends',
      reason: 'Order_Date column is required to group shipments over time.',
      missingColumns: ['Order_Date'],
    });
  }
  if (!presentSet.has('Shipping_Cost')) {
    unavailable.push({
      name: 'Shipping Cost Analysis',
      reason: 'Shipping_Cost column is required to calculate total spend, averages, and cost drivers.',
      missingColumns: ['Shipping_Cost'],
    });
  }
  if (!presentSet.has('Distance_KM') || !presentSet.has('Shipping_Cost')) {
    const missing: string[] = [];
    if (!presentSet.has('Distance_KM')) missing.push('Distance_KM');
    if (!presentSet.has('Shipping_Cost')) missing.push('Shipping_Cost');
    unavailable.push({
      name: 'Cost per KM & Distance Bands',
      reason: 'Requires both Distance_KM and Shipping_Cost to measure distance-normalized freight efficiency.',
      missingColumns: missing,
    });
  }
  if (!presentSet.has('Payment_Mode')) {
    unavailable.push({
      name: 'Payment Mode Breakdown',
      reason: 'Payment_Mode column is required to analyze delays and cost by payment method.',
      missingColumns: ['Payment_Mode'],
    });
  }

  return unavailable;
}

export function formatCurrency(value: number | null, currency?: CurrencyInfo): string {
  if (value === null || !Number.isFinite(value)) return 'Unavailable';
  const formattedNumber = new Intl.NumberFormat('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);

  if (currency?.code) {
    try {
      return new Intl.NumberFormat('en-US', {
        style: 'currency',
        currency: currency.code,
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      }).format(value);
    } catch {
      return `${currency.symbol ?? ''}${formattedNumber}`;
    }
  }
  return formattedNumber;
}

export function formatAxisCost(value: number, currency?: CurrencyInfo): string {
  if (currency?.symbol && currency.code) {
    return `${currency.symbol}${value}`;
  }
  return `${value}`;
}

export function parseLogisticsCsv(
  csvText: string,
  filename: string,
  isSample = false
): { analytics?: DatasetAnalytics; error?: string } {
  const trimmed = csvText.trim();
  if (!trimmed) {
    return { error: 'The uploaded CSV file is empty. Please select a file with headers and shipment rows.' };
  }

  const parsed = Papa.parse<Record<string, string>>(trimmed, {
    header: true,
    skipEmptyLines: 'greedy',
    transformHeader: (h) => h.trim(),
  });

  if (parsed.errors.length > 0 && parsed.data.length === 0) {
    return { error: `Unable to parse CSV file: ${parsed.errors[0].message}` };
  }

  const rawHeaders = (parsed.meta.fields ?? []).filter((h) => h.trim().length > 0);
  if (rawHeaders.length === 0) {
    return { error: 'No column headers were detected in the uploaded CSV file.' };
  }

  const rows = parsed.data.filter((row) =>
    rawHeaders.some((h) => String(row[h] ?? '').trim().length > 0)
  );

  if (rows.length === 0) {
    return { error: 'The CSV contains column headers, but no shipment data rows were found.' };
  }

  const headerToCanonical = new Map<string, CanonicalColumn>();
  const canonicalToHeader = new Map<CanonicalColumn, string>();
  const extraColumns: string[] = [];

  for (const header of rawHeaders) {
    const matched = matchHeaderToCanonical(header);
    if (matched && !canonicalToHeader.has(matched)) {
      headerToCanonical.set(header, matched);
      canonicalToHeader.set(matched, header);
    } else if (!matched) {
      extraColumns.push(header);
    }
  }

  const currency = detectCurrency(rawHeaders, rows, canonicalToHeader.get('Shipping_Cost') ?? null);

  const presentColumns = CANONICAL_COLUMNS.filter((c) => canonicalToHeader.has(c));
  const missingColumns = CANONICAL_COLUMNS.filter((c) => !canonicalToHeader.has(c));
  const presentSet = new Set<CanonicalColumn>(presentColumns);

  const columnMatches: ColumnMatch[] = CANONICAL_COLUMNS.map((canonical) => ({
    canonical,
    matchedHeader: canonicalToHeader.get(canonical) ?? null,
    present: canonicalToHeader.has(canonical),
  }));

  const missingCountByHeader = new Map<string, number>();
  for (const h of rawHeaders) {
    missingCountByHeader.set(h, 0);
  }

  const invalidSamples = new Map<CanonicalColumn, { count: number; samples: string[]; type: 'date' | 'number' }>();
  const recordInvalid = (col: CanonicalColumn, type: 'date' | 'number', value: string) => {
    const existing = invalidSamples.get(col) ?? { count: 0, samples: [], type };
    existing.count += 1;
    if (existing.samples.length < 3 && !existing.samples.includes(value)) {
      existing.samples.push(value);
    }
    invalidSamples.set(col, existing);
  };

  const seenKeys = new Set<string>();
  const duplicateOrderIdSet = new Set<string>();
  let duplicateRowCount = 0;

  const MISSING_TOKENS = new Set(['', 'null', 'na', 'n/a']);
  const isMissingToken = (value: string) => MISSING_TOKENS.has(value.trim().toLowerCase());

  const getCell = (row: Record<string, string>, canonical: CanonicalColumn): string => {
    const header = canonicalToHeader.get(canonical);
    if (!header) return '';
    const trimmed = String(row[header] ?? '').trim();
    return isMissingToken(trimmed) ? '' : trimmed;
  };

  const records: ShipmentRecord[] = rows.map((row, idx) => {
    for (const h of rawHeaders) {
      const val = String(row[h] ?? '').trim();
      if (isMissingToken(val)) {
        missingCountByHeader.set(h, (missingCountByHeader.get(h) ?? 0) + 1);
      }
    }

    const orderIdRaw = getCell(row, 'Order_ID');
    const orderDateRaw = getCell(row, 'Order_Date');
    const deliveryDateRaw = getCell(row, 'Delivery_Date');
    const expectedDateRaw = getCell(row, 'Expected_Delivery_Date');
    const actualDateRaw = getCell(row, 'Actual_Delivery_Date');
    const cityRaw = getCell(row, 'Customer_City');
    const warehouseRaw = getCell(row, 'Warehouse');
    const partnerRaw = getCell(row, 'Delivery_Partner');
    const costRaw = getCell(row, 'Shipping_Cost');
    const statusRaw = getCell(row, 'Delivery_Status');
    const distanceRaw = getCell(row, 'Distance_KM');
    const paymentRaw = getCell(row, 'Payment_Mode');

    const orderDate = parseDateSafe(orderDateRaw);
    const deliveryDate = parseDateSafe(deliveryDateRaw);
    const expectedDeliveryDate = parseDateSafe(expectedDateRaw);
    const actualDeliveryDate = parseDateSafe(actualDateRaw);
    const shippingCost = parseNumberSafe(costRaw);
    const distanceKm = parseNumberSafe(distanceRaw);

    if (presentSet.has('Order_Date') && orderDateRaw && !orderDate) recordInvalid('Order_Date', 'date', orderDateRaw);
    if (presentSet.has('Delivery_Date') && deliveryDateRaw && !deliveryDate) recordInvalid('Delivery_Date', 'date', deliveryDateRaw);
    if (presentSet.has('Expected_Delivery_Date') && expectedDateRaw && !expectedDeliveryDate) {
      recordInvalid('Expected_Delivery_Date', 'date', expectedDateRaw);
    }
    if (presentSet.has('Actual_Delivery_Date') && actualDateRaw && !actualDeliveryDate) {
      recordInvalid('Actual_Delivery_Date', 'date', actualDateRaw);
    }
    if (presentSet.has('Shipping_Cost') && costRaw && shippingCost === null) {
      recordInvalid('Shipping_Cost', 'number', costRaw);
    }
    if (presentSet.has('Distance_KM') && distanceRaw && distanceKm === null) {
      recordInvalid('Distance_KM', 'number', distanceRaw);
    }

    const effectiveDeliveryDate = actualDeliveryDate ?? deliveryDate;
    const deliveryDays = diffDays(orderDate, effectiveDeliveryDate);

    // STRICT: On-time delivery uses valid Expected_Delivery_Date and Actual_Delivery_Date pairs ONLY.
    let isOnTime: boolean | null = null;
    if (expectedDeliveryDate && actualDeliveryDate) {
      isOnTime = actualDeliveryDate.getTime() <= expectedDeliveryDate.getTime();
    }

    const status = presentSet.has('Delivery_Status') ? normalizeStatus(statusRaw) : 'Unknown';

    const dedupeKey = presentSet.has('Order_ID') && orderIdRaw
      ? `id:${orderIdRaw.toLowerCase()}`
      : `row:${rawHeaders.map((h) => String(row[h] ?? '').trim().toLowerCase()).join('|')}`;

    const isDuplicate = seenKeys.has(dedupeKey);
    if (isDuplicate) {
      duplicateRowCount += 1;
      if (orderIdRaw) duplicateOrderIdSet.add(orderIdRaw);
    } else {
      seenKeys.add(dedupeKey);
    }

    return {
      rowIndex: idx + 1,
      orderId: orderIdRaw || null,
      orderDate,
      orderDateRaw,
      deliveryDate,
      deliveryDateRaw,
      expectedDeliveryDate,
      expectedDeliveryDateRaw: expectedDateRaw,
      actualDeliveryDate,
      actualDeliveryDateRaw: actualDateRaw,
      customerCity: cityRaw || null,
      warehouse: warehouseRaw || null,
      deliveryPartner: partnerRaw || null,
      shippingCost,
      shippingCostRaw: costRaw,
      deliveryStatusRaw: statusRaw || (presentSet.has('Delivery_Status') ? 'Missing' : 'Unavailable'),
      deliveryStatus: status,
      distanceKm,
      distanceKmRaw: distanceRaw,
      paymentMode: paymentRaw || null,
      deliveryDays,
      isOnTime,
      isDuplicate,
      rawRow: row,
    };
  });

  // Deduplicated records for all KPI and chart calculations
  const activeRecords = records.filter((r) => !r.isDuplicate);
  const totalOrders = activeRecords.length;

  const missingValueCounts = Array.from(missingCountByHeader.entries())
    .filter(([, count]) => count > 0)
    .map(([column, count]) => ({
      column,
      count,
      percentage: round((count / rows.length) * 100, 1) ?? 0,
    }))
    .sort((a, b) => b.count - a.count);

  const totalMissingCells = missingValueCounts.reduce((acc, item) => acc + item.count, 0);

  const typeIssues: TypeIssue[] = [];
  for (const col of [...DATE_COLUMNS, ...NUMERIC_COLUMNS]) {
    const info = invalidSamples.get(col);
    if (info && info.count > 0) {
      typeIssues.push({
        column: col,
        expectedType: info.type,
        invalidCount: info.count,
        sampleValues: info.samples,
      });
    }
  }
  const totalInvalidCells = typeIssues.reduce((acc, issue) => acc + issue.invalidCount, 0);
  const totalCells = rows.length * rawHeaders.length;
  const completenessScore =
    totalCells > 0
      ? round(Math.max(0, ((totalCells - totalMissingCells - totalInvalidCells) / totalCells) * 100), 1) ?? 0
      : 0;

  const parseWarnings = parsed.errors
    .slice(0, 5)
    .map((e) => `Row ${e.row !== undefined ? e.row + 1 : '?'}: ${e.message}`);

  const quality: DataQualityReport = {
    filename,
    isSample,
    totalRows: rows.length,
    uniqueRows: activeRecords.length,
    duplicateRowCount,
    duplicateOrderIds: Array.from(duplicateOrderIdSet),
    totalColumnsInFile: rawHeaders.length,
    rawHeaders,
    columnMatches,
    presentColumns,
    missingColumns,
    extraColumns,
    missingValueCounts,
    totalMissingCells,
    typeIssues,
    totalInvalidCells,
    completenessScore,
    unavailableAnalyses: buildUnavailableAnalyses(presentSet),
    parseWarnings,
  };

  // Compute KPIs
  const hasStatusData = presentSet.has('Delivery_Status');
  const deliveredOrders = hasStatusData
    ? activeRecords.filter((r) => r.deliveryStatus === 'Delivered').length
    : null;
  const delayedOrders = hasStatusData
    ? activeRecords.filter((r) => r.deliveryStatus === 'Delayed').length
    : null;
  const pendingOrders = hasStatusData
    ? activeRecords.filter((r) => r.deliveryStatus === 'Pending').length
    : null;
  const cancelledOrders = hasStatusData
    ? activeRecords.filter((r) => r.deliveryStatus === 'Cancelled').length
    : null;
  const otherOrUnknownOrders = hasStatusData
    ? activeRecords.filter((r) => r.deliveryStatus === 'Other' || r.deliveryStatus === 'Unknown').length
    : null;

  const deliveryDayValues = activeRecords
    .map((r) => r.deliveryDays)
    .filter((v): v is number => v !== null);
  const hasDeliveryTimeData = deliveryDayValues.length > 0;
  const avgDeliveryDays = round(average(deliveryDayValues), 2);

  // STRICT on-time delivery: ONLY records with BOTH valid Expected_Delivery_Date and Actual_Delivery_Date
  const dateComparableRecords = activeRecords.filter((r) => r.isOnTime !== null);
  const onTimeCount = dateComparableRecords.filter((r) => r.isOnTime === true).length;
  const lateCount = dateComparableRecords.filter((r) => r.isOnTime === false).length;
  const onTimeSampleSize = dateComparableRecords.length;
  const onTimeDeliveryPct =
    onTimeSampleSize > 0 ? round((onTimeCount / onTimeSampleSize) * 100, 1) : null;
  const onTimeMethod: KpiMetrics['onTimeMethod'] =
    onTimeSampleSize > 0 ? 'expected_vs_actual' : 'none';

  const costValues = activeRecords
    .map((r) => r.shippingCost)
    .filter((v): v is number => v !== null);
  const hasCostData = costValues.length > 0;
  const totalShippingCost = hasCostData ? round(costValues.reduce((a, b) => a + b, 0), 2) : null;
  const avgShippingCost = round(average(costValues), 2);

  const distanceValues = activeRecords
    .map((r) => r.distanceKm)
    .filter((v): v is number => v !== null && v > 0);
  const avgDistanceKm = round(average(distanceValues), 1);

  const costPerKmValues = activeRecords
    .filter((r) => r.shippingCost !== null && r.distanceKm !== null && r.distanceKm > 0)
    .map((r) => (r.shippingCost as number) / (r.distanceKm as number));
  const avgCostPerKm = round(average(costPerKmValues), 3);

  // Delivery success rate = Completed deliveries (Delivered + Delayed) / Total unique orders.
  // Explicitly excludes Pending, Cancelled, and Other/Unknown.
  const completedDeliveriesCount = hasStatusData ? (deliveredOrders ?? 0) + (delayedOrders ?? 0) : null;
  const deliverySuccessRate =
    hasStatusData && totalOrders > 0 && completedDeliveriesCount !== null
      ? round((completedDeliveriesCount / totalOrders) * 100, 1)
      : null;

  const deliveredStatusSharePct =
    hasStatusData && totalOrders > 0 && deliveredOrders !== null
      ? round((deliveredOrders / totalOrders) * 100, 1)
      : null;

  const kpis: KpiMetrics = {
    totalOrders,
    deliveredOrders,
    pendingOrders,
    delayedOrders,
    cancelledOrders,
    otherOrUnknownOrders,
    avgDeliveryDays,
    deliveryTimeSampleSize: deliveryDayValues.length,
    onTimeCount,
    lateCount,
    onTimeDeliveryPct,
    onTimeSampleSize,
    totalShippingCost,
    avgShippingCost,
    costSampleSize: costValues.length,
    deliverySuccessRate,
    completedDeliveriesCount,
    deliveredStatusSharePct,
    avgDistanceKm,
    distanceSampleSize: distanceValues.length,
    avgCostPerKm,
    costPerKmSampleSize: costPerKmValues.length,
    hasStatusData,
    hasDeliveryTimeData,
    hasOnTimeData: onTimeDeliveryPct !== null,
    hasCostData,
    onTimeMethod,
  };

  // Explicit KPI definitions with exact numerators & denominators
  const kpiDefinitions: KpiDefinition[] = [
    {
      key: 'totalOrders',
      label: 'Total orders',
      valueDisplay: `${totalOrders.toLocaleString()} orders`,
      formula: 'Total CSV rows − Duplicate rows',
      numerator: `${quality.totalRows} rows − ${quality.duplicateRowCount} duplicate(s)`,
      denominator: 'All unique shipment records in file',
      note: 'Duplicates matched by Order_ID (or full row when Order_ID is absent) are excluded from all aggregations.',
    },
    {
      key: 'statusCounts',
      label: 'Order status counts',
      valueDisplay: hasStatusData
        ? `${deliveredOrders} Delivered · ${delayedOrders} Delayed · ${pendingOrders} Pending · ${cancelledOrders} Cancelled${(otherOrUnknownOrders ?? 0) > 0 ? ` · ${otherOrUnknownOrders} Other/Unknown` : ''}`
        : 'Unavailable',
      formula: 'Count of unique orders per normalized Delivery_Status',
      numerator: 'Orders in each status category',
      denominator: `${totalOrders} unique orders`,
      note: 'Delivered, Delayed, Pending, Cancelled, and Other/Unknown are tracked separately and always sum to Total orders.',
    },
    {
      key: 'onTimeDeliveryPct',
      label: 'On-time delivery rate',
      valueDisplay: onTimeDeliveryPct !== null ? `${onTimeDeliveryPct.toFixed(1)}%` : 'Unavailable',
      formula: 'Orders with Actual_Delivery_Date <= Expected_Delivery_Date ÷ Evaluated orders × 100',
      numerator: onTimeSampleSize > 0 ? `${onTimeCount} on-time orders` : '0',
      denominator:
        onTimeSampleSize > 0
          ? `${onTimeSampleSize} unique orders with valid Expected & Actual delivery dates`
          : 'Requires valid Expected_Delivery_Date and Actual_Delivery_Date',
      note: 'Calculated strictly from valid Expected_Delivery_Date and Actual_Delivery_Date pairs only; never falls back to status text.',
    },
    {
      key: 'avgDeliveryDays',
      label: 'Average delivery time',
      valueDisplay: avgDeliveryDays !== null ? `${avgDeliveryDays.toFixed(2)} days` : 'Unavailable',
      formula: 'Sum of (delivery date − Order_Date) ÷ Valid pairs',
      numerator: `${deliveryDayValues.length} valid non-negative transit durations`,
      denominator: `${deliveryDayValues.length} unique orders with valid Order_Date & delivery date`,
      note: 'Uses Actual_Delivery_Date when available, otherwise Delivery_Date. Negative or unparseable date pairs are excluded.',
    },
    {
      key: 'deliverySuccessRate',
      label: 'Delivery success rate',
      valueDisplay: deliverySuccessRate !== null ? `${deliverySuccessRate.toFixed(1)}%` : 'Unavailable',
      formula: '(Delivered + Delayed) ÷ Total unique orders × 100',
      numerator:
        completedDeliveriesCount !== null
          ? `${deliveredOrders} Delivered + ${delayedOrders} Delayed = ${completedDeliveriesCount} completed deliveries`
          : 'Unavailable',
      denominator: `${totalOrders} unique orders`,
      note: 'Measures completed deliveries that reached the customer (on time or late). Excludes Pending, Cancelled, and Other/Unknown. Compare against On-time delivery rate for SLA punctuality.',
    },
    {
      key: 'totalShippingCost',
      label: 'Total / Avg shipping cost',
      valueDisplay: hasCostData
        ? `${formatCurrency(totalShippingCost, currency)} total · ${formatCurrency(avgShippingCost, currency)} avg`
        : 'Unavailable',
      formula: 'Sum and mean of valid numeric Shipping_Cost values',
      numerator: `${costValues.length} valid numeric cost rows`,
      denominator: `${costValues.length} unique orders with valid Shipping_Cost`,
      note: `Currency status: ${currency.label}. ${currency.source === 'unspecified' ? 'No currency code or symbol was detected in the uploaded CSV, so values are displayed without assuming USD/$.' : `Detected from ${currency.source.replace('_', ' ')}.`}`,
    },
  ];

  // City metrics
  const cityMetrics: CityMetric[] = [];
  let missingCityOrders = 0;
  if (presentSet.has('Customer_City')) {
    const cityMap = new Map<string, ShipmentRecord[]>();
    for (const r of activeRecords) {
      if (!r.customerCity) {
        missingCityOrders += 1;
        continue;
      }
      const list = cityMap.get(r.customerCity) ?? [];
      list.push(r);
      cityMap.set(r.customerCity, list);
    }
    for (const [city, list] of cityMap.entries()) {
      const delivered = list.filter((r) => r.deliveryStatus === 'Delivered').length;
      const delayed = list.filter((r) => r.deliveryStatus === 'Delayed').length;
      const pending = list.filter((r) => r.deliveryStatus === 'Pending').length;
      const cancelled = list.filter((r) => r.deliveryStatus === 'Cancelled').length;
      const other = list.length - delivered - delayed - pending - cancelled;
      const dateOnTimeList = list.filter((r) => r.isOnTime !== null);
      const cityOnTimeCount = dateOnTimeList.filter((r) => r.isOnTime === true).length;
      const cityLateCount = dateOnTimeList.filter((r) => r.isOnTime === false).length;
      const onTimeRate =
        dateOnTimeList.length > 0
          ? round((cityOnTimeCount / dateOnTimeList.length) * 100, 1)
          : null;
      const costs = list.map((r) => r.shippingCost).filter((v): v is number => v !== null);
      const days = list.map((r) => r.deliveryDays).filter((v): v is number => v !== null);
      cityMetrics.push({
        city,
        total: list.length,
        delivered,
        delayed,
        pending,
        cancelled,
        other,
        delayRate: hasStatusData && list.length > 0 ? round((delayed / list.length) * 100, 1) : null,
        onTimeCount: cityOnTimeCount,
        lateCount: cityLateCount,
        onTimeSampleSize: dateOnTimeList.length,
        onTimeRate,
        avgDeliveryDays: round(average(days), 2),
        deliveryTimeSampleSize: days.length,
        totalShippingCost: costs.length > 0 ? round(costs.reduce((a, b) => a + b, 0), 2) : null,
        avgShippingCost: round(average(costs), 2),
        costSampleSize: costs.length,
        hasSufficientSample: list.length >= MIN_ORDERS_FOR_COMPARISON,
      });
    }
    cityMetrics.sort((a, b) => b.delayed - a.delayed || (b.delayRate ?? -1) - (a.delayRate ?? -1) || b.total - a.total);
  }

  // Warehouse metrics
  const warehouseMetrics: WarehouseMetric[] = [];
  let missingWarehouseOrders = 0;
  if (presentSet.has('Warehouse')) {
    const whMap = new Map<string, ShipmentRecord[]>();
    for (const r of activeRecords) {
      if (!r.warehouse) {
        missingWarehouseOrders += 1;
        continue;
      }
      const list = whMap.get(r.warehouse) ?? [];
      list.push(r);
      whMap.set(r.warehouse, list);
    }
    for (const [warehouse, list] of whMap.entries()) {
      const delivered = list.filter((r) => r.deliveryStatus === 'Delivered').length;
      const delayed = list.filter((r) => r.deliveryStatus === 'Delayed').length;
      const pending = list.filter((r) => r.deliveryStatus === 'Pending').length;
      const cancelled = list.filter((r) => r.deliveryStatus === 'Cancelled').length;
      const other = list.length - delivered - delayed - pending - cancelled;
      const costs = list.map((r) => r.shippingCost).filter((v): v is number => v !== null);
      const days = list.map((r) => r.deliveryDays).filter((v): v is number => v !== null);
      warehouseMetrics.push({
        warehouse,
        total: list.length,
        delivered,
        delayed,
        pending,
        cancelled,
        other,
        delayRate: hasStatusData && list.length > 0 ? round((delayed / list.length) * 100, 1) : null,
        avgDeliveryDays: round(average(days), 2),
        deliveryTimeSampleSize: days.length,
        totalShippingCost: costs.length > 0 ? round(costs.reduce((a, b) => a + b, 0), 2) : null,
        costSampleSize: costs.length,
        hasSufficientSample: list.length >= MIN_ORDERS_FOR_COMPARISON,
      });
    }
    warehouseMetrics.sort((a, b) => b.total - a.total);
  }

  // Delivery partner metrics (strict date-based on-time rate & safe ranking)
  const partnerMetrics: PartnerMetric[] = [];
  let missingPartnerOrders = 0;
  if (presentSet.has('Delivery_Partner')) {
    const pMap = new Map<string, ShipmentRecord[]>();
    for (const r of activeRecords) {
      if (!r.deliveryPartner) {
        missingPartnerOrders += 1;
        continue;
      }
      const list = pMap.get(r.deliveryPartner) ?? [];
      list.push(r);
      pMap.set(r.deliveryPartner, list);
    }
    for (const [partner, list] of pMap.entries()) {
      const delivered = list.filter((r) => r.deliveryStatus === 'Delivered').length;
      const delayed = list.filter((r) => r.deliveryStatus === 'Delayed').length;
      const pending = list.filter((r) => r.deliveryStatus === 'Pending').length;
      const cancelled = list.filter((r) => r.deliveryStatus === 'Cancelled').length;
      const other = list.length - delivered - delayed - pending - cancelled;
      const dateOnTimeList = list.filter((r) => r.isOnTime !== null);
      const pOnTimeCount = dateOnTimeList.filter((r) => r.isOnTime === true).length;
      const pLateCount = dateOnTimeList.filter((r) => r.isOnTime === false).length;
      const onTimeRate =
        dateOnTimeList.length > 0
          ? round((pOnTimeCount / dateOnTimeList.length) * 100, 1)
          : null;
      const costs = list.map((r) => r.shippingCost).filter((v): v is number => v !== null);
      const days = list.map((r) => r.deliveryDays).filter((v): v is number => v !== null);
      const cpkm = list
        .filter((r) => r.shippingCost !== null && r.distanceKm !== null && r.distanceKm > 0)
        .map((r) => (r.shippingCost as number) / (r.distanceKm as number));
      const hasSufficientSample = list.length >= MIN_ORDERS_FOR_COMPARISON;
      const eligibleForTopRank =
        onTimeRate !== null &&
        onTimeRate > 0 &&
        dateOnTimeList.length >= MIN_ORDERS_FOR_COMPARISON;

      partnerMetrics.push({
        partner,
        total: list.length,
        delivered,
        delayed,
        pending,
        cancelled,
        other,
        onTimeCount: pOnTimeCount,
        lateCount: pLateCount,
        onTimeSampleSize: dateOnTimeList.length,
        onTimeRate,
        delayRate: hasStatusData && list.length > 0 ? round((delayed / list.length) * 100, 1) : null,
        deliverySuccessRate:
          hasStatusData && list.length > 0 ? round(((delivered + delayed) / list.length) * 100, 1) : null,
        avgDeliveryDays: round(average(days), 2),
        deliveryTimeSampleSize: days.length,
        totalShippingCost: costs.length > 0 ? round(costs.reduce((a, b) => a + b, 0), 2) : null,
        avgShippingCost: round(average(costs), 2),
        costSampleSize: costs.length,
        avgCostPerKm: round(average(cpkm), 3),
        hasSufficientSample,
        eligibleForTopRank,
        rank: null,
      });
    }

    // Sort: eligible with highest on-time %, then fastest avg delivery days, then highest sample size
    partnerMetrics.sort((a, b) => {
      const aRate = a.onTimeRate ?? -1;
      const bRate = b.onTimeRate ?? -1;
      if (bRate !== aRate) return bRate - aRate;
      const aDays = a.avgDeliveryDays ?? Infinity;
      const bDays = b.avgDeliveryDays ?? Infinity;
      if (aDays !== bDays) return aDays - bDays;
      return b.onTimeSampleSize - a.onTimeSampleSize || b.total - a.total;
    });

    // Assign numeric rank only to partners with valid on-time > 0% and sufficient sample size
    let nextRank = 1;
    for (const p of partnerMetrics) {
      if (p.eligibleForTopRank) {
        p.rank = nextRank;
        nextRank += 1;
      }
    }
  }

  // Comparison reliability summary
  const eligiblePartners = partnerMetrics.filter((p) => p.eligibleForTopRank);
  const reliablePartnersByVolume = partnerMetrics.filter((p) => p.onTimeSampleSize >= MIN_ORDERS_FOR_COMPARISON);
  const topOnTimePartner = eligiblePartners.length > 0 ? eligiblePartners[0] : null;

  let topPartnerMessage: string;
  if (partnerMetrics.length === 0) {
    topPartnerMessage = 'Unavailable — Delivery_Partner column is missing or empty.';
  } else if (onTimeSampleSize === 0) {
    topPartnerMessage =
      'No top performer assigned — valid Expected_Delivery_Date and Actual_Delivery_Date pairs are required to compute on-time delivery rate.';
  } else if (eligiblePartners.length === 0) {
    const anyPositive = partnerMetrics.some((p) => p.onTimeRate !== null && p.onTimeRate > 0);
    if (!anyPositive) {
      topPartnerMessage =
        'No top performer assigned — all evaluated delivery partners have a 0% on-time delivery rate.';
    } else {
      topPartnerMessage = `No top performer assigned — no delivery partner meets the minimum of ${MIN_ORDERS_FOR_COMPARISON} date-evaluated orders with an on-time rate above 0%.`;
    }
  } else {
    topPartnerMessage = `${topOnTimePartner!.partner} (${topOnTimePartner!.onTimeRate}% on-time across ${topOnTimePartner!.onTimeCount}/${topOnTimePartner!.onTimeSampleSize} date-evaluated orders).`;
  }

  const hasReliablePartnerComparison = reliablePartnersByVolume.length >= 2;
  const partnerComparisonNote = hasReliablePartnerComparison
    ? `${reliablePartnersByVolume.length} of ${partnerMetrics.length} delivery partners have at least ${MIN_ORDERS_FOR_COMPARISON} date-evaluated orders for comparison.`
    : partnerMetrics.length === 0
    ? 'No delivery partner data available.'
    : `Insufficient data for a reliable delivery partner comparison (fewer than 2 partners have ≥${MIN_ORDERS_FOR_COMPARISON} date-evaluated orders).`;

  const reliableCities = cityMetrics.filter((c) => c.hasSufficientSample);
  const hasReliableCityComparison = reliableCities.length >= 2;
  const cityComparisonNote = hasReliableCityComparison
    ? `${reliableCities.length} of ${cityMetrics.length} cities have at least ${MIN_ORDERS_FOR_COMPARISON} unique orders for comparison.`
    : cityMetrics.length === 0
    ? 'No city data available.'
    : `Insufficient data for a reliable city comparison (fewer than 2 cities have ≥${MIN_ORDERS_FOR_COMPARISON} unique orders).`;

  const comparison: ComparisonSummary = {
    minOrdersForComparison: MIN_ORDERS_FOR_COMPARISON,
    topOnTimePartner,
    topPartnerMessage,
    hasReliablePartnerComparison,
    reliablePartnerCount: reliablePartnersByVolume.length,
    partnerComparisonNote,
    hasReliableCityComparison,
    reliableCityCount: reliableCities.length,
    cityComparisonNote,
    missingCityOrders,
    missingWarehouseOrders,
    missingPartnerOrders,
  };

  // Monthly trends
  const monthlyTrends: MonthlyTrend[] = [];
  if (presentSet.has('Order_Date')) {
    const mMap = new Map<string, ShipmentRecord[]>();
    for (const r of activeRecords) {
      if (!r.orderDate) continue;
      const key = `${r.orderDate.getUTCFullYear()}-${String(r.orderDate.getUTCMonth() + 1).padStart(2, '0')}`;
      const list = mMap.get(key) ?? [];
      list.push(r);
      mMap.set(key, list);
    }
    const monthFmt = new Intl.DateTimeFormat('en-US', { month: 'short', year: 'numeric', timeZone: 'UTC' });
    const sortedKeys = Array.from(mMap.keys()).sort();
    for (const key of sortedKeys) {
      const list = mMap.get(key) ?? [];
      const [y, m] = key.split('-').map(Number);
      const delivered = list.filter((r) => r.deliveryStatus === 'Delivered').length;
      const delayed = list.filter((r) => r.deliveryStatus === 'Delayed').length;
      const pending = list.filter((r) => r.deliveryStatus === 'Pending').length;
      const cancelled = list.filter((r) => r.deliveryStatus === 'Cancelled').length;
      const other = list.length - delivered - delayed - pending - cancelled;
      const costs = list.map((r) => r.shippingCost).filter((v): v is number => v !== null);
      const days = list.map((r) => r.deliveryDays).filter((v): v is number => v !== null);
      monthlyTrends.push({
        monthKey: key,
        monthLabel: monthFmt.format(new Date(Date.UTC(y, m - 1, 1))),
        total: list.length,
        delivered,
        delayed,
        pending,
        cancelled,
        other,
        totalShippingCost: costs.length > 0 ? round(costs.reduce((a, b) => a + b, 0), 2) : null,
        costSampleSize: costs.length,
        avgDeliveryDays: round(average(days), 2),
      });
    }
  }

  // Status breakdown
  const statusBreakdown: StatusBreakdown[] = [];
  if (hasStatusData) {
    const sMap = new Map<string, number>();
    for (const r of activeRecords) {
      sMap.set(r.deliveryStatus, (sMap.get(r.deliveryStatus) ?? 0) + 1);
    }
    for (const [status, count] of sMap.entries()) {
      statusBreakdown.push({
        status,
        count,
        percentage: totalOrders > 0 ? round((count / totalOrders) * 100, 1) ?? 0 : 0,
      });
    }
    statusBreakdown.sort((a, b) => b.count - a.count);
  }

  // Payment mode metrics
  const paymentMetrics: PaymentModeMetric[] = [];
  if (presentSet.has('Payment_Mode')) {
    const pmMap = new Map<string, ShipmentRecord[]>();
    for (const r of activeRecords) {
      if (!r.paymentMode) continue;
      const list = pmMap.get(r.paymentMode) ?? [];
      list.push(r);
      pmMap.set(r.paymentMode, list);
    }
    for (const [mode, list] of pmMap.entries()) {
      const costs = list.map((r) => r.shippingCost).filter((v): v is number => v !== null);
      const delayed = list.filter((r) => r.deliveryStatus === 'Delayed').length;
      paymentMetrics.push({
        mode,
        total: list.length,
        totalShippingCost: costs.length > 0 ? round(costs.reduce((a, b) => a + b, 0), 2) : null,
        avgShippingCost: round(average(costs), 2),
        costSampleSize: costs.length,
        delayed,
        delayRate: hasStatusData && list.length > 0 ? round((delayed / list.length) * 100, 1) : null,
      });
    }
    paymentMetrics.sort((a, b) => b.total - a.total);
  }

  // Strict date-based On-time vs Late summary (no status fallback)
  const onTimeVsDelayed: OnTimeVsDelayed = {
    onTime: onTimeCount,
    late: lateCount,
    notEvaluated: totalOrders - onTimeSampleSize,
    denominator: onTimeSampleSize,
    onTimePct: onTimeSampleSize > 0 ? round((onTimeCount / onTimeSampleSize) * 100, 1) : null,
    latePct: onTimeSampleSize > 0 ? round((lateCount / onTimeSampleSize) * 100, 1) : null,
  };

  const delayedShipments = activeRecords.filter(
    (r) => r.deliveryStatus === 'Delayed' || r.isOnTime === false
  );

  // Cost by distance bands
  const costByDistanceBands: DatasetAnalytics['costByDistanceBands'] = [];
  if (presentSet.has('Distance_KM') && presentSet.has('Shipping_Cost')) {
    const bands = [
      { label: '0–250 km', min: 0, max: 250 },
      { label: '251–450 km', min: 250.001, max: 450 },
      { label: '451–600 km', min: 450.001, max: 600 },
      { label: '600+ km', min: 600.001, max: Infinity },
    ];
    for (const band of bands) {
      const subset = activeRecords.filter(
        (r) =>
          r.distanceKm !== null &&
          r.shippingCost !== null &&
          r.distanceKm >= band.min &&
          r.distanceKm <= band.max
      );
      if (subset.length > 0) {
        const costs = subset.map((r) => r.shippingCost as number);
        const days = subset.map((r) => r.deliveryDays).filter((v): v is number => v !== null);
        costByDistanceBands.push({
          band: band.label,
          orders: subset.length,
          avgCost: round(average(costs), 2) ?? 0,
          avgDays: round(average(days), 2),
        });
      }
    }
  }

  return {
    analytics: {
      quality,
      currency,
      records,
      kpis,
      kpiDefinitions,
      comparison,
      cityMetrics,
      warehouseMetrics,
      partnerMetrics,
      monthlyTrends,
      statusBreakdown,
      paymentMetrics,
      onTimeVsDelayed,
      delayedShipments,
      costByDistanceBands,
    },
  };
}

export function buildSummaryPayloadForAI(analytics: DatasetAnalytics) {
  return {
    filename: analytics.quality.filename,
    isSampleDataset: analytics.quality.isSample,
    currency: analytics.currency,
    dataQuality: {
      totalRowsInFile: analytics.quality.totalRows,
      uniqueOrdersAnalyzed: analytics.quality.uniqueRows,
      duplicateRowsExcluded: analytics.quality.duplicateRowCount,
      missingCells: analytics.quality.totalMissingCells,
      invalidTypeCells: analytics.quality.totalInvalidCells,
      presentColumns: analytics.quality.presentColumns,
      missingColumns: analytics.quality.missingColumns,
    },
    kpis: analytics.kpis,
    kpiDefinitions: analytics.kpiDefinitions,
    comparisonEligibility: {
      minOrdersForComparison: analytics.comparison.minOrdersForComparison,
      topOnTimePartner: analytics.comparison.topOnTimePartner
        ? {
            partner: analytics.comparison.topOnTimePartner.partner,
            onTimeRate: analytics.comparison.topOnTimePartner.onTimeRate,
            onTimeCount: analytics.comparison.topOnTimePartner.onTimeCount,
            onTimeSampleSize: analytics.comparison.topOnTimePartner.onTimeSampleSize,
          }
        : null,
      topPartnerMessage: analytics.comparison.topPartnerMessage,
      hasReliablePartnerComparison: analytics.comparison.hasReliablePartnerComparison,
      partnerComparisonNote: analytics.comparison.partnerComparisonNote,
      hasReliableCityComparison: analytics.comparison.hasReliableCityComparison,
      cityComparisonNote: analytics.comparison.cityComparisonNote,
      missingCityOrders: analytics.comparison.missingCityOrders,
      missingWarehouseOrders: analytics.comparison.missingWarehouseOrders,
      missingPartnerOrders: analytics.comparison.missingPartnerOrders,
    },
    cityPerformance: analytics.cityMetrics.slice(0, 25),
    warehousePerformance: analytics.warehouseMetrics.slice(0, 15),
    deliveryPartnerPerformance: analytics.partnerMetrics.slice(0, 20),
    monthlyTrends: analytics.monthlyTrends.slice(0, 24),
    statusBreakdown: analytics.statusBreakdown,
    paymentModeMetrics: analytics.paymentMetrics.slice(0, 10),
    costByDistanceBands: analytics.costByDistanceBands,
  };
}

export function formatDate(date: Date | null, raw = ''): string {
  if (!date) return raw ? `${raw} (invalid)` : '—';
  return date.toISOString().slice(0, 10);
}

export function exportAnalyticsCsv(records: ShipmentRecord[], filename = 'filtered_shipments.csv') {
  const rows = records.map((r) => ({
    Order_ID: r.orderId ?? '',
    Order_Date: formatDate(r.orderDate, r.orderDateRaw),
    Expected_Delivery_Date: formatDate(r.expectedDeliveryDate, r.expectedDeliveryDateRaw),
    Actual_Delivery_Date: formatDate(r.actualDeliveryDate ?? r.deliveryDate, r.actualDeliveryDateRaw || r.deliveryDateRaw),
    Customer_City: r.customerCity ?? '',
    Warehouse: r.warehouse ?? '',
    Delivery_Partner: r.deliveryPartner ?? '',
    Delivery_Status: r.deliveryStatus,
    Shipping_Cost: r.shippingCost ?? '',
    Distance_KM: r.distanceKm ?? '',
    Payment_Mode: r.paymentMode ?? '',
    Delivery_Days: r.deliveryDays ?? '',
    On_Time_Date_Check: r.isOnTime === true ? 'On time' : r.isOnTime === false ? 'Late' : 'Not evaluated',
  }));
  const csv = Papa.unparse(rows);
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
