import React, { useMemo, useState } from 'react';
import { Receipt, Search } from 'lucide-react';
import type { Sale } from '../../types/pharmacy';
import { formatCurrency, formatTimestamp } from '../../utils/formatters';

interface SellerSalesHistoryProps {
  sales: Sale[];
  sellerId: string;
  loading: boolean;
  onSelectSale: (sale: Sale) => void;
}

export function SellerSalesHistory({
  sales,
  sellerId,
  loading,
  onSelectSale,
}: SellerSalesHistoryProps) {
  const [searchQuery, setSearchQuery] = useState('');

  const mySales = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return sales.filter((s) => {
      if (s.sellerId !== sellerId) return false;
      if (!q) return true;
      return (
        s.invoiceNumber.toLowerCase().includes(q) ||
        s.customerName.toLowerCase().includes(q) ||
        s.itemsSummary.toLowerCase().includes(q)
      );
    });
  }, [sales, sellerId, searchQuery]);

  const stats = useMemo(() => {
    const completed = mySales.filter((s) => s.status === 'completed');
    const revenue = completed.reduce((acc, s) => acc + s.totalAmount, 0);
    const avg = completed.length > 0 ? revenue / completed.length : 0;
    return { count: completed.length, revenue, avg };
  }, [mySales]);

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-1">
          <p className="text-xs text-slate-500">My Completed Sales</p>
          <p className="font-display text-2xl font-bold text-slate-900 tabular-nums">{stats.count}</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-1">
          <p className="text-xs text-slate-500">Total Collected</p>
          <p className="font-display text-2xl font-bold text-slate-900 tabular-nums">
            {formatCurrency(stats.revenue)}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-1">
          <p className="text-xs text-slate-500">Average Basket</p>
          <p className="font-display text-2xl font-bold text-slate-900 tabular-nums">
            {formatCurrency(stats.avg)}
          </p>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-4">
        <div className="relative max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search your invoice #, patient, or medicine..."
            className="w-full pl-10 pr-4 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:ring-2 focus:ring-teal-500 min-h-[42px]"
          />
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {loading ? (
          <div className="p-6 space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-12 bg-slate-100 rounded-lg animate-pulse" />
            ))}
          </div>
        ) : mySales.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <Receipt className="w-6 h-6 text-slate-400 mx-auto" />
            <p className="text-sm font-medium text-slate-900">No sales recorded under your account</p>
            <p className="text-xs text-slate-500">
              Complete a transaction on the POS Counter to view receipts here.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-200">
            {mySales.map((sale) => (
              <button
                key={sale.id}
                type="button"
                onClick={() => onSelectSale(sale)}
                className="w-full p-4 sm:px-5 text-left hover:bg-slate-50 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-2"
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-mono font-semibold text-slate-900">{sale.invoiceNumber}</span>
                    <span className="text-slate-300">·</span>
                    <span className="font-medium text-slate-800">{sale.customerName}</span>
                    <span className="text-slate-300">·</span>
                    <span className="text-slate-500">{sale.paymentMethod}</span>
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
