import React, { useEffect, useState } from 'react';
import { Printer, RotateCcw, X } from 'lucide-react';
import { fetchSaleItems } from '../lib/pharmacyService';
import type { Sale, SaleItem } from '../types/pharmacy';
import { formatCurrency, formatTimestamp } from '../utils/formatters';

interface InvoiceModalProps {
  sale: Sale;
  canRefund: boolean;
  onRefund?: (sale: Sale) => Promise<void>;
  onClose: () => void;
}

export function InvoiceModal({ sale, canRefund, onRefund, onClose }: InvoiceModalProps) {
  const [items, setItems] = useState<SaleItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refunding, setRefunding] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    fetchSaleItems(sale.id)
      .then((res) => {
        if (active) setItems(res);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [sale.id]);

  const handleRefund = async () => {
    if (!onRefund) return;
    setRefunding(true);
    try {
      await onRefund(sale);
      onClose();
    } finally {
      setRefunding(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-lg overflow-hidden my-auto">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 no-print">
          <div>
            <h3 className="font-display text-base font-semibold text-slate-900">
              Dispensing Receipt
            </h3>
            <p className="text-xs font-mono text-slate-500">{sale.invoiceNumber}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close receipt"
            className="p-2 text-slate-500 hover:text-slate-900 rounded-lg hover:bg-slate-100 min-w-[40px] min-h-[40px] flex items-center justify-center"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 sm:p-6 space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-slate-200">
            <div className="space-y-1">
              <p className="font-display text-base font-bold text-slate-900">MeridianRx Pharmacy</p>
              <p className="text-xs text-slate-500">{formatTimestamp(sale.createdAt)}</p>
              <p className="text-xs text-slate-500">
                Dispenser: <span className="text-slate-800 font-medium">{sale.sellerName}</span>
              </p>
            </div>
            <div className="text-left sm:text-right space-y-1">
              <p className="text-xs font-mono font-medium text-slate-900">{sale.invoiceNumber}</p>
              <p className="text-xs font-medium">
                {sale.status === 'completed' ? (
                  <span className="text-emerald-700">Completed · {sale.paymentMethod}</span>
                ) : (
                  <span className="text-red-600">Refunded · {sale.paymentMethod}</span>
                )}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div>
              <span className="text-slate-500">Patient / Customer</span>
              <p className="font-medium text-slate-900 mt-0.5">{sale.customerName}</p>
              {sale.customerPhone && <p className="text-slate-600">{sale.customerPhone}</p>}
            </div>
            <div>
              <span className="text-slate-500">Prescription Reference</span>
              <p className="font-mono text-slate-900 mt-0.5">
                {sale.prescriptionRef || 'OTC / Walk-in'}
              </p>
            </div>
          </div>

          <div className="border-t border-b border-slate-200 py-3">
            {loading ? (
              <p className="text-xs text-slate-500 py-4 text-center">Loading dispensed items...</p>
            ) : items.length === 0 ? (
              <p className="text-xs text-slate-600 py-2">{sale.itemsSummary}</p>
            ) : (
              <div className="divide-y divide-slate-100">
                {items.map((item, idx) => (
                  <div key={item.id || idx} className="py-2 flex items-center justify-between gap-3 text-xs">
                    <div className="min-w-0">
                      <p className="font-medium text-slate-900 truncate">{item.medicineName}</p>
                      <p className="text-slate-500 font-mono">
                        {item.sku} · {item.quantity} × {formatCurrency(item.unitPrice)}
                      </p>
                    </div>
                    <p className="font-mono font-medium text-slate-900 tabular-nums shrink-0">
                      {formatCurrency(item.lineTotal)}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="space-y-1.5 text-xs">
            <div className="flex justify-between text-slate-600">
              <span>Subtotal</span>
              <span className="font-mono tabular-nums">{formatCurrency(sale.subtotal)}</span>
            </div>
            {sale.discount > 0 && (
              <div className="flex justify-between text-slate-600">
                <span>Discount</span>
                <span className="font-mono tabular-nums text-emerald-700">
                  -{formatCurrency(sale.discount)}
                </span>
              </div>
            )}
            <div className="flex justify-between text-slate-600">
              <span>Tax</span>
              <span className="font-mono tabular-nums">{formatCurrency(sale.tax)}</span>
            </div>
            <div className="flex justify-between pt-2 border-t border-slate-200 text-sm font-semibold text-slate-900">
              <span>Total Paid</span>
              <span className="font-mono tabular-nums">{formatCurrency(sale.totalAmount)}</span>
            </div>
          </div>
        </div>

        <div className="px-5 py-4 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3 no-print">
          {canRefund && sale.status === 'completed' && onRefund ? (
            <button
              type="button"
              disabled={refunding}
              onClick={handleRefund}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-red-700 bg-white border border-red-200 rounded-lg hover:bg-red-50 disabled:opacity-50 min-h-[40px]"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              {refunding ? 'Refunding...' : 'Refund & Restore Stock'}
            </button>
          ) : (
            <div />
          )}

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 min-h-[40px]"
            >
              <Printer className="w-3.5 h-3.5" />
              Print Receipt
            </button>
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 min-h-[40px]"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
