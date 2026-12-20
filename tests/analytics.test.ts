import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {
  buildSummaryPayloadForAI,
  formatCurrency,
  parseDateSafe,
  parseLogisticsCsv,
  parseNumberSafe,
} from '../src/utils/analytics.ts';

const SAMPLE_CSV_PATH = path.resolve(process.cwd(), 'data', 'sample_logistics_orders.csv');
const SAMPLE_CSV = fs.readFileSync(SAMPLE_CSV_PATH, 'utf-8');

test('1. Sample CSV matches independent raw calculations and reconciles totals', () => {
  const res = parseLogisticsCsv(SAMPLE_CSV, 'sample_logistics_orders.csv', true);
  assert.equal(res.error, undefined);
  const a = res.analytics!;

  assert.equal(a.quality.totalRows, 120);
  assert.equal(a.quality.duplicateRowCount, 2);
  assert.deepEqual(a.quality.duplicateOrderIds.sort(), ['ORD-1004', 'ORD-1020']);
  assert.equal(a.quality.uniqueRows, 118);
  assert.equal(a.kpis.totalOrders, 118);

  // Status buckets sum exactly to unique orders
  const statusSum =
    (a.kpis.deliveredOrders ?? 0) +
    (a.kpis.delayedOrders ?? 0) +
    (a.kpis.pendingOrders ?? 0) +
    (a.kpis.cancelledOrders ?? 0) +
    (a.kpis.otherOrUnknownOrders ?? 0);
  assert.equal(statusSum, a.kpis.totalOrders);
  assert.equal(a.kpis.deliveredOrders, 68);
  assert.equal(a.kpis.delayedOrders, 39);
  assert.equal(a.kpis.pendingOrders, 10);
  assert.equal(a.kpis.cancelledOrders, 1);

  // City, warehouse, and partner totals reconcile to totalOrders including missing counts
  const citySum = a.cityMetrics.reduce((acc, c) => acc + c.total, 0) + a.comparison.missingCityOrders;
  const whSum = a.warehouseMetrics.reduce((acc, w) => acc + w.total, 0) + a.comparison.missingWarehouseOrders;
  const partnerSum = a.partnerMetrics.reduce((acc, p) => acc + p.total, 0) + a.comparison.missingPartnerOrders;
  assert.equal(citySum, 118);
  assert.equal(whSum, 118);
  assert.equal(partnerSum, 118);

  // Strict expected vs actual on-time rate
  assert.equal(a.kpis.onTimeMethod, 'expected_vs_actual');
  assert.equal(a.kpis.onTimeSampleSize, 108);
  assert.equal(a.kpis.onTimeCount, 69);
  assert.equal(a.kpis.onTimeDeliveryPct, 63.9);

  // Delivery success rate = (Delivered + Delayed) / Total
  assert.equal(a.kpis.completedDeliveriesCount, 107);
  assert.equal(a.kpis.deliverySuccessRate, 90.7);

  // Unspecified currency never fabricates "$"
  assert.equal(a.currency.source, 'unspecified');
  assert.equal(a.currency.code, null);
  assert.ok(!formatCurrency(a.kpis.totalShippingCost, a.currency).includes('$'));
});

test('2. Different valid CSV with alias headers, INR currency, and distinct entities works', () => {
  const customCsv = [
    'ID,Created At,Expected Date,Actual Date,City,Hub,Carrier,Shipping_Cost (INR),Status,Distance',
    'S-1,2026-03-01,2026-03-04,2026-03-03,Mumbai,West Hub,AlphaX,250,Delivered,120',
    'S-2,2026-03-02,2026-03-05,2026-03-07,Pune,West Hub,BetaY,400,Delayed,200',
    'S-3,2026-03-03,2026-03-06,2026-03-06,Mumbai,West Hub,AlphaX,300,Delivered,150',
  ].join('\n');

  const res = parseLogisticsCsv(customCsv, 'india_shipments.csv', false);
  assert.equal(res.error, undefined);
  const a = res.analytics!;
  assert.equal(a.kpis.totalOrders, 3);
  assert.equal(a.currency.code, 'INR');
  assert.equal(a.kpis.totalShippingCost, 950);
  assert.equal(a.kpis.onTimeCount, 2);
  assert.equal(a.kpis.onTimeSampleSize, 3);
  assert.equal(a.kpis.onTimeDeliveryPct, 66.7);
  assert.equal(a.cityMetrics.find((c) => c.city === 'Mumbai')?.total, 2);
  assert.equal(a.partnerMetrics.find((p) => p.partner === 'AlphaX')?.onTimeRate, 100);
});

test('3. Missing columns accurately report unavailable analyses and null KPIs', () => {
  const partialCsv = 'Order_ID,Order_Date,Delivery_Status\nA1,2026-01-01,Delivered\nA2,2026-01-04,Delayed';
  const a = parseLogisticsCsv(partialCsv, 'partial.csv').analytics!;

  assert.equal(a.kpis.totalShippingCost, null);
  assert.equal(a.kpis.avgDeliveryDays, null);
  // Strict date-only on-time: MUST be null even when Delivery_Status exists
  assert.equal(a.kpis.onTimeDeliveryPct, null);
  assert.equal(a.kpis.onTimeMethod, 'none');
  assert.ok(a.quality.missingColumns.includes('Shipping_Cost'));
  assert.ok(a.quality.missingColumns.includes('Expected_Delivery_Date'));
  assert.ok(a.quality.missingColumns.includes('Actual_Delivery_Date'));
  assert.ok(a.quality.unavailableAnalyses.length >= 6);
});

