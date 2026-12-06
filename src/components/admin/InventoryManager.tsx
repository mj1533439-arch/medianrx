import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Edit3,
  PackagePlus,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {
  createMedicine,
  deleteMedicine,
  restockMedicine,
  updateMedicine,
} from '../../lib/pharmacyService';
import {
  BLUEPRINT_LIMITS,
  DOSAGE_FORMS,
  MEDICINE_CATEGORIES,
  type Medicine,
  type MedicineInput,
} from '../../types/pharmacy';
import { formatCurrency, getExpiryStatus, getStockStatus } from '../../utils/formatters';

interface InventoryManagerProps {
  adminUid: string;
  medicines: Medicine[];
  loading: boolean;
}

const EMPTY_FORM: MedicineInput = {
  name: '',
  genericName: '',
  sku: '',
  category: 'Antibiotics',
  dosageForm: 'Tablet',
  batchNumber: '',
  expiryDate: '2027-12-31',
  unitPrice: 10,
  costPrice: 5,
  stockQty: 50,
  reorderLevel: 15,
  supplierName: '',
  requiresPrescription: false,
};

export function InventoryManager({ adminUid, medicines, loading }: InventoryManagerProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('All');
  const [statusFilter, setStatusFilter] = useState<'all' | 'low' | 'expiring'>('all');

  const [editingMed, setEditingMed] = useState<Medicine | null>(null);
  const [showAddModal, setShowAddModal] = useState(false);
  const [restockTarget, setRestockTarget] = useState<Medicine | null>(null);
  const [restockDelta, setRestockDelta] = useState<number>(25);

  const [form, setForm] = useState<MedicineInput>(EMPTY_FORM);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return medicines.filter((m) => {
      if (categoryFilter !== 'All' && m.category !== categoryFilter) return false;
      if (statusFilter === 'low' && getStockStatus(m) === 'in_stock') return false;
      if (statusFilter === 'expiring' && getExpiryStatus(m.expiryDate) === 'valid') return false;
      if (!q) return true;
      return (
        m.name.toLowerCase().includes(q) ||
        m.genericName.toLowerCase().includes(q) ||
        m.sku.toLowerCase().includes(q) ||
        m.batchNumber.toLowerCase().includes(q)
      );
    });
  }, [medicines, searchQuery, categoryFilter, statusFilter]);

  const openAdd = () => {
    setEditingMed(null);
    setForm(EMPTY_FORM);
    setFormError(null);
    setShowAddModal(true);
  };

  const openEdit = (med: Medicine) => {
    setEditingMed(med);
    setForm({
      name: med.name,
      genericName: med.genericName,
      sku: med.sku,
      category: med.category,
      dosageForm: med.dosageForm,
      batchNumber: med.batchNumber,
      expiryDate: med.expiryDate,
      unitPrice: med.unitPrice,
      costPrice: med.costPrice,
      stockQty: med.stockQty,
      reorderLevel: med.reorderLevel,
      supplierName: med.supplierName,
      requiresPrescription: med.requiresPrescription,
    });
    setFormError(null);
    setShowAddModal(true);
  };

  const handleSaveMedicine = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setSubmitting(true);
    try {
      if (editingMed) {
        await updateMedicine(editingMed.id, form);
      } else {
        await createMedicine(form, adminUid);
      }
      setShowAddModal(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to save medicine.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRestockSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!restockTarget) return;
    setSubmitting(true);
    try {
      await restockMedicine(restockTarget.id, restockTarget.stockQty + Math.max(0, restockDelta));
      setRestockTarget(null);
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: string) => {
    setSubmitting(true);
    try {
      await deleteMedicine(id);
      setConfirmDeleteId(null);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search name, generic, SKU, or batch..."
              className="w-full pl-10 pr-4 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:ring-2 focus:ring-teal-500 min-h-[42px]"
            />
          </div>

          <button
            type="button"
            onClick={openAdd}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-teal-600 rounded-lg hover:bg-teal-700 transition-colors whitespace-nowrap shrink-0 min-h-[44px]"
          >
            <Plus className="w-4 h-4" />
            Add Medicine
          </button>
        </div>

        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto">
            <button
              type="button"
              onClick={() => setStatusFilter('all')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap transition-colors ${
                statusFilter === 'all' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              All ({medicines.length})
            </button>
            <button
              type="button"
              onClick={() => setStatusFilter('low')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap transition-colors ${
                statusFilter === 'low' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Low / Out of Stock
            </button>
            <button
              type="button"
              onClick={() => setStatusFilter('expiring')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap transition-colors ${
                statusFilter === 'expiring'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Expiring / Expired
            </button>
          </div>

          <select
            aria-label="Filter by category"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="px-3 py-2 text-xs font-medium bg-white border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:ring-2 focus:ring-teal-500 min-h-[40px]"
          >
            <option value="All">All Categories</option>
            {MEDICINE_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Inventory Data View */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {loading ? (
          <div className="p-6 space-y-3">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-11 bg-slate-100 rounded-lg animate-pulse" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <p className="text-sm font-medium text-slate-900">No medicines match your filters</p>
            <p className="text-xs text-slate-500">
              Try clearing your search or click &ldquo;Add Medicine&rdquo; to register a new batch.
            </p>
          </div>
        ) : (
          <>
            {/* Desktop Table */}
            <div className="hidden lg:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                    <th className="py-3 px-4">Medicine &amp; Generic</th>
                    <th className="py-3 px-4">SKU / Batch</th>
                    <th className="py-3 px-4">Category</th>
                    <th className="py-3 px-4">Expiry</th>
                    <th className="py-3 px-4 text-right">Stock</th>
                    <th className="py-3 px-4 text-right">Price</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {filtered.map((med) => {
                    const stockSt = getStockStatus(med);
                    const expSt = getExpiryStatus(med.expiryDate);
                    return (
                      <tr key={med.id} className="hover:bg-slate-50 transition-colors">
                        <td className="py-3 px-4">
                          <div className="font-medium text-slate-900">
                            {med.name}{' '}
                            {med.requiresPrescription && (
                              <span className="text-xs font-mono text-teal-700 font-semibold">· Rx</span>
                            )}
                          </div>
                          <div className="text-xs text-slate-500">
                            {med.genericName} · {med.dosageForm}
                          </div>
                        </td>
                        <td className="py-3 px-4 font-mono text-xs text-slate-600">
                          <div>{med.sku}</div>
                          <div className="text-slate-400">{med.batchNumber}</div>
                        </td>
                        <td className="py-3 px-4 text-xs text-slate-600">
                          <div>{med.category}</div>
                          <div className="text-slate-400">{med.supplierName}</div>
                        </td>
                        <td className="py-3 px-4 text-xs font-mono tabular-nums">
                          <span
                            className={
                              expSt === 'expired'
                                ? 'text-red-600 font-semibold'
                                : expSt === 'expiring_soon'
                                ? 'text-amber-600 font-medium'
                                : 'text-slate-600'
                            }
                          >
                            {med.expiryDate}
                          </span>
                          {expSt === 'expired' && (
                            <div className="text-[11px] font-sans text-red-600 flex items-center gap-1">
                              <AlertTriangle className="w-3 h-3" /> Expired
                            </div>
                          )}
                          {expSt === 'expiring_soon' && (
                            <div className="text-[11px] font-sans text-amber-600">Expiring soon</div>
                          )}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums">
                          <span
                            className={`font-semibold ${
                              stockSt === 'out_of_stock'
                                ? 'text-red-600'
                                : stockSt === 'low_stock'
                                ? 'text-amber-600'
                                : 'text-slate-900'
                            }`}
                          >
                            {med.stockQty}
                          </span>
                          <div className="text-[11px] font-sans text-slate-400">
                            min {med.reorderLevel}
                          </div>
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-900">
                          <div>{formatCurrency(med.unitPrice)}</div>
                          <div className="text-[11px] text-slate-400">cost {formatCurrency(med.costPrice)}</div>
                        </td>
                        <td className="py-3 px-4 text-right">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                setRestockTarget(med);
                                setRestockDelta(25);
                              }}
                              title="Restock"
                              className="px-2.5 py-1.5 text-xs font-medium text-teal-700 hover:bg-teal-50 rounded-md transition-colors"
                            >
                              Restock
                            </button>
                            <button
                              type="button"
                              onClick={() => openEdit(med)}
                              aria-label={`Edit ${med.name}`}
                              className="p-2 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-md"
                            >
                              <Edit3 className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(med.id)}
                              aria-label={`Delete ${med.name}`}
                              className="p-2 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-md"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile & Tablet Stacked Cards */}
            <div className="lg:hidden divide-y divide-slate-200">
              {filtered.map((med) => {
                const stockSt = getStockStatus(med);
                const expSt = getExpiryStatus(med.expiryDate);
                return (
                  <div key={med.id} className="p-4 space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-slate-900">
                          {med.name} {med.requiresPrescription && <span className="text-teal-700 font-mono text-xs">· Rx</span>}
                        </p>
                        <p className="text-xs text-slate-500">
                          {med.genericName} · {med.category} · {med.dosageForm}
                        </p>
                      </div>
                      <p className="font-mono text-sm font-semibold text-slate-900 tabular-nums shrink-0">
                        {formatCurrency(med.unitPrice)}
                      </p>
                    </div>

                    <div className="grid grid-cols-3 gap-2 text-xs pt-1">
                      <div>
                        <span className="text-slate-400">SKU / Batch</span>
                        <p className="font-mono text-slate-700 truncate">{med.sku}</p>
                      </div>
                      <div>
                        <span className="text-slate-400">Expiry</span>
                        <p
                          className={`font-mono tabular-nums ${
                            expSt === 'expired'
                              ? 'text-red-600 font-semibold'
                              : expSt === 'expiring_soon'
                              ? 'text-amber-600 font-medium'
                              : 'text-slate-700'
                          }`}
                        >
                          {med.expiryDate}
                        </p>
                      </div>
                      <div className="text-right">
                        <span className="text-slate-400">Stock</span>
                        <p
                          className={`font-mono font-semibold tabular-nums ${
                            stockSt === 'out_of_stock'
                              ? 'text-red-600'
                              : stockSt === 'low_stock'
                              ? 'text-amber-600'
                              : 'text-slate-900'
                          }`}
                        >
                          {med.stockQty} units
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          setRestockTarget(med);
                          setRestockDelta(25);
                        }}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-3 text-xs font-medium text-teal-700 bg-teal-50 rounded-lg hover:bg-teal-100 min-h-[42px]"
                      >
                        <PackagePlus className="w-3.5 h-3.5" />
                        Restock
                      </button>
                      <button
                        type="button"
                        onClick={() => openEdit(med)}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-3 text-xs font-medium text-slate-700 bg-slate-100 rounded-lg hover:bg-slate-200 min-h-[42px]"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(med.id)}
                        aria-label={`Delete ${med.name}`}
                        className="p-2.5 text-red-600 bg-red-50 rounded-lg hover:bg-red-100 min-h-[42px] min-w-[42px] flex items-center justify-center"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </div>

      {/* Add / Edit Medicine Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-2xl overflow-hidden my-auto">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
              <h3 className="font-display text-base font-semibold text-slate-900">
                {editingMed ? `Edit ${editingMed.name}` : 'Add New Medicine'}
              </h3>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="p-2 text-slate-500 hover:text-slate-900 rounded-lg min-w-[40px] min-h-[40px] flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveMedicine} className="p-5 space-y-4 max-h-[80vh] overflow-y-auto">
              {formError && (
                <p className="p-3 text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg">
                  {formError}
                </p>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-slate-700">Brand / Medicine Name</label>
                  <input
                    type="text"
                    required
                    maxLength={BLUEPRINT_LIMITS.MEDICINE_NAME_MAX}
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    placeholder="Amoxicillin 500mg"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500 min-h-[42px]"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-slate-700">Generic Name</label>
                  <input
                    type="text"
                    required
                    maxLength={BLUEPRINT_LIMITS.GENERIC_NAME_MAX}
                    value={form.genericName}
                    onChange={(e) => setForm({ ...form, genericName: e.target.value })}
                    placeholder="Amoxicillin Trihydrate"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500 min-h-[42px]"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-slate-700">SKU Code</label>
                  <input
                    type="text"
                    required
                    maxLength={BLUEPRINT_LIMITS.SKU_MAX}
                    value={form.sku}
                    onChange={(e) => setForm({ ...form, sku: e.target.value })}
                    placeholder="RX-AMX-500"
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500 min-h-[42px]"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-slate-700">Batch Number</label>
                  <input
                    type="text"
                    required
                    maxLength={BLUEPRINT_LIMITS.BATCH_MAX}
                    value={form.batchNumber}
                    onChange={(e) => setForm({ ...form, batchNumber: e.target.value })}
                    placeholder="BT-2026-041"
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500 min-h-[42px]"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-slate-700">Category</label>
                  <select
                    value={form.category}
                    onChange={(e) => setForm({ ...form, category: e.target.value as MedicineInput['category'] })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500 min-h-[42px]"
                  >
                    {MEDICINE_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-slate-700">Dosage Form</label>
                  <select
                    value={form.dosageForm}
                    onChange={(e) => setForm({ ...form, dosageForm: e.target.value as MedicineInput['dosageForm'] })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500 min-h-[42px]"
                  >
                    {DOSAGE_FORMS.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-slate-700">Expiry Date</label>
                  <input
                    type="date"
                    required
                    value={form.expiryDate}
                    onChange={(e) => setForm({ ...form, expiryDate: e.target.value })}
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500 min-h-[42px]"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-slate-700">Supplier Name</label>
                  <input
                    type="text"
                    required
                    maxLength={BLUEPRINT_LIMITS.SUPPLIER_NAME_MAX}
                    value={form.supplierName}
                    onChange={(e) => setForm({ ...form, supplierName: e.target.value })}
                    placeholder="McKesson Pharma"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500 min-h-[42px]"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-slate-700">Unit Retail Price ($)</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    max="100000"
                    required
                    value={form.unitPrice}
                    onChange={(e) => setForm({ ...form, unitPrice: parseFloat(e.target.value) || 0 })}
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500 min-h-[42px]"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-slate-700">Unit Cost Price ($)</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    max="100000"
                    required
                    value={form.costPrice}
                    onChange={(e) => setForm({ ...form, costPrice: parseFloat(e.target.value) || 0 })}
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500 min-h-[42px]"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-slate-700">Stock Quantity</label>
                  <input
                    type="number"
                    step="1"
                    min="0"
                    max="1000000"
                    required
                    value={form.stockQty}
                    onChange={(e) => setForm({ ...form, stockQty: parseInt(e.target.value, 10) || 0 })}
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500 min-h-[42px]"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-slate-700">Low-Stock Reorder Level</label>
                  <input
                    type="number"
                    step="1"
                    min="0"
                    max="100000"
                    required
                    value={form.reorderLevel}
                    onChange={(e) => setForm({ ...form, reorderLevel: parseInt(e.target.value, 10) || 0 })}
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500 min-h-[42px]"
                  />
                </div>
              </div>

              <label className="flex items-center gap-2.5 pt-1 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.requiresPrescription}
                  onChange={(e) => setForm({ ...form, requiresPrescription: e.target.checked })}
                  className="w-4 h-4 accent-teal-600 rounded"
                />
                <span className="text-xs font-medium text-slate-700">
                  Requires Prescription (Rx) verification at Seller POS counter
                </span>
              </label>

              <div className="pt-3 border-t border-slate-200 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 min-h-[42px]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 text-xs font-medium text-white bg-teal-600 rounded-lg hover:bg-teal-700 disabled:opacity-60 min-h-[42px]"
                >
                  {submitting ? 'Saving...' : editingMed ? 'Save Changes' : 'Add to Inventory'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Restock Quick Modal */}
      {restockTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-sm p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-semibold text-slate-900">Restock Medicine</h3>
              <button
                type="button"
                onClick={() => setRestockTarget(null)}
                className="p-2 text-slate-400 hover:text-slate-800 rounded-lg"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-slate-600">
              <span className="font-medium text-slate-900">{restockTarget.name}</span> currently has{' '}
              <span className="font-mono font-semibold">{restockTarget.stockQty}</span> units on shelf.
            </p>
            <form onSubmit={handleRestockSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-slate-700">Quantity Received (+)</label>
                <input
                  type="number"
                  min={1}
                  max={100000}
                  required
                  value={restockDelta}
                  onChange={(e) => setRestockDelta(parseInt(e.target.value, 10) || 0)}
                  className="w-full px-3.5 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500 min-h-[44px]"
                />
              </div>
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setRestockTarget(null)}
                  className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg min-h-[40px]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 text-xs font-medium text-white bg-teal-600 rounded-lg hover:bg-teal-700 min-h-[40px]"
                >
                  {submitting ? 'Updating...' : `Add ${restockDelta} Units`}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Confirm Delete Modal */}
      {confirmDeleteId && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-sm p-5 space-y-4">
            <h3 className="font-display text-base font-semibold text-slate-900">Remove Medicine?</h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              This permanently removes this batch record from active inventory. Existing past sales invoices remain intact.
            </p>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmDeleteId(null)}
                className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg min-h-[40px]"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => handleDelete(confirmDeleteId)}
                className="px-4 py-2 text-xs font-medium text-white bg-red-600 rounded-lg hover:bg-red-700 min-h-[40px]"
              >
                {submitting ? 'Deleting...' : 'Delete Medicine'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
