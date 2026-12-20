import { useMemo, useState } from 'react';
import { ArrowUpDown, ChevronLeft, ChevronRight, Download, Search, X } from 'lucide-react';
import type { DatasetAnalytics, ShipmentRecord } from '../types/logistics';
import { exportAnalyticsCsv, formatCurrency, formatDate } from '../utils/analytics';

interface ShipmentsViewProps {
  analytics: DatasetAnalytics;
}

type SortKey =
  | 'orderId'
  | 'customerCity'
  | 'warehouse'
  | 'deliveryPartner'
  | 'deliveryStatus'
  | 'shippingCost'
  | 'deliveryDate'
  | 'deliveryDays';

const PAGE_SIZE = 20;

export function ShipmentsView({ analytics }: ShipmentsViewProps) {
  const { records, quality, currency } = analytics;
  const activeRecords = useMemo(() => records.filter((r) => !r.isDuplicate), [records]);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [cityFilter, setCityFilter] = useState('All');
  const [warehouseFilter, setWarehouseFilter] = useState('All');
  const [partnerFilter, setPartnerFilter] = useState('All');
  const [sortKey, setSortKey] = useState<SortKey>('orderId');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');
  const [page, setPage] = useState(1);
  const [selectedRecord, setSelectedRecord] = useState<ShipmentRecord | null>(null);

  const uniqueStatuses = useMemo(
    () => Array.from(new Set(activeRecords.map((r) => r.deliveryStatus))).sort(),
    [activeRecords]
  );
  const uniqueCities = useMemo(
    () => Array.from(new Set(activeRecords.map((r) => r.customerCity).filter(Boolean) as string[])).sort(),
    [activeRecords]
  );
  const uniqueWarehouses = useMemo(
    () => Array.from(new Set(activeRecords.map((r) => r.warehouse).filter(Boolean) as string[])).sort(),
    [activeRecords]
  );
  const uniquePartners = useMemo(
    () => Array.from(new Set(activeRecords.map((r) => r.deliveryPartner).filter(Boolean) as string[])).sort(),
    [activeRecords]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return activeRecords
      .filter((r) => {
        if (statusFilter !== 'All' && r.deliveryStatus !== statusFilter) return false;
        if (cityFilter !== 'All' && r.customerCity !== cityFilter) return false;
        if (warehouseFilter !== 'All' && r.warehouse !== warehouseFilter) return false;
        if (partnerFilter !== 'All' && r.deliveryPartner !== partnerFilter) return false;
        if (!q) return true;
        return [r.orderId, r.customerCity, r.warehouse, r.deliveryPartner, r.deliveryStatus, r.paymentMode]
          .filter(Boolean)
          .some((field) => String(field).toLowerCase().includes(q));
      })
      .sort((a, b) => {
        const dir = sortDir === 'asc' ? 1 : -1;
        switch (sortKey) {
          case 'shippingCost':
            return ((a.shippingCost ?? -Infinity) - (b.shippingCost ?? -Infinity)) * dir;
          case 'deliveryDays':
            return ((a.deliveryDays ?? -Infinity) - (b.deliveryDays ?? -Infinity)) * dir;
          case 'deliveryDate': {
            const ta = (a.actualDeliveryDate ?? a.deliveryDate)?.getTime() ?? 0;
            const tb = (b.actualDeliveryDate ?? b.deliveryDate)?.getTime() ?? 0;
            return (ta - tb) * dir;
          }
          default:
            return String(a[sortKey] ?? '').localeCompare(String(b[sortKey] ?? '')) * dir;
        }
      });
  }, [activeRecords, search, statusFilter, cityFilter, warehouseFilter, partnerFilter, sortKey, sortDir]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageRows = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir('asc');
    }
    setPage(1);
  };

  const resetFilters = () => {
    setSearch('');
    setStatusFilter('All');
    setCityFilter('All');
    setWarehouseFilter('All');
    setPartnerFilter('All');
    setPage(1);
  };

  const statusTextClass = (status: string) => {
    switch (status) {
      case 'Delivered':
        return 'text-emerald-700 font-medium';
      case 'Delayed':
        return 'text-red-700 font-medium';
      case 'Pending':
        return 'text-amber-700 font-medium';
      default:
        return 'text-slate-600 font-medium';
    }
  };

  const hasActiveFilters =
    search !== '' ||
    statusFilter !== 'All' ||
    cityFilter !== 'All' ||
    warehouseFilter !== 'All' ||
    partnerFilter !== 'All';

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
            Shipment management
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1 tabular-nums">
            Showing {filtered.length.toLocaleString()} of {activeRecords.length.toLocaleString()} unique shipments
            {quality.duplicateRowCount > 0 ? ` (${quality.duplicateRowCount} duplicate rows excluded)` : ''}
          </p>
        </div>

        <button
          type="button"
          onClick={() => exportAnalyticsCsv(filtered, `shipments_export_${Date.now()}.csv`)}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap self-start sm:self-auto"
        >
          <Download className="w-3.5 h-3.5" aria-hidden="true" />
          Export filtered CSV
        </button>
      </div>

      {/* Filter Toolbar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <div className="relative lg:col-span-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search order ID, city, partner…"
              aria-label="Search shipments"
              className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-600 focus:bg-white"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            aria-label="Filter by delivery status"
            className="px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-600"
          >
            <option value="All">All statuses</option>
            {uniqueStatuses.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>

          <select
            value={cityFilter}
            onChange={(e) => {
              setCityFilter(e.target.value);
              setPage(1);
            }}
            disabled={uniqueCities.length === 0}
            aria-label="Filter by customer city"
            className="px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-600 disabled:opacity-50"
          >
            <option value="All">All cities</option>
            {uniqueCities.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>

          <select
            value={warehouseFilter}
            onChange={(e) => {
              setWarehouseFilter(e.target.value);
              setPage(1);
            }}
            disabled={uniqueWarehouses.length === 0}
            aria-label="Filter by warehouse"
            className="px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-600 disabled:opacity-50"
          >
            <option value="All">All warehouses</option>
            {uniqueWarehouses.map((w) => (
              <option key={w} value={w}>{w}</option>
            ))}
          </select>

          <select
            value={partnerFilter}
            onChange={(e) => {
              setPartnerFilter(e.target.value);
              setPage(1);
            }}
            disabled={uniquePartners.length === 0}
            aria-label="Filter by delivery partner"
            className="px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-600 disabled:opacity-50"
          >
            <option value="All">All partners</option>
            {uniquePartners.map((p) => (
              <option key={p} value={p}>{p}</option>
            ))}
          </select>
        </div>

        {hasActiveFilters && (
          <div className="flex justify-end">
            <button
              type="button"
              onClick={resetFilters}
              className="text-xs font-medium text-brand-700 hover:underline"
            >
              Reset all filters
            </button>
          </div>
        )}
      </div>

      {/* Data Table */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/80 text-slate-600 font-medium">
                {(
                  [
                    { key: 'orderId', label: 'Order ID', align: 'left' },
                    { key: 'customerCity', label: 'Customer city', align: 'left' },
                    { key: 'warehouse', label: 'Warehouse', align: 'left' },
                    { key: 'deliveryPartner', label: 'Delivery partner', align: 'left' },
                    { key: 'deliveryStatus', label: 'Delivery status', align: 'left' },
                    { key: 'shippingCost', label: 'Shipping cost', align: 'right' },
                    { key: 'deliveryDate', label: 'Delivery date', align: 'right' },
                    { key: 'deliveryDays', label: 'Transit days', align: 'right' },
                  ] as Array<{ key: SortKey; label: string; align: 'left' | 'right' }>
                ).map((col) => (
                  <th
                    key={col.key}
                    className={`py-3 px-4 whitespace-nowrap ${col.align === 'right' ? 'text-right' : 'text-left'}`}
                  >
                    <button
                      type="button"
                      onClick={() => toggleSort(col.key)}
                      className={`inline-flex items-center gap-1 hover:text-slate-900 transition-colors ${
                        sortKey === col.key ? 'text-brand-700 font-semibold' : ''
                      }`}
                    >
                      <span>{col.label}</span>
                      <ArrowUpDown className="w-3 h-3 opacity-70" aria-hidden="true" />
                    </button>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {pageRows.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-slate-500">
                    No shipments match your current search or filter selection.
                  </td>
                </tr>
              ) : (
                pageRows.map((row) => {
                  const effectiveDate = row.actualDeliveryDate ?? row.deliveryDate;
                  const effectiveRaw = row.actualDeliveryDateRaw || row.deliveryDateRaw;
                  return (
                    <tr
                      key={row.rowIndex}
                      onClick={() => setSelectedRecord(row)}
                      className="hover:bg-blue-50/40 cursor-pointer transition-colors"
                    >
                      <td className="py-2.5 px-4 font-mono text-slate-900 whitespace-nowrap">
                        {row.orderId ?? `Row ${row.rowIndex}`}
                      </td>
                      <td className="py-2.5 px-4 text-slate-700 whitespace-nowrap">
                        {row.customerCity ?? '—'}
                      </td>
                      <td className="py-2.5 px-4 text-slate-700 whitespace-nowrap">
                        {row.warehouse ?? '—'}
                      </td>
                      <td className="py-2.5 px-4 text-slate-700 whitespace-nowrap">
                        {row.deliveryPartner ?? '—'}
                      </td>
                      <td className={`py-2.5 px-4 whitespace-nowrap ${statusTextClass(row.deliveryStatus)}`}>
                        {row.deliveryStatus}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono text-slate-900 tabular-nums whitespace-nowrap">
                        {row.shippingCost !== null ? formatCurrency(row.shippingCost, currency) : '—'}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono text-slate-600 tabular-nums whitespace-nowrap">
                        {formatDate(effectiveDate, effectiveRaw)}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono text-slate-700 tabular-nums whitespace-nowrap">
                        {row.deliveryDays !== null ? `${row.deliveryDays}d` : '—'}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="px-4 py-3 border-t border-slate-200 flex items-center justify-between text-xs text-slate-600">
          <span className="tabular-nums">
            Page {safePage} of {totalPages}
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={safePage <= 1}
              aria-label="Previous page"
              className="p-1.5 border border-slate-200 rounded-md hover:bg-slate-50 disabled:opacity-40"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={safePage >= totalPages}
              aria-label="Next page"
              className="p-1.5 border border-slate-200 rounded-md hover:bg-slate-50 disabled:opacity-40"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </section>

      {/* Shipment Detail Drawer */}
      {selectedRecord && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div
            className="fixed inset-0 bg-slate-950/35"
            onClick={() => setSelectedRecord(null)}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-full max-w-md bg-white h-full border-l border-slate-200 shadow-xl flex flex-col">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
              <div>
                <p className="text-xs text-slate-500">Shipment details</p>
                <h2 className="font-mono text-base font-semibold text-slate-900">
                  {selectedRecord.orderId ?? `Row ${selectedRecord.rowIndex}`}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setSelectedRecord(null)}
                aria-label="Close shipment details"
                className="p-1.5 text-slate-400 hover:text-slate-700 rounded-md"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-6 space-y-6 text-sm">
              <dl className="divide-y divide-slate-100">
                {[
                  ['Status', selectedRecord.deliveryStatus],
                  ['Customer city', selectedRecord.customerCity ?? '—'],
                  ['Warehouse', selectedRecord.warehouse ?? '—'],
                  ['Delivery partner', selectedRecord.deliveryPartner ?? '—'],
                  ['Order date', formatDate(selectedRecord.orderDate, selectedRecord.orderDateRaw)],
                  ['Expected date', formatDate(selectedRecord.expectedDeliveryDate, selectedRecord.expectedDeliveryDateRaw)],
                  ['Actual delivery date', formatDate(selectedRecord.actualDeliveryDate ?? selectedRecord.deliveryDate, selectedRecord.actualDeliveryDateRaw || selectedRecord.deliveryDateRaw)],
                  ['Transit duration', selectedRecord.deliveryDays !== null ? `${selectedRecord.deliveryDays} days` : '—'],
                  ['On-time check', selectedRecord.isOnTime === true ? 'On time' : selectedRecord.isOnTime === false ? 'Late' : 'Unavailable'],
                  ['Shipping cost', selectedRecord.shippingCost !== null ? `${formatCurrency(selectedRecord.shippingCost, currency)}${currency.code ? '' : ' (currency unspecified)'}` : selectedRecord.shippingCostRaw || '—'],
                  ['Distance', selectedRecord.distanceKm !== null ? `${selectedRecord.distanceKm} km` : selectedRecord.distanceKmRaw || '—'],
                  ['Payment mode', selectedRecord.paymentMode ?? '—'],
                ].map(([label, val]) => (
                  <div key={label} className="py-2.5 flex items-center justify-between gap-4">
                    <dt className="text-xs text-slate-500">{label}</dt>
                    <dd className="text-xs font-mono text-slate-900 text-right">{val}</dd>
                  </div>
                ))}
              </dl>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
