export type CanonicalColumn =
  | 'Order_ID'
  | 'Order_Date'
  | 'Delivery_Date'
  | 'Customer_City'
  | 'Warehouse'
  | 'Delivery_Partner'
  | 'Shipping_Cost'
  | 'Delivery_Status'
  | 'Expected_Delivery_Date'
  | 'Actual_Delivery_Date'
  | 'Distance_KM'
  | 'Payment_Mode';

export const CANONICAL_COLUMNS: CanonicalColumn[] = [
  'Order_ID',
  'Order_Date',
  'Delivery_Date',
  'Customer_City',
  'Warehouse',
  'Delivery_Partner',
  'Shipping_Cost',
  'Delivery_Status',
  'Expected_Delivery_Date',
  'Actual_Delivery_Date',
  'Distance_KM',
  'Payment_Mode',
];

export const DATE_COLUMNS: CanonicalColumn[] = [
  'Order_Date',
  'Delivery_Date',
  'Expected_Delivery_Date',
  'Actual_Delivery_Date',
];

export const NUMERIC_COLUMNS: CanonicalColumn[] = ['Shipping_Cost', 'Distance_KM'];

export const MIN_ORDERS_FOR_COMPARISON = 3;

export type NormalizedStatus = 'Delivered' | 'Delayed' | 'Pending' | 'Cancelled' | 'Other' | 'Unknown';

export interface CurrencyInfo {
  code: string | null; // e.g. 'USD', 'INR', 'EUR', 'GBP', or null if unspecified
  symbol: string | null; // e.g. '$', '₹', '€', '£', or null
  label: string; // e.g. 'USD ($)' or 'Unspecified currency'
  source: 'column' | 'header' | 'cell_symbol' | 'mixed' | 'unspecified';
}

export interface ShipmentRecord {
  rowIndex: number;
  orderId: string | null;
  orderDate: Date | null;
  orderDateRaw: string;
  deliveryDate: Date | null;
  deliveryDateRaw: string;
  expectedDeliveryDate: Date | null;
  expectedDeliveryDateRaw: string;
  actualDeliveryDate: Date | null;
  actualDeliveryDateRaw: string;
  customerCity: string | null;
  warehouse: string | null;
  deliveryPartner: string | null;
  shippingCost: number | null;
  shippingCostRaw: string;
  deliveryStatusRaw: string;
  deliveryStatus: NormalizedStatus;
  distanceKm: number | null;
  distanceKmRaw: string;
  paymentMode: string | null;
  deliveryDays: number | null;
  isOnTime: boolean | null; // Strictly computed from valid Expected_Delivery_Date & Actual_Delivery_Date only
  isDuplicate: boolean;
  rawRow: Record<string, string>;
}

export interface TypeIssue {
  column: CanonicalColumn;
  expectedType: 'date' | 'number';
  invalidCount: number;
  sampleValues: string[];
}

export interface ColumnMatch {
  canonical: CanonicalColumn;
  matchedHeader: string | null;
  present: boolean;
}

export interface UnavailableAnalysis {
  name: string;
  reason: string;
  missingColumns: string[];
}

export interface DataQualityReport {
  filename: string;
  isSample: boolean;
  totalRows: number;
  uniqueRows: number;
  duplicateRowCount: number;
  duplicateOrderIds: string[];
  totalColumnsInFile: number;
  rawHeaders: string[];
  columnMatches: ColumnMatch[];
  presentColumns: CanonicalColumn[];
  missingColumns: CanonicalColumn[];
  extraColumns: string[];
  missingValueCounts: Array<{ column: string; count: number; percentage: number }>;
  totalMissingCells: number;
  typeIssues: TypeIssue[];
  totalInvalidCells: number;
  completenessScore: number;
  unavailableAnalyses: UnavailableAnalysis[];
  parseWarnings: string[];
}

export interface KpiDefinition {
  key: string;
  label: string;
  valueDisplay: string;
  formula: string;
  numerator: string;
  denominator: string;
  note: string;
}

