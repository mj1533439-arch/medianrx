import type { Timestamp } from 'firebase/firestore';

export type UserRole = 'admin' | 'seller';
export type UserStatus = 'active' | 'suspended';

export const MEDICINE_CATEGORIES = [
  'Antibiotics',
  'Analgesics',
  'Cardiovascular',
  'Diabetes',
  'Respiratory',
  'Vitamins',
  'Dermatology',
  'Gastrointestinal',
  'Other',
] as const;
export type MedicineCategory = (typeof MEDICINE_CATEGORIES)[number];

export const DOSAGE_FORMS = [
  'Tablet',
  'Capsule',
  'Syrup',
  'Injection',
  'Cream',
  'Inhaler',
  'Drops',
] as const;
export type DosageForm = (typeof DOSAGE_FORMS)[number];

export const PAYMENT_METHODS = ['Cash', 'Card', 'Insurance', 'Mobile Pay'] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export type SaleStatus = 'completed' | 'refunded';
export type SupplierStatus = 'active' | 'inactive';

export const BLUEPRINT_LIMITS = {
  ID_PATTERN: /^[a-zA-Z0-9_-]+$/,
  EXPIRY_DATE_PATTERN: /^\d{4}-\d{2}-\d{2}$/,
  DISPLAY_NAME_MAX: 80,
  EMAIL_MAX: 160,
  PHONE_MAX: 32,
  LICENSE_MAX: 64,
  MEDICINE_NAME_MAX: 120,
  GENERIC_NAME_MAX: 120,
  SKU_MAX: 40,
  BATCH_MAX: 40,
  SUPPLIER_NAME_MAX: 100,
  SUPPLIER_COMPANY_MAX: 120,
  CONTACT_NAME_MAX: 100,
  ADDRESS_MAX: 240,
  CUSTOMER_NAME_MAX: 100,
  PRESCRIPTION_REF_MAX: 64,
  INVOICE_MAX: 40,
  ITEMS_SUMMARY_MAX: 300,
} as const;

export const BOOTSTRAPPED_ADMIN_EMAIL = 'mj1533439@gmail.com';

export interface UserProfile {
  uid: string;
  displayName: string;
  role: UserRole;
  status: UserStatus;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface UserPrivateInfo {
  uid: string;
  email: string;
  phone?: string;
  licenseNumber?: string;
  updatedAt?: Timestamp;
}

export interface StaffMember extends UserProfile {
  privateInfo?: UserPrivateInfo | null;
}

export interface Medicine {
  id: string;
  name: string;
  genericName: string;
  sku: string;
  category: MedicineCategory;
  dosageForm: DosageForm;
  batchNumber: string;
  expiryDate: string;
  unitPrice: number;
  costPrice: number;
  stockQty: number;
  reorderLevel: number;
  supplierName: string;
  requiresPrescription: boolean;
  createdBy: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface MedicineInput {
  name: string;
  genericName: string;
  sku: string;
  category: MedicineCategory;
  dosageForm: DosageForm;
  batchNumber: string;
  expiryDate: string;
  unitPrice: number;
  costPrice: number;
  stockQty: number;
  reorderLevel: number;
  supplierName: string;
  requiresPrescription: boolean;
}

export interface Supplier {
  id: string;
  name: string;
  contactName: string;
  email: string;
  phone: string;
  address: string;
  leadTimeDays: number;
  status: SupplierStatus;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface SupplierInput {
  name: string;
  contactName: string;
  email: string;
  phone: string;
  address: string;
  leadTimeDays: number;
  status: SupplierStatus;
}

export interface Sale {
  id: string;
  invoiceNumber: string;
  sellerId: string;
  sellerName: string;
  customerName: string;
  customerPhone: string;
  prescriptionRef: string;
  paymentMethod: PaymentMethod;
  subtotal: number;
  discount: number;
  tax: number;
  totalAmount: number;
  itemCount: number;
  itemsSummary: string;
  status: SaleStatus;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface SaleItem {
  id?: string;
  medicineId: string;
  medicineName: string;
  sku: string;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
}

export interface CartItem {
  medicine: Medicine;
  quantity: number;
}
