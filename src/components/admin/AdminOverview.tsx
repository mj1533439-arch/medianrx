import React, { useMemo, useState } from 'react';
import { AlertTriangle, ArrowRight, CheckCircle2, PackagePlus, TrendingUp } from 'lucide-react';
import { seedSampleCatalog } from '../../lib/pharmacyService';
import type { Medicine, Sale } from '../../types/pharmacy';
import { formatCurrency, formatTimestamp, getExpiryStatus, getStockStatus } from '../../utils/formatters';

interface AdminOverviewProps {
  adminUid: string;
  medicines: Medicine[];
  sales: Sale[];
  loadingMedicines: boolean;
  onNavigate: (tab: string) => void;
  onSelectSale: (sale: Sale) => void;
}

export function AdminOverview({
  adminUid,
  medicines,
  sales,
  loadingMedicines,
  onNavigate,
  onSelectSale,
}: AdminOverviewProps) {
  const [seeding, setSeeding] = useState(false);
  const [seedError, setSeedError] = useState<string | null>(null);

  const metrics = useMemo(() => {
    const completedSales = sales.filter((s) => s.status === 'completed');
    const todayStr = new Date().toISOString().slice(0, 10);

    let todayRevenue = 0;
    let totalRevenue = 0;
    for (const s of completedSales) {
      totalRevenue += s.totalAmount;
      const d = s.createdAt?.toDate ? s.createdAt.toDate().toISOString().slice(0, 10) : todayStr;
      if (d === todayStr) todayRevenue += s.totalAmount;
    }

    let inventoryValue = 0;
    let lowOrOutCount = 0;
    let expiryAlertCount = 0;
    for (const m of medicines) {
      inventoryValue += m.unitPrice * m.stockQty;
      if (getStockStatus(m) !== 'in_stock') lowOrOutCount += 1;
      if (getExpiryStatus(m.expiryDate) !== 'valid') expiryAlertCount += 1;
    }

    return {
      todayRevenue,
      totalRevenue,
      inventoryValue,
      lowOrOutCount,
      expiryAlertCount,
      completedCount: completedSales.length,
    };
  }, [medicines, sales]);

  const dailySeries = useMemo(() => {
    const days: { key: string; label: string; total: number; count: number }[] = [];
    for (let i = 6; i >= 0; i -= 1) {
      const dt = new Date();
      dt.setDate(dt.getDate() - i);
      const key = dt.toISOString().slice(0, 10);
      const label = dt.toLocaleDateString('en-US', { weekday: 'short' });
      days.push({ key, label, total: 0, count: 0 });
    }
    const map = new Map(days.map((d) => [d.key, d]));
    for (const s of sales) {
      if (s.status !== 'completed') continue;
      const key = s.createdAt?.toDate
        ? s.createdAt.toDate().toISOString().slice(0, 10)
        : new Date().toISOString().slice(0, 10);
      const bucket = map.get(key);
      if (bucket) {
        bucket.total += s.totalAmount;
        bucket.count += 1;
      }
    }
    const maxVal = Math.max(100, ...days.map((d) => d.total));
    return { days, maxVal };
  }, [sales]);

  const alertMedicines = useMemo(() => {
    return medicines
      .filter((m) => getStockStatus(m) !== 'in_stock' || getExpiryStatus(m.expiryDate) !== 'valid')
      .slice(0, 6);
  }, [medicines]);

  const handleSeed = async () => {
    setSeeding(true);
    setSeedError(null);
    try {
      await seedSampleCatalog(adminUid);
    } catch (err) {
      setSeedError(err instanceof Error ? err.message : 'Unable to load sample catalog.');
    } finally {
      setSeeding(false);
    }
  };

  return (
    <div className="space-y-6">
      {!loadingMedicines && medicines.length === 0 && (
        <div className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="font-display text-base font-semibold text-slate-900">
              Initialize your pharmacy catalog
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 max-w-2xl">
              Your medicine inventory is empty. Load 8 sample medications and 3 suppliers to test stock alerts, POS dispensing, and reporting, or add items manually in Inventory.
            </p>
            {seedError && <p className="text-xs text-red-600 pt-1">{seedError}</p>}
          </div>
          <button
            type="button"
            disabled={seeding}
            onClick={handleSeed}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-medium text-white bg-teal-600 rounded-lg hover:bg-teal-700 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 min-h-[44px]"
          >
            <PackagePlus className="w-4 h-4" />
            {seeding ? 'Loading Catalog...' : 'Load Sample Catalog'}
          </button>
        </div>
      )}

      {/* 4-Column KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-2">
          <p className="text-xs font-medium text-slate-500">Today&apos;s Revenue</p>
          <p className="font-display text-2xl font-bold text-slate-900 tabular-nums">
            {formatCurrency(metrics.todayRevenue)}
          </p>
          <p className="text-xs text-slate-500 tabular-nums">
            Total recorded: {formatCurrency(metrics.totalRevenue)}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-2">
          <p className="text-xs font-medium text-slate-500">Retail Inventory Value</p>
          <p className="font-display text-2xl font-bold text-slate-900 tabular-nums">
            {formatCurrency(metrics.inventoryValue)}
          </p>
          <p className="text-xs text-slate-500 tabular-nums">
            {medicines.length} active SKUs tracked
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-2">
          <p className="text-xs font-medium text-slate-500">Stock &amp; Expiry Alerts</p>
          <p
            className={`font-display text-2xl font-bold tabular-nums ${
              metrics.lowOrOutCount + metrics.expiryAlertCount > 0 ? 'text-amber-600' : 'text-emerald-600'
            }`}
          >
            {metrics.lowOrOutCount + metrics.expiryAlertCount}
          </p>
          <p className="text-xs text-slate-500 tabular-nums">
            {metrics.lowOrOutCount} low stock · {metrics.expiryAlertCount} expiry watch
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-2">
          <p className="text-xs font-medium text-slate-500">Completed Dispenses</p>
          <p className="font-display text-2xl font-bold text-slate-900 tabular-nums">
            {metrics.completedCount}
          </p>
          <p className="text-xs text-slate-500">Recent 100 invoices synced</p>
        </div>
      </div>

      {/* Revenue Chart & Watchlist Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-5">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h3 className="font-display text-base font-semibold text-slate-900">
                7-Day Dispensing Revenue
              </h3>
              <p className="text-xs text-slate-500">Completed POS invoice totals by day</p>
            </div>
            <TrendingUp className="w-4 h-4 text-teal-600 shrink-0" />
          </div>

          <div className="h-48 flex items-end justify-between gap-2 sm:gap-3 pt-4 border-b border-slate-200 pb-2">
            {dailySeries.days.map((day) => {
              const pct = Math.max(4, Math.round((day.total / dailySeries.maxVal) * 100));
              return (
                <div key={day.key} className="flex-1 flex flex-col items-center justify-end h-full gap-2">
                  <span className="text-[11px] font-mono text-slate-500 tabular-nums hidden sm:inline">
                    {day.total > 0 ? `$${Math.round(day.total)}` : '$0'}
                  </span>
                  <div className="w-full max-w-[40px] flex-1 flex items-end">
                    <div
                      title={`${day.label}: ${formatCurrency(day.total)} (${day.count} sales)`}
                      style={{ height: `${day.total > 0 ? pct : 3}%` }}
                      className={`w-full rounded-t-md transition-all ${
                        day.total > 0 ? 'bg-teal-600' : 'bg-slate-200'
                      }`}
                    />
                  </div>
                </div>
              );
            })}
          </div>
          <div className="flex items-center justify-between gap-2 sm:gap-3">
            {dailySeries.days.map((day) => (
              <div key={day.key} className="flex-1 text-center text-xs text-slate-600">
                {day.label}
              </div>
            ))}
          </div>
        </div>

        {/* Low Stock & Expiry Alerts */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-base font-semibold text-slate-900">
                Attention Required
              </h3>
              <p className="text-xs text-slate-500">Low stock or upcoming batch expiry</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('inventory')}
              className="inline-flex items-center gap-1 text-xs font-medium text-teal-700 hover:text-teal-800 whitespace-nowrap"
            >
              Manage All
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {alertMedicines.length === 0 ? (
            <div className="py-10 text-center space-y-2">
              <CheckCircle2 className="w-6 h-6 text-emerald-600 mx-auto" />
              <p className="text-sm font-medium text-slate-900">All stock levels nominal</p>
              <p className="text-xs text-slate-500">No low-stock or expiring batches detected.</p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {alertMedicines.map((med) => {
                const stockSt = getStockStatus(med);
                const expSt = getExpiryStatus(med.expiryDate);
                return (
                  <div key={med.id} className="py-3 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-900 truncate">{med.name}</p>
                      <p className="text-xs text-slate-500 font-mono truncate">
                        {med.sku} · Exp {med.expiryDate}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      {expSt === 'expired' ? (
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-red-600">
                          <AlertTriangle className="w-3.5 h-3.5" />
                          Expired
                        </span>
                      ) : stockSt === 'out_of_stock' ? (
                        <span className="text-xs font-medium text-red-600 tabular-nums">Out of stock</span>
                      ) : stockSt === 'low_stock' ? (
                        <span className="text-xs font-medium text-amber-600 tabular-nums">
                          {med.stockQty} left
                        </span>
                      ) : (
                        <span className="text-xs font-medium text-amber-600">Expiring soon</span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Recent Sales Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <div>
            <h3 className="font-display text-base font-semibold text-slate-900">Recent Invoices</h3>
            <p className="text-xs text-slate-500">Latest counter transactions across all sellers</p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('sales')}
            className="inline-flex items-center gap-1 text-xs font-medium text-teal-700 hover:text-teal-800 whitespace-nowrap"
          >
            View Ledger
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {sales.length === 0 ? (
          <div className="p-8 text-center space-y-2">
            <p className="text-sm font-medium text-slate-900">No transactions recorded yet</p>
            <p className="text-xs text-slate-500">
              Open the Seller POS workspace to ring up the first prescription or OTC sale.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {sales.slice(0, 5).map((sale) => (
              <button
                key={sale.id}
                type="button"
                onClick={() => onSelectSale(sale)}
                className="w-full px-5 py-3.5 text-left hover:bg-slate-50 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-2"
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-mono font-medium text-slate-900">{sale.invoiceNumber}</span>
                    <span className="text-slate-300">·</span>
                    <span className="text-slate-700 font-medium">{sale.customerName}</span>
                    <span className="text-slate-300">·</span>
                    <span className="text-slate-500">by {sale.sellerName}</span>
                  </div>
                  <p className="text-xs text-slate-500 truncate">{sale.itemsSummary}</p>
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-4 shrink-0">
                  <span className="text-xs text-slate-500">{formatTimestamp(sale.createdAt)}</span>
                  <span
                    className={`text-xs font-medium ${
                      sale.status === 'completed' ? 'text-emerald-700' : 'text-red-600'
                    }`}
                  >
                    {sale.status === 'completed' ? 'Completed' : 'Refunded'}
                  </span>
                  <span className="font-mono text-sm font-semibold text-slate-900 tabular-nums">
                    {formatCurrency(sale.totalAmount)}
                  </span>
                </div>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