export interface KpiMetrics {
  totalOrders: number;
  deliveredOrders: number | null;
  pendingOrders: number | null;
  delayedOrders: number | null;
  cancelledOrders: number | null;
  otherOrUnknownOrders: number | null;
  avgDeliveryDays: number | null;
  deliveryTimeSampleSize: number;
  onTimeCount: number;
  lateCount: number;
  onTimeDeliveryPct: number | null;
  onTimeSampleSize: number;
  totalShippingCost: number | null;
  avgShippingCost: number | null;
  costSampleSize: number;
  deliverySuccessRate: number | null;
  completedDeliveriesCount: number | null;
  deliveredStatusSharePct: number | null;
  avgDistanceKm: number | null;
  distanceSampleSize: number;
  avgCostPerKm: number | null;
  costPerKmSampleSize: number;
  hasStatusData: boolean;
  hasDeliveryTimeData: boolean;
  hasOnTimeData: boolean;
  hasCostData: boolean;
  onTimeMethod: 'expected_vs_actual' | 'none';
}

export interface CityMetric {
  city: string;
  total: number;
  delivered: number;
  delayed: number;
  pending: number;
  cancelled: number;
  other: number;
  delayRate: number | null;
  onTimeCount: number;
  lateCount: number;
  onTimeSampleSize: number;
  onTimeRate: number | null;
  avgDeliveryDays: number | null;
  deliveryTimeSampleSize: number;
  totalShippingCost: number | null;
  avgShippingCost: number | null;
  costSampleSize: number;
  hasSufficientSample: boolean;
}

export interface WarehouseMetric {
  warehouse: string;
  total: number;
  delivered: number;
  delayed: number;
  pending: number;
  cancelled: number;
  other: number;
  delayRate: number | null;
  avgDeliveryDays: number | null;
  deliveryTimeSampleSize: number;
  totalShippingCost: number | null;
  costSampleSize: number;
  hasSufficientSample: boolean;
}

export interface PartnerMetric {
  partner: string;
  total: number;
  delivered: number;
  delayed: number;
  pending: number;
  cancelled: number;
  other: number;
  onTimeCount: number;
  lateCount: number;
  onTimeSampleSize: number;
  onTimeRate: number | null;
  delayRate: number | null;
  deliverySuccessRate: number | null;
  avgDeliveryDays: number | null;
  deliveryTimeSampleSize: number;
  totalShippingCost: number | null;
  avgShippingCost: number | null;
  costSampleSize: number;
  avgCostPerKm: number | null;
  hasSufficientSample: boolean;
  eligibleForTopRank: boolean;
  rank: number | null;
}

export interface MonthlyTrend {
  monthKey: string;
  monthLabel: string;
  total: number;
  delivered: number;
  delayed: number;
  pending: number;
  cancelled: number;
  other: number;
  totalShippingCost: number | null;
  costSampleSize: number;
  avgDeliveryDays: number | null;
}

export interface StatusBreakdown {
  status: string;
  count: number;
  percentage: number;
}

export interface PaymentModeMetric {
  mode: string;
  total: number;
  totalShippingCost: number | null;
  avgShippingCost: number | null;
  costSampleSize: number;
  delayed: number;
  delayRate: number | null;
}

export interface OnTimeVsDelayed {
  onTime: number;
  late: number;
  notEvaluated: number;
  denominator: number;
  onTimePct: number | null;
  latePct: number | null;
}

export interface ComparisonSummary {
  minOrdersForComparison: number;
  topOnTimePartner: PartnerMetric | null;
  topPartnerMessage: string;
  hasReliablePartnerComparison: boolean;
  reliablePartnerCount: number;
  partnerComparisonNote: string;
  hasReliableCityComparison: boolean;
  reliableCityCount: number;
  cityComparisonNote: string;
  missingCityOrders: number;
  missingWarehouseOrders: number;
  missingPartnerOrders: number;
}

export interface DatasetAnalytics {
  quality: DataQualityReport;
  currency: CurrencyInfo;
  records: ShipmentRecord[];
  kpis: KpiMetrics;
  kpiDefinitions: KpiDefinition[];
  comparison: ComparisonSummary;
  cityMetrics: CityMetric[];
  warehouseMetrics: WarehouseMetric[];
  partnerMetrics: PartnerMetric[];
  monthlyTrends: MonthlyTrend[];
  statusBreakdown: StatusBreakdown[];
  paymentMetrics: PaymentModeMetric[];
  onTimeVsDelayed: OnTimeVsDelayed;
  delayedShipments: ShipmentRecord[];
  costByDistanceBands: Array<{ band: string; orders: number; avgCost: number; avgDays: number | null }>;
}

export interface AIInsightResponse {
  summary: string;
  delayedCities: string;
  partnerPerformance: string;
  shippingCosts: string;
  operationalProblems: string[];
  recommendations: string[];
  dataLimitations: string[];
}