test('4. Duplicate detection works by Order_ID and preserves raw records for auditability', () => {
  const dupCsv = [
    'Order_ID,Customer_City,Shipping_Cost',
    'D-1,Austin,20',
    'D-1,Austin,20',
    'D-2,Dallas,30',
  ].join('\n');
  const a = parseLogisticsCsv(dupCsv, 'dups.csv').analytics!;
  assert.equal(a.records.length, 3, 'Original rows must be preserved');
  assert.equal(a.quality.duplicateRowCount, 1);
  assert.equal(a.kpis.totalOrders, 2);
  assert.equal(a.kpis.totalShippingCost, 50);
  assert.equal(a.records[1].isDuplicate, true);
});

test('5. Invalid dates, invalid numbers, and negative transit durations are flagged safely', () => {
  assert.equal(parseDateSafe('2026-02-30'), null);
  assert.equal(parseDateSafe('not-a-date'), null);
  assert.ok(parseDateSafe('2026-01-15') instanceof Date);
  assert.equal(parseNumberSafe('INVALID'), null);
  assert.equal(parseNumberSafe('₹1,250.50'), 1250.5);

  const badCsv = [
    'Order_ID,Order_Date,Actual_Delivery_Date,Shipping_Cost',
    'X-1,2026-01-10,2026-01-05,100', // negative transit days
    'X-2,bad-date,2026-01-12,abc',
  ].join('\n');
  const a = parseLogisticsCsv(badCsv, 'bad.csv').analytics!;
  assert.equal(a.quality.totalInvalidCells, 2);
  assert.equal(a.kpis.avgDeliveryDays, null, 'Negative transit duration must be excluded');
  assert.equal(a.kpis.totalShippingCost, 100);
});

test('6. Missing value tokens (empty, N/A, null, NA) are accurately detected', () => {
  const missingCsv = [
    'Order_ID,Customer_City,Warehouse,Shipping_Cost',
    'M-1,,Hub A,10',
    'M-2,N/A,Hub A,null',
    'M-3,NA,Hub B,20',
  ].join('\n');
  const a = parseLogisticsCsv(missingCsv, 'missing.csv').analytics!;
  assert.equal(a.quality.totalMissingCells, 4);
  assert.equal(a.comparison.missingCityOrders, 3);
});

test('7. Empty CSV and header-only CSV return clear validation errors', () => {
  assert.ok(parseLogisticsCsv('', 'empty.csv').error);
  assert.ok(parseLogisticsCsv('   \n  ', 'blank.csv').error);
  assert.ok(parseLogisticsCsv('Order_ID,Customer_City\n', 'headers_only.csv').error);
});

test('8. Delivery partners with 0% on-time or small sample are never ranked top performer', () => {
  const zeroCsv = [
    'Order_ID,Order_Date,Expected_Delivery_Date,Actual_Delivery_Date,Delivery_Partner,Delivery_Status',
    '1,2026-01-01,2026-01-03,2026-01-05,CarrierA,Delayed',
    '2,2026-01-01,2026-01-03,2026-01-06,CarrierA,Delayed',
    '3,2026-01-01,2026-01-03,2026-01-07,CarrierA,Delayed',
    '4,2026-01-01,2026-01-03,2026-01-05,CarrierB,Delayed',
  ].join('\n');
  const a = parseLogisticsCsv(zeroCsv, 'zero.csv').analytics!;
  assert.equal(a.comparison.topOnTimePartner, null);
  assert.ok(a.comparison.topPartnerMessage.includes('0%'));
  assert.ok(a.partnerMetrics.every((p) => p.rank === null));
  assert.equal(a.comparison.hasReliablePartnerComparison, false);
});

test('9. Multi-currency detection handles EUR column, USD symbol, and mixed currencies', () => {
  const eur = parseLogisticsCsv('Order_ID,Shipping_Cost,Currency\n1,20,EUR\n2,30,EUR', 'eur.csv').analytics!;
  assert.equal(eur.currency.code, 'EUR');
  const usd = parseLogisticsCsv('Order_ID,Shipping_Cost\n1,$12.50\n2,$15.00', 'usd.csv').analytics!;
  assert.equal(usd.currency.code, 'USD');
  const mixed = parseLogisticsCsv('Order_ID,Shipping_Cost\n1,$12.50\n2,₹500', 'mix.csv').analytics!;
  assert.equal(mixed.currency.source, 'mixed');
  assert.equal(mixed.currency.code, null);
});

test('10. AI summary payload includes denominators, currency, and comparison eligibility', () => {
  const a = parseLogisticsCsv(SAMPLE_CSV, 'sample_logistics_orders.csv', true).analytics!;
  const payload = buildSummaryPayloadForAI(a);
  assert.equal(payload.kpis.totalOrders, 118);
  assert.equal(payload.currency.source, 'unspecified');
  assert.ok(payload.kpiDefinitions.length >= 6);
  assert.equal(payload.comparisonEligibility.topOnTimePartner?.partner, 'RapidLine');
  assert.equal(payload.deliveryPartnerPerformance.find((p) => p.partner === 'MetroCourier')?.rank, null);
  assert.equal(payload.deliveryPartnerPerformance.find((p) => p.partner === 'BlueDart Express')?.rank, null);

  // Confirm monthly trend totals sum to valid dated unique orders
  const datedOrders = a.records.filter((r) => !r.isDuplicate && r.orderDate !== null).length;
  const trendSum = a.monthlyTrends.reduce((acc, m) => acc + m.total, 0);
  assert.equal(trendSum, datedOrders);
});
