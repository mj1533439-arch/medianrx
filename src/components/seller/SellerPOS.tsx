import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Minus,
  Plus,
  Search,
  ShoppingBag,
  Trash2,
} from 'lucide-react';
import { createSaleBatch } from '../../lib/pharmacyService';
import {
  BLUEPRINT_LIMITS,
  MEDICINE_CATEGORIES,
  PAYMENT_METHODS,
  type CartItem,
  type Medicine,
  type PaymentMethod,
  type Sale,
} from '../../types/pharmacy';
import { formatCurrency, getExpiryStatus } from '../../utils/formatters';

interface SellerPOSProps {
  sellerId: string;
  sellerName: string;
  medicines: Medicine[];
  sales: Sale[];
  loading: boolean;
  onSaleCompleted: (saleId: string) => void;
}

export function SellerPOS({
  sellerId,
  sellerName,
  medicines,
  sales,
  loading,
  onSaleCompleted,
}: SellerPOSProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('All');
  const [mobilePane, setMobilePane] = useState<'catalog' | 'cart'>('catalog');

  const [cart, setCart] = useState<CartItem[]>([]);
  const [customerName, setCustomerName] = useState('Walk-in Patient');
  const [customerPhone, setCustomerPhone] = useState('');
  const [prescriptionRef, setPrescriptionRef] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('Card');
  const [discountInput, setDiscountInput] = useState('0');

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [lastInvoiceNumber, setLastInvoiceNumber] = useState<string | null>(null);

  const filteredMedicines = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return medicines.filter((m) => {
      if (categoryFilter !== 'All' && m.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        m.name.toLowerCase().includes(q) ||
        m.genericName.toLowerCase().includes(q) ||
        m.sku.toLowerCase().includes(q)
      );
    });
  }, [medicines, searchQuery, categoryFilter]);

  const cartQtyMap = useMemo(() => new Map(cart.map((c) => [c.medicine.id, c.quantity])), [cart]);

  const totals = useMemo(() => {
    const subtotal = cart.reduce((acc, item) => acc + item.medicine.unitPrice * item.quantity, 0);
    const rawDiscount = parseFloat(discountInput) || 0;
    const discount = Math.max(0, Math.min(subtotal, rawDiscount));
    const taxable = Math.max(0, subtotal - discount);
    const tax = Number((taxable * 0.05).toFixed(2));
    const total = Number((taxable + tax).toFixed(2));
    const totalUnits = cart.reduce((acc, item) => acc + item.quantity, 0);
    return { subtotal, discount, tax, total, totalUnits };
  }, [cart, discountInput]);

  const hasRxItem = cart.some((item) => item.medicine.requiresPrescription);

  const addToCart = (med: Medicine) => {
    setErrorMsg(null);
    setLastInvoiceNumber(null);
    if (med.stockQty <= 0) return;
    if (getExpiryStatus(med.expiryDate) === 'expired') {
      setErrorMsg(`${med.name} (Batch ${med.batchNumber}) is expired and cannot be dispensed.`);
      return;
    }

    setCart((prev) => {
      const existing = prev.find((c) => c.medicine.id === med.id);
      if (existing) {
        if (existing.quantity >= med.stockQty) return prev;
        return prev.map((c) =>
          c.medicine.id === med.id ? { ...c, quantity: c.quantity + 1 } : c
        );
      }
      return [...prev, { medicine: med, quantity: 1 }];
    });
  };

  const updateCartQty = (medId: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((c) => {
          if (c.medicine.id !== medId) return c;
          const next = c.quantity + delta;
          if (next <= 0) return null;
          return { ...c, quantity: Math.min(c.medicine.stockQty, next) };
        })
        .filter((item): item is CartItem => item !== null)
    );
  };

  const removeFromCart = (medId: string) => {
    setCart((prev) => prev.filter((c) => c.medicine.id !== medId));
  };

  const handleCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setLastInvoiceNumber(null);
    if (cart.length === 0) {
      setErrorMsg('Add at least one medicine to dispense.');
      return;
    }
    if (hasRxItem && !prescriptionRef.trim()) {
      setErrorMsg('Cart includes a Prescription (Rx) medicine. Please enter a Prescription Reference.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await createSaleBatch({
        sellerId,
        sellerName,
        customerName: customerName.trim() || 'Walk-in Patient',
        customerPhone,
        prescriptionRef,
        paymentMethod,
        discount: totals.discount,
        taxRate: 0.05,
        cart,
      });
      setCart([]);
      setCustomerName('Walk-in Patient');
      setCustomerPhone('');
      setPrescriptionRef('');
      setDiscountInput('0');
      setLastInvoiceNumber(res.invoiceNumber);
      setMobilePane('catalog');
      onSaleCompleted(res.saleId);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to complete sale.');
    } finally {
      setSubmitting(false);
    }
  };

  const latestSale = sales.find((s) => s.invoiceNumber === lastInvoiceNumber);

  return (
    <div className="space-y-4 pb-20 xl:pb-0">
      {/* Mobile / Tablet Pane Switcher */}
      <div className="xl:hidden flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
        <button
          type="button"
          onClick={() => setMobilePane('catalog')}
          className={`flex-1 py-2 px-3 text-xs font-medium rounded-md transition-colors min-h-[40px] ${
            mobilePane === 'catalog' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
          }`}
        >
          Medicine Catalog
        </button>
        <button
          type="button"
          onClick={() => setMobilePane('cart')}
          className={`flex-1 py-2 px-3 text-xs font-medium rounded-md transition-colors min-h-[40px] ${
            mobilePane === 'cart' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
          }`}
        >
          Dispensing Cart ({totals.totalUnits})
        </button>
      </div>

      {lastInvoiceNumber && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 flex flex-wrap items-center justify-between gap-3 text-xs text-emerald-900">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>
              Sale completed: <strong className="font-mono">{lastInvoiceNumber}</strong>. Inventory updated.
            </span>
          </div>
          {latestSale && (
            <button
              type="button"
              onClick={() => onSaleCompleted(latestSale.id)}
              className="font-medium underline hover:text-emerald-950"
            >
              View Receipt
            </button>
          )}
        </div>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Catalog Pane */}
        <div
          className={`xl:col-span-7 space-y-4 ${
            mobilePane === 'catalog' ? 'block' : 'hidden xl:block'
          }`}
        >
          <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search medicine, generic name, or SKU..."
                className="w-full pl-10 pr-4 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:ring-2 focus:ring-teal-500 min-h-[44px]"
              />
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
              {['All', ...MEDICINE_CATEGORIES].map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategoryFilter(cat)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap transition-colors shrink-0 ${
                    categoryFilter === cat
                      ? 'bg-slate-900 text-white'
                      : 'bg-slate-100 text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          {loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="h-32 bg-white border border-slate-200 rounded-xl animate-pulse" />
              ))}
            </div>
          ) : filteredMedicines.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-2">
              <p className="text-sm font-medium text-slate-900">No medicines available</p>
              <p className="text-xs text-slate-500">
                Try another search term or ask an Admin to add stock in Inventory.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {filteredMedicines.map((med) => {
                const inCartQty = cartQtyMap.get(med.id) || 0;
                const expired = getExpiryStatus(med.expiryDate) === 'expired';
                const outOfStock = med.stockQty <= 0;
                const maxedOut = inCartQty >= med.stockQty;
                const disabled = outOfStock || expired || maxedOut;

                return (
                  <div
                    key={med.id}
                    className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col justify-between gap-3"
                  >
                    <div className="space-y-1">
                      <div className="flex items-start justify-between gap-2">
                        <h4 className="font-medium text-sm text-slate-900 leading-snug">
                          {med.name}
                        </h4>
                        <span className="font-mono text-sm font-semibold text-slate-900 tabular-nums shrink-0">
                          {formatCurrency(med.unitPrice)}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 truncate">
                        {med.genericName} · {med.dosageForm}
                      </p>
                      <p className="text-xs font-mono text-slate-400">
                        {med.sku} {med.requiresPrescription ? '· Rx Required' : '· OTC'}
                      </p>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100">
                      <span
                        className={`text-xs font-medium tabular-nums ${
                          expired || outOfStock
                            ? 'text-red-600'
                            : med.stockQty <= med.reorderLevel
                            ? 'text-amber-600'
                            : 'text-slate-600'
                        }`}
                      >
                        {expired
                          ? 'Expired'
                          : outOfStock
                          ? 'Out of stock'
                          : `${med.stockQty - inCartQty} available`}
                      </span>

                      <button
                        type="button"
                        disabled={disabled}
                        onClick={() => addToCart(med)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-teal-600 rounded-lg hover:bg-teal-700 disabled:bg-slate-200 disabled:text-slate-500 transition-colors min-h-[38px]"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        {inCartQty > 0 ? `Add (${inCartQty})` : 'Add'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Cart & Checkout Pane */}
        <div
          className={`xl:col-span-5 bg-white border border-slate-200 rounded-xl overflow-hidden ${
            mobilePane === 'cart' ? 'block' : 'hidden xl:block'
          }`}
        >
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <ShoppingBag className="w-4 h-4 text-teal-600" />
              <h3 className="font-display text-base font-semibold text-slate-900">
                Dispensing Basket
              </h3>
            </div>
            {cart.length > 0 && (
              <button
                type="button"
                onClick={() => setCart([])}
                className="text-xs font-medium text-slate-500 hover:text-red-600"
              >
                Clear All
              </button>
            )}
          </div>

          <form onSubmit={handleCheckout} className="p-5 space-y-5">
            {errorMsg && (
              <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700 flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
            )}

            {cart.length === 0 ? (
              <div className="py-8 text-center space-y-1.5 border border-dashed border-slate-200 rounded-lg">
                <p className="text-sm font-medium text-slate-700">Basket is empty</p>
                <p className="text-xs text-slate-500">Select medicines from the catalog to bill.</p>
              </div>
            ) : (
              <div className="divide-y divide-slate-100 max-h-64 overflow-y-auto pr-1">
                {cart.map((item) => (
                  <div key={item.medicine.id} className="py-2.5 flex items-center justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-slate-900 truncate">
                        {item.medicine.name}
                      </p>
                      <p className="text-xs font-mono text-slate-500 tabular-nums">
                        {formatCurrency(item.medicine.unitPrice)} each
                      </p>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => updateCartQty(item.medicine.id, -1)}
                        aria-label="Decrease quantity"
                        className="w-8 h-8 rounded-md border border-slate-200 flex items-center justify-center text-slate-600 hover:bg-slate-100"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="w-8 text-center text-xs font-mono font-semibold tabular-nums">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        disabled={item.quantity >= item.medicine.stockQty}
                        onClick={() => updateCartQty(item.medicine.id, 1)}
                        aria-label="Increase quantity"
                        className="w-8 h-8 rounded-md border border-slate-200 flex items-center justify-center text-slate-600 hover:bg-slate-100 disabled:opacity-40"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => removeFromCart(item.medicine.id)}
                        aria-label="Remove item"
                        className="w-8 h-8 rounded-md text-slate-400 hover:text-red-600 flex items-center justify-center"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Patient & Prescription Fields */}
            <div className="space-y-3 pt-2 border-t border-slate-200">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="block text-xs font-medium text-slate-700">Patient Name</label>
                  <input
                    type="text"
                    required
                    maxLength={BLUEPRINT_LIMITS.CUSTOMER_NAME_MAX}
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg min-h-[42px]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-medium text-slate-700">
                    Phone (Optional)
                  </label>
                  <input
                    type="tel"
                    maxLength={BLUEPRINT_LIMITS.PHONE_MAX}
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    placeholder="+1 555-0100"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg min-h-[42px]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="block text-xs font-medium text-slate-700">
                    Prescription Ref {hasRxItem ? '(Required for Rx)' : '(Optional)'}
                  </label>
                  <input
                    type="text"
                    required={hasRxItem}
                    maxLength={BLUEPRINT_LIMITS.PRESCRIPTION_REF_MAX}
                    value={prescriptionRef}
                    onChange={(e) => setPrescriptionRef(e.target.value)}
                    placeholder="RX-2026-9910"
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg min-h-[42px]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-medium text-slate-700">Payment Method</label>
                  <select
                    value={paymentMethod}
                    onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg min-h-[42px]"
                  >
                    {PAYMENT_METHODS.map((pm) => (
                      <option key={pm} value={pm}>
                        {pm}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-medium text-slate-700">Discount ($)</label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={discountInput}
                  onChange={(e) => setDiscountInput(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg min-h-[42px]"
                />
              </div>
            </div>

            {/* Totals Breakdown */}
            <div className="space-y-1.5 pt-3 border-t border-slate-200 text-xs">
              <div className="flex justify-between text-slate-600">
                <span>Subtotal</span>
                <span className="font-mono tabular-nums">{formatCurrency(totals.subtotal)}</span>
              </div>
              {totals.discount > 0 && (
                <div className="flex justify-between text-emerald-700">
                  <span>Discount</span>
                  <span className="font-mono tabular-nums">-{formatCurrency(totals.discount)}</span>
                </div>
              )}
              <div className="flex justify-between text-slate-600">
                <span>Tax (5%)</span>
                <span className="font-mono tabular-nums">{formatCurrency(totals.tax)}</span>
              </div>
              <div className="flex justify-between pt-2 border-t border-slate-200 text-base font-bold text-slate-900">
                <span>Total Due</span>
                <span className="font-mono tabular-nums">{formatCurrency(totals.total)}</span>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting || cart.length === 0}
              className="w-full py-3 px-4 text-sm font-semibold text-white bg-teal-600 rounded-lg hover:bg-teal-700 disabled:bg-slate-200 disabled:text-slate-500 transition-colors min-h-[46px]"
            >
              {submitting ? 'Completing Dispense...' : `Complete Sale · ${formatCurrency(totals.total)}`}
            </button>
          </form>
        </div>
      </div>

      {/* Compact Sticky Mobile Checkout Bar when viewing Catalog with items in Cart */}
      {mobilePane === 'catalog' && cart.length > 0 && (
        <div className="xl:hidden fixed bottom-0 inset-x-0 z-30 bg-slate-900 text-white px-4 py-2.5 flex items-center justify-between gap-3 border-t border-slate-800">
          <div className="text-xs">
            <span className="text-slate-300">{totals.totalUnits} items · </span>
            <span className="font-mono font-semibold text-sm tabular-nums">
              {formatCurrency(totals.total)}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setMobilePane('cart')}
            className="px-4 py-2 text-xs font-semibold bg-teal-600 text-white rounded-lg hover:bg-teal-500 whitespace-nowrap"
          >
            Review &amp; Bill
          </button>
        </div>
      )}
    </div>
  );
}
