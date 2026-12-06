import type { Timestamp } from 'firebase/firestore';
import type { Medicine } from '../types/pharmacy';

export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number.isFinite(amount) ? amount : 0);
}

export function formatTimestamp(ts?: Timestamp | null): string {
  if (!ts || typeof ts.toDate !== 'function') return 'Just now';
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(ts.toDate());
}

export function getExpiryStatus(expiryDateStr: string): 'expired' | 'expiring_soon' | 'valid' {
  if (!expiryDateStr) return 'valid';
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const exp = new Date(`${expiryDateStr}T00:00:00`);
  if (Number.isNaN(exp.getTime())) return 'valid';

  const diffDays = Math.ceil((exp.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
  if (diffDays < 0) return 'expired';
  if (diffDays <= 45) return 'expiring_soon';
  return 'valid';
}

export function getStockStatus(med: Medicine): 'out_of_stock' | 'low_stock' | 'in_stock' {
  if (med.stockQty <= 0) return 'out_of_stock';
  if (med.stockQty <= med.reorderLevel) return 'low_stock';
  return 'in_stock';
}
