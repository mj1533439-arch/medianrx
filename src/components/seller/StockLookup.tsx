import React, { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { MEDICINE_CATEGORIES, type Medicine } from '../../types/pharmacy';
import { formatCurrency, getExpiryStatus, getStockStatus } from '../../utils/formatters';

interface StockLookupProps {
  medicines: Medicine[];
  loading: boolean;
}

export function StockLookup({ medicines, loading }: StockLookupProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [category, setCategory] = useState('All');

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return medicines.filter((m) => {
      if (category !== 'All' && m.category !== category) return false;
      if (!q) return true;
      return (
        m.name.toLowerCase().includes(q) ||
        m.genericName.toLowerCase().includes(q) ||
        m.sku.toLowerCase().includes(q) ||
        m.batchNumber.toLowerCase().includes(q)
      );
    });
  }, [medicines, searchQuery, category]);

  return (
    <div className="space-y-5">
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Lookup drug name, generic equivalent, or batch..."
            className="w-full pl-10 pr-4 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:ring-2 focus:ring-teal-500 min-h-[42px]"
          />
        </div>
        <select
          aria-label="Filter by category"
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          className="px-3 py-2 text-xs font-medium bg-white border border-slate-200 rounded-lg text-slate-700 min-h-[42px]"
        >
          <option value="All">All Categories</option>
          {MEDICINE_CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {loading ? (
          <div className="p-6 space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-11 bg-slate-100 rounded-lg animate-pulse" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            No matching medicines in pharmacy stock.
          </div>
        ) : (
          <div className="divide-y divide-slate-200">
            {filtered.map((med) => {
              const stockSt = getStockStatus(med);
              const expSt = getExpiryStatus(med.expiryDate);
              return (
                <div
                  key={med.id}
                  className="p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-medium text-sm text-slate-900">{med.name}</span>
                      {med.requiresPrescription && (
                        <span className="text-xs font-mono font-semibold text-teal-700">· Rx</span>
                      )}
                    </div>
                    <p className="text-xs text-slate-500">
                      {med.genericName} · {med.dosageForm} · {med.category}
                    </p>
                    <p className="text-xs font-mono text-slate-400">
                      {med.sku} · Batch {med.batchNumber} · Exp {med.expiryDate}
                    </p>
                  </div>

                  <div className="flex items-center justify-between sm:justify-end gap-5 shrink-0">
                    <div className="text-left sm:text-right">
                      <span
                        className={`text-xs font-medium tabular-nums ${
                          expSt === 'expired' || stockSt === 'out_of_stock'
                            ? 'text-red-600'
                            : stockSt === 'low_stock'
                            ? 'text-amber-600'
                            : 'text-emerald-700'
                        }`}
                      >
                        {expSt === 'expired'
                          ? 'Expired'
                          : stockSt === 'out_of_stock'
                          ? 'Out of stock'
                          : `${med.stockQty} in stock`}
                      </span>
                    </div>
                    <span className="font-mono text-sm font-semibold text-slate-900 tabular-nums">
                      {formatCurrency(med.unitPrice)}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
