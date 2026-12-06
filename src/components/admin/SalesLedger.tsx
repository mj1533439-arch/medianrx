import React, { useMemo, useState } from 'react';
import { Receipt, Search } from 'lucide-react';
import { PAYMENT_METHODS, type Sale } from '../../types/pharmacy';
import { formatCurrency, formatTimestamp } from '../../utils/formatters';

interface SalesLedgerProps {
  sales: Sale[];
  loading: boolean;
  onSelectSale: (sale: Sale) => void;
}

export function SalesLedger({ sales, loading, onSelectSale }: SalesLedgerProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'completed' | 'refunded'>('all');
  const [paymentFilter, setPaymentFilter] = useState<string>('All');

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return sales.filter((s) => {
      if (statusFilter !== 'all' && s.status !== statusFilter) return false;
      if (paymentFilter !== 'All' && s.paymentMethod !== paymentFilter) return false;
      if (!q) return true;
      return (
        s.invoiceNumber.toLowerCase().includes(q) ||
        s.customerName.toLowerCase().includes(q) ||
        s.sellerName.toLowerCase().includes(q) ||
        s.itemsSummary.toLowerCase().includes(q)
      );
    });
  }, [sales, searchQuery, statusFilter, paymentFilter]);

  const summary = useMemo(() => {
    return filtered.reduce(
      (acc, s) => {
        if (s.status === 'completed') acc.collected += s.totalAmount;
        else acc.refunded += s.totalAmount;
        return acc;
      },
      { collected: 0, refunded: 0 }
    );
  }, [filtered]);

  return (
    <div className="space-y-5">
      <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search invoice #, patient, seller, or drug..."
              className="w-full pl-10 pr-4 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:ring-2 focus:ring-teal-500 min-h-[42px]"
            />
          </div>

          <div className="flex items-center gap-4 text-xs">
            <div>
              <span className="text-slate-500">Net Collected: </span>
              <span className="font-mono font-semibold text-slate-900 tabular-nums">
                {formatCurrency(summary.collected)}
              </span>
            </div>
            {summary.refunded > 0 && (
              <div>
                <span className="text-slate-500">Refunded: </span>
                <span className="font-mono font-semibold text-red-600 tabular-nums">
                  {formatCurrency(summary.refunded)}
                </span>
              </div>
            )}
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto">
            {(['all', 'completed', 'refunded'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md capitalize whitespace-nowrap transition-colors ${
                  statusFilter === st
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {st}
              </button>
            ))}
          </div>

          <select
            aria-label="Filter by payment method"
            value={paymentFilter}
            onChange={(e) => setPaymentFilter(e.target.value)}
            className="px-3 py-2 text-xs font-medium bg-white border border-slate-200 rounded-lg text-slate-700 min-h-[40px]"
          >
            <option value="All">All Payment Methods</option>
            {PAYMENT_METHODS.map((pm) => (
              <option key={pm} value={pm}>
                {pm}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {loading ? (
          <div className="p-6 space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-11 bg-slate-100 rounded-lg animate-pulse" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <Receipt className="w-6 h-6 text-slate-400 mx-auto" />
            <p className="text-sm font-medium text-slate-900">No invoices found</p>
            <p className="text-xs text-slate-500">Completed counter sales will appear here automatically.</p>
          </div>
        ) : (
          <>
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                    <th className="py-3 px-4">Invoice</th>
                    <th className="py-3 px-4">Patient &amp; Items</th>
                    <th className="py-3 px-4">Seller</th>
                    <th className="py-3 px-4">Method</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {filtered.map((sale) => (
                    <tr
                      key={sale.id}
                      onClick={() => onSelectSale(sale)}
                      className="hover:bg-slate-50 cursor-pointer transition-colors"
                    >
                      <td className="py-3 px-4">
                        <div className="font-mono text-xs font-medium text-slate-900">
                          {sale.invoiceNumber}
                        </div>
                        <div className="text-xs text-slate-400">{formatTimestamp(sale.createdAt)}</div>
                      </td>
                      <td className="py-3 px-4 max-w-xs">
                        <div className="font-medium text-slate-900 truncate">{sale.customerName}</div>
                        <div className="text-xs text-slate-500 truncate">{sale.itemsSummary}</div>
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-600">{sale.sellerName}</td>
                      <td className="py-3 px-4 text-xs text-slate-600">{sale.paymentMethod}</td>
                      <td className="py-3 px-4 text-xs font-medium">
                        {sale.status === 'completed' ? (
                          <span className="text-emerald-700">Completed</span>
                        ) : (
                          <span className="text-red-600">Refunded</span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right font-mono font-semibold text-slate-900 tabular-nums">
                        {formatCurrency(sale.totalAmount)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="md:hidden divide-y divide-slate-200">
              {filtered.map((sale) => (
                <button
                  key={sale.id}
                  type="button"
                  onClick={() => onSelectSale(sale)}
                  className="w-full p-4 text-left hover:bg-slate-50 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-semibold text-slate-900">
                      {sale.invoiceNumber}
                    </span>
                    <span className="font-mono text-sm font-semibold text-slate-900 tabular-nums">
                      {formatCurrency(sale.totalAmount)}
                    </span>
                  </div>
                  <p className="text-xs font-medium text-slate-800">{sale.customerName}</p>
                  <p className="text-xs text-slate-500 truncate">{sale.itemsSummary}</p>
                  <div className="flex items-center justify-between text-xs text-slate-500 pt-1">
                    <span>
                      {sale.sellerName} · {sale.paymentMethod}
                    </span>
                    <span className={sale.status === 'completed' ? 'text-emerald-700 font-medium' : 'text-red-600 font-medium'}>
                      {sale.status === 'completed' ? 'Completed' : 'Refunded'}
                    </span>
                  </div>
                </button>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
