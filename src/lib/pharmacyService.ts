import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { db, handleFirestoreError, OperationType } from './firebase';
import {
  BLUEPRINT_LIMITS,
  BOOTSTRAPPED_ADMIN_EMAIL,
  type CartItem,
  type Medicine,
  type MedicineInput,
  type PaymentMethod,
  type Sale,
  type SaleItem,
  type StaffMember,
  type Supplier,
  type SupplierInput,
  type UserPrivateInfo,
  type UserProfile,
  type UserRole,
  type UserStatus,
} from '../types/pharmacy';

function clampStr(val: string, maxLen: number): string {
  return val.trim().slice(0, maxLen);
}

function generateId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now()}_${rand}`;
}

export function validateMedicineInput(input: MedicineInput): string | null {
  if (!input.name.trim()) return 'Medicine name is required.';
  if (!input.genericName.trim()) return 'Generic name is required.';
  if (!input.sku.trim()) return 'SKU code is required.';
  if (!input.batchNumber.trim()) return 'Batch number is required.';
  if (!BLUEPRINT_LIMITS.EXPIRY_DATE_PATTERN.test(input.expiryDate.trim())) {
    return 'Expiry date must follow YYYY-MM-DD format.';
  }
  if (!Number.isFinite(input.unitPrice) || input.unitPrice <= 0 || input.unitPrice > 100000) {
    return 'Unit price must be greater than $0 and at most $100,000.';
  }
  if (!Number.isFinite(input.costPrice) || input.costPrice < 0 || input.costPrice > 100000) {
    return 'Cost price must be between $0 and $100,000.';
  }
  if (!Number.isInteger(input.stockQty) || input.stockQty < 0 || input.stockQty > 1000000) {
    return 'Stock quantity must be a whole number (0 – 1,000,000).';
  }
  if (!Number.isInteger(input.reorderLevel) || input.reorderLevel < 0 || input.reorderLevel > 100000) {
    return 'Reorder level must be a whole number (0 – 100,000).';
  }
  if (!input.supplierName.trim()) return 'Supplier name is required.';
  return null;
}

export async function ensureUserProfile(
  user: User,
  preferredDisplayName?: string
): Promise<{ profile: UserProfile; privateInfo: UserPrivateInfo }> {
  const userPath = `users/${user.uid}`;
  const privatePath = `users/${user.uid}/private/info`;
  const userRef = doc(db, 'users', user.uid);
  const privateRef = doc(db, 'users', user.uid, 'private', 'info');

  let userSnap;
  try {
    userSnap = await getDoc(userRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, userPath);
  }

  let privateSnap;
  try {
    privateSnap = await getDoc(privateRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, privatePath);
  }

  const isBootstrappedAdmin =
    (user.email || '').toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase() &&
    user.emailVerified;

  if (!userSnap.exists()) {
    const cleanName = clampStr(
      preferredDisplayName || user.displayName || user.email?.split('@')[0] || 'Pharmacist',
      BLUEPRINT_LIMITS.DISPLAY_NAME_MAX
    );
    const cleanEmail = clampStr(user.email || 'staff@meridianrx.local', BLUEPRINT_LIMITS.EMAIL_MAX);

    const newProfile: UserProfile = {
      uid: user.uid,
      displayName: cleanName || 'Pharmacist',
      role: isBootstrappedAdmin ? 'admin' : 'seller',
      status: 'active',
    };

    const newPrivate: UserPrivateInfo = {
      uid: user.uid,
      email: cleanEmail,
      phone: '',
      licenseNumber: '',
    };

    try {
      const batch = writeBatch(db);
      batch.set(userRef, {
        ...newProfile,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      if (!privateSnap.exists()) {
        batch.set(privateRef, {
          ...newPrivate,
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, userPath);
    }

    return { profile: newProfile, privateInfo: newPrivate };
  }

  const existingProfile = userSnap.data() as UserProfile;

  // Ensure bootstrapped admin always reflects admin role if needed
  if (isBootstrappedAdmin && existingProfile.role !== 'admin') {
    try {
      await updateDoc(userRef, {
        role: 'admin',
        updatedAt: serverTimestamp(),
      });
      existingProfile.role = 'admin';
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, userPath);
    }
  }

  let resolvedPrivate: UserPrivateInfo;
  if (!privateSnap.exists()) {
    resolvedPrivate = {
      uid: user.uid,
      email: clampStr(user.email || 'staff@meridianrx.local', BLUEPRINT_LIMITS.EMAIL_MAX),
      phone: '',
      licenseNumber: '',
    };
    try {
      const batch = writeBatch(db);
      batch.set(privateRef, {
        ...resolvedPrivate,
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, privatePath);
    }
  } else {
    resolvedPrivate = privateSnap.data() as UserPrivateInfo;
  }

  return { profile: existingProfile, privateInfo: resolvedPrivate };
}

export async function updateOwnProfile(
  uid: string,
  displayName: string,
  phone: string,
  licenseNumber: string,
  email: string
): Promise<void> {
  const userPath = `users/${uid}`;
  const privatePath = `users/${uid}/private/info`;
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'users', uid), {
      displayName: clampStr(displayName, BLUEPRINT_LIMITS.DISPLAY_NAME_MAX) || 'Pharmacist',
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'users', uid, 'private', 'info'), {
      email: clampStr(email, BLUEPRINT_LIMITS.EMAIL_MAX),
      phone: clampStr(phone, BLUEPRINT_LIMITS.PHONE_MAX),
      licenseNumber: clampStr(licenseNumber, BLUEPRINT_LIMITS.LICENSE_MAX),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `${userPath} & ${privatePath}`);
  }
}

export async function fetchAllStaff(): Promise<StaffMember[]> {
  const path = 'users';
  try {
    const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(100));
    const snap = await getDocs(q);
    const profiles = snap.docs.map((d) => d.data() as UserProfile);

    const enriched = await Promise.all(
      profiles.map(async (p) => {
        try {
          const privSnap = await getDoc(doc(db, 'users', p.uid, 'private', 'info'));
          return {
            ...p,
            privateInfo: privSnap.exists() ? (privSnap.data() as UserPrivateInfo) : null,
          };
        } catch {
          return { ...p, privateInfo: null };
        }
      })
    );
    return enriched;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function updateStaffRole(
  targetUid: string,
  newRole: UserRole,
  grantedByUid: string
): Promise<void> {
  const path = `users/${targetUid}`;
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'users', targetUid), {
      role: newRole,
      updatedAt: serverTimestamp(),
    });
    const adminRef = doc(db, 'admins', targetUid);
    if (newRole === 'admin') {
      batch.set(adminRef, {
        uid: targetUid,
        grantedBy: grantedByUid,
        createdAt: serverTimestamp(),
      });
    } else {
      batch.delete(adminRef);
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateStaffStatus(targetUid: string, newStatus: UserStatus): Promise<void> {
  const path = `users/${targetUid}`;
  try {
    await updateDoc(doc(db, 'users', targetUid), {
      status: newStatus,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export function subscribeMedicines(
  onData: (medicines: Medicine[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = 'medicines';
  const q = query(collection(db, path), orderBy('name'), limit(200));
  return onSnapshot(
    q,
    (snapshot) => {
      const items: Medicine[] = snapshot.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<Medicine, 'id'>),
      }));
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        if (onError) onError(wrapped as Error);
      }
    }
  );
}

export async function createMedicine(input: MedicineInput, createdByUid: string): Promise<string> {
  const validationErr = validateMedicineInput(input);
  if (validationErr) throw new Error(validationErr);

  const medId = generateId('med');
  const path = `medicines/${medId}`;
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'medicines', medId), {
      name: clampStr(input.name, BLUEPRINT_LIMITS.MEDICINE_NAME_MAX),
      genericName: clampStr(input.genericName, BLUEPRINT_LIMITS.GENERIC_NAME_MAX),
      sku: clampStr(input.sku.toUpperCase(), BLUEPRINT_LIMITS.SKU_MAX),
      category: input.category,
      dosageForm: input.dosageForm,
      batchNumber: clampStr(input.batchNumber.toUpperCase(), BLUEPRINT_LIMITS.BATCH_MAX),
      expiryDate: clampStr(input.expiryDate, 10),
      unitPrice: Number(input.unitPrice.toFixed(2)),
      costPrice: Number(input.costPrice.toFixed(2)),
      stockQty: Math.round(input.stockQty),
      reorderLevel: Math.round(input.reorderLevel),
      supplierName: clampStr(input.supplierName, BLUEPRINT_LIMITS.SUPPLIER_NAME_MAX),
      requiresPrescription: Boolean(input.requiresPrescription),
      createdBy: createdByUid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
    return medId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateMedicine(medId: string, input: MedicineInput): Promise<void> {
  const validationErr = validateMedicineInput(input);
  if (validationErr) throw new Error(validationErr);

  const path = `medicines/${medId}`;
  try {
    await updateDoc(doc(db, 'medicines', medId), {
      name: clampStr(input.name, BLUEPRINT_LIMITS.MEDICINE_NAME_MAX),
      genericName: clampStr(input.genericName, BLUEPRINT_LIMITS.GENERIC_NAME_MAX),
      sku: clampStr(input.sku.toUpperCase(), BLUEPRINT_LIMITS.SKU_MAX),
      category: input.category,
      dosageForm: input.dosageForm,
      batchNumber: clampStr(input.batchNumber.toUpperCase(), BLUEPRINT_LIMITS.BATCH_MAX),
      expiryDate: clampStr(input.expiryDate, 10),
      unitPrice: Number(input.unitPrice.toFixed(2)),
      costPrice: Number(input.costPrice.toFixed(2)),
      stockQty: Math.round(input.stockQty),
      reorderLevel: Math.round(input.reorderLevel),
      supplierName: clampStr(input.supplierName, BLUEPRINT_LIMITS.SUPPLIER_NAME_MAX),
      requiresPrescription: Boolean(input.requiresPrescription),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function restockMedicine(medId: string, newQty: number): Promise<void> {
  const path = `medicines/${medId}`;
  try {
    await updateDoc(doc(db, 'medicines', medId), {
      stockQty: Math.max(0, Math.round(newQty)),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteMedicine(medId: string): Promise<void> {
  const path = `medicines/${medId}`;
  try {
    await deleteDoc(doc(db, 'medicines', medId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function seedSampleCatalog(adminUid: string): Promise<void> {
  const sampleMedicines: MedicineInput[] = [
    {
      name: 'Amoxicillin 500mg',
      genericName: 'Amoxicillin Trihydrate',
      sku: 'RX-AMX-500',
      category: 'Antibiotics',
      dosageForm: 'Capsule',
      batchNumber: 'BT-2026-041',
      expiryDate: '2028-04-15',
      unitPrice: 14.5,
      costPrice: 7.2,
      stockQty: 140,
      reorderLevel: 30,
      supplierName: 'McKesson Pharma',
      requiresPrescription: true,
    },
    {
      name: 'Lipitor 20mg',
      genericName: 'Atorvastatin Calcium',
      sku: 'RX-ATV-020',
      category: 'Cardiovascular',
      dosageForm: 'Tablet',
      batchNumber: 'BT-2026-108',
      expiryDate: '2027-11-30',
      unitPrice: 32.0,
      costPrice: 18.5,
      stockQty: 85,
      reorderLevel: 25,
      supplierName: 'Cardinal Health',
      requiresPrescription: true,
    },
    {
      name: 'Metformin XR 500mg',
      genericName: 'Metformin Hydrochloride',
      sku: 'RX-MET-500',
      category: 'Diabetes',
      dosageForm: 'Tablet',
      batchNumber: 'BT-2026-214',
      expiryDate: '2027-08-20',
      unitPrice: 12.75,
      costPrice: 5.4,
      stockQty: 210,
      reorderLevel: 40,
      supplierName: 'AmerisourceBergen',
      requiresPrescription: true,
    },
    {
      name: 'Ventolin HFA 90mcg',
      genericName: 'Albuterol Sulfate',
      sku: 'RX-ALB-090',
      category: 'Respiratory',
      dosageForm: 'Inhaler',
      batchNumber: 'BT-2026-089',
      expiryDate: '2027-01-12',
      unitPrice: 48.0,
      costPrice: 28.0,
      stockQty: 16,
      reorderLevel: 20,
      supplierName: 'McKesson Pharma',
      requiresPrescription: true,
    },
    {
      name: 'Ibuprofen 400mg',
      genericName: 'Ibuprofen',
      sku: 'OTC-IBU-400',
      category: 'Analgesics',
      dosageForm: 'Tablet',
      batchNumber: 'BT-2026-305',
      expiryDate: '2028-09-01',
      unitPrice: 8.5,
      costPrice: 3.1,
      stockQty: 320,
      reorderLevel: 50,
      supplierName: 'Medline Industries',
      requiresPrescription: false,
    },
    {
      name: 'Omeprazole DR 20mg',
      genericName: 'Omeprazole Magnesium',
      sku: 'OTC-OMP-020',
      category: 'Gastrointestinal',
      dosageForm: 'Capsule',
      batchNumber: 'BT-2026-192',
      expiryDate: '2027-06-15',
      unitPrice: 18.25,
      costPrice: 9.0,
      stockQty: 64,
      reorderLevel: 20,
      supplierName: 'Cardinal Health',
      requiresPrescription: false,
    },
    {
      name: 'Vitamin D3 2000 IU',
      genericName: 'Cholecalciferol',
      sku: 'OTC-VTD-200',
      category: 'Vitamins',
      dosageForm: 'Capsule',
      batchNumber: 'BT-2026-411',
      expiryDate: '2029-02-28',
      unitPrice: 11.0,
      costPrice: 4.5,
      stockQty: 180,
      reorderLevel: 30,
      supplierName: 'Medline Industries',
      requiresPrescription: false,
    },
    {
      name: 'Hydrocortisone 1% Cream',
      genericName: 'Hydrocortisone Topical',
      sku: 'OTC-HYD-001',
      category: 'Dermatology',
      dosageForm: 'Cream',
      batchNumber: 'BT-2026-055',
      expiryDate: '2026-12-28',
      unitPrice: 9.9,
      costPrice: 4.1,
      stockQty: 12,
      reorderLevel: 15,
      supplierName: 'AmerisourceBergen',
      requiresPrescription: false,
    },
  ];

  const sampleSuppliers: SupplierInput[] = [
    {
      name: 'McKesson Pharma',
      contactName: 'Elena Vance',
      email: 'orders@mckesson-demo.example',
      phone: '+1 (800) 555-0142',
      address: '6555 State Hwy 161, Irving, TX 75039',
      leadTimeDays: 2,
      status: 'active',
    },
    {
      name: 'Cardinal Health',
      contactName: 'Marcus Chen',
      email: 'dispatch@cardinal-demo.example',
      phone: '+1 (800) 555-0188',
      address: '7000 Cardinal Pl, Dublin, OH 43017',
      leadTimeDays: 3,
      status: 'active',
    },
    {
      name: 'AmerisourceBergen',
      contactName: 'Priya Nair',
      email: 'supply@amerisource-demo.example',
      phone: '+1 (800) 555-0194',
      address: '1 W First Ave, Conshohocken, PA 19428',
      leadTimeDays: 4,
      status: 'active',
    },
  ];

  try {
    const batch = writeBatch(db);
    sampleMedicines.forEach((med, idx) => {
      const id = `seed_med_${idx + 1}`;
      batch.set(doc(db, 'medicines', id), {
        ...med,
        createdBy: adminUid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });
    sampleSuppliers.forEach((sup, idx) => {
      const id = `seed_sup_${idx + 1}`;
      batch.set(doc(db, 'suppliers', id), {
        ...sup,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'medicines & suppliers');
  }
}

export async function fetchSuppliers(): Promise<Supplier[]> {
  const path = 'suppliers';
  try {
    const q = query(collection(db, path), orderBy('name'), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<Supplier, 'id'>),
    }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createSupplier(input: SupplierInput): Promise<string> {
  if (!input.name.trim() || !input.contactName.trim() || !input.email.trim() || !input.phone.trim()) {
    throw new Error('Company name, contact name, email, and phone are required.');
  }
  const supId = generateId('sup');
  const path = `suppliers/${supId}`;
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'suppliers', supId), {
      name: clampStr(input.name, BLUEPRINT_LIMITS.SUPPLIER_COMPANY_MAX),
      contactName: clampStr(input.contactName, BLUEPRINT_LIMITS.CONTACT_NAME_MAX),
      email: clampStr(input.email, BLUEPRINT_LIMITS.EMAIL_MAX),
      phone: clampStr(input.phone, BLUEPRINT_LIMITS.PHONE_MAX),
      address: clampStr(input.address, BLUEPRINT_LIMITS.ADDRESS_MAX),
      leadTimeDays: Math.max(0, Math.min(365, Math.round(input.leadTimeDays))),
      status: input.status,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
    return supId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateSupplier(supId: string, input: SupplierInput): Promise<void> {
  if (!input.name.trim() || !input.contactName.trim() || !input.email.trim() || !input.phone.trim()) {
    throw new Error('Company name, contact name, email, and phone are required.');
  }
  const path = `suppliers/${supId}`;
  try {
    await updateDoc(doc(db, 'suppliers', supId), {
      name: clampStr(input.name, BLUEPRINT_LIMITS.SUPPLIER_COMPANY_MAX),
      contactName: clampStr(input.contactName, BLUEPRINT_LIMITS.CONTACT_NAME_MAX),
      email: clampStr(input.email, BLUEPRINT_LIMITS.EMAIL_MAX),
      phone: clampStr(input.phone, BLUEPRINT_LIMITS.PHONE_MAX),
      address: clampStr(input.address, BLUEPRINT_LIMITS.ADDRESS_MAX),
      leadTimeDays: Math.max(0, Math.min(365, Math.round(input.leadTimeDays))),
      status: input.status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteSupplier(supId: string): Promise<void> {
  const path = `suppliers/${supId}`;
  try {
    await deleteDoc(doc(db, 'suppliers', supId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function subscribeSales(
  userId: string,
  isAdminUser: boolean,
  onData: (sales: Sale[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = 'sales';
  const q = isAdminUser
    ? query(collection(db, path), orderBy('createdAt', 'desc'), limit(100))
    : query(
        collection(db, path),
        where('sellerId', '==', userId),
        limit(100)
      );

  return onSnapshot(
    q,
    (snapshot) => {
      const sales: Sale[] = snapshot.docs
        .map((d) => ({
          id: d.id,
          ...(d.data() as Omit<Sale, 'id'>),
        }))
        .sort((a, b) => {
          const ta = a.createdAt?.toMillis ? a.createdAt.toMillis() : 0;
          const tb = b.createdAt?.toMillis ? b.createdAt.toMillis() : 0;
          return tb - ta;
        });
      onData(sales);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        if (onError) onError(wrapped as Error);
      }
    }
  );
}

export async function createSaleBatch(params: {
  sellerId: string;
  sellerName: string;
  customerName: string;
  customerPhone: string;
  prescriptionRef: string;
  paymentMethod: PaymentMethod;
  discount: number;
  taxRate: number;
  cart: CartItem[];
}): Promise<{ saleId: string; invoiceNumber: string }> {
  if (params.cart.length === 0) {
    throw new Error('Cart is empty. Add at least one medicine.');
  }
  if (params.cart.length > 50) {
    throw new Error('Maximum 50 line items per invoice.');
  }
  const cleanCustomer = clampStr(params.customerName || 'Walk-in Patient', BLUEPRINT_LIMITS.CUSTOMER_NAME_MAX);
  const saleId = generateId('sale');
  const invoiceNumber = `INV-${new Date().toISOString().slice(2, 10).replace(/-/g, '')}-${Math.floor(
    1000 + Math.random() * 9000
  )}`;

  const subtotal = Number(
    params.cart.reduce((acc, item) => acc + item.medicine.unitPrice * item.quantity, 0).toFixed(2)
  );
  const discount = Number(Math.max(0, Math.min(subtotal, params.discount)).toFixed(2));
  const taxable = Math.max(0, subtotal - discount);
  const tax = Number((taxable * params.taxRate).toFixed(2));
  const totalAmount = Number((taxable + tax).toFixed(2));
  const itemsSummary = clampStr(
    params.cart.map((c) => `${c.medicine.name} x${c.quantity}`).join(', '),
    BLUEPRINT_LIMITS.ITEMS_SUMMARY_MAX
  );

  // Verify fresh stock counts from Firestore before committing
  for (const item of params.cart) {
    if (item.quantity <= 0 || !Number.isInteger(item.quantity)) {
      throw new Error(`Invalid quantity for ${item.medicine.name}.`);
    }
    if (item.quantity > item.medicine.stockQty) {
      throw new Error(`Insufficient stock for ${item.medicine.name} (${item.medicine.stockQty} left).`);
    }
  }

  try {
    const batch = writeBatch(db);
    const saleRef = doc(db, 'sales', saleId);
    batch.set(saleRef, {
      invoiceNumber: clampStr(invoiceNumber, BLUEPRINT_LIMITS.INVOICE_MAX),
      sellerId: params.sellerId,
      sellerName: clampStr(params.sellerName || 'Pharmacist', BLUEPRINT_LIMITS.DISPLAY_NAME_MAX),
      customerName: cleanCustomer,
      customerPhone: clampStr(params.customerPhone, BLUEPRINT_LIMITS.PHONE_MAX),
      prescriptionRef: clampStr(params.prescriptionRef, BLUEPRINT_LIMITS.PRESCRIPTION_REF_MAX),
      paymentMethod: params.paymentMethod,
      subtotal,
      discount,
      tax,
      totalAmount,
      itemCount: params.cart.length,
      itemsSummary: itemsSummary || 'Medicine purchase',
      status: 'completed',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    params.cart.forEach((item, index) => {
      const itemId = `item_${index + 1}`;
      const itemRef = doc(db, 'sales', saleId, 'items', itemId);
      const lineTotal = Number((item.medicine.unitPrice * item.quantity).toFixed(2));
      batch.set(itemRef, {
        medicineId: item.medicine.id,
        medicineName: clampStr(item.medicine.name, BLUEPRINT_LIMITS.MEDICINE_NAME_MAX),
        sku: clampStr(item.medicine.sku, BLUEPRINT_LIMITS.SKU_MAX),
        quantity: Math.round(item.quantity),
        unitPrice: Number(item.medicine.unitPrice.toFixed(2)),
        lineTotal,
      });

      const medRef = doc(db, 'medicines', item.medicine.id);
      batch.update(medRef, {
        stockQty: Math.max(0, Math.round(item.medicine.stockQty - item.quantity)),
        updatedAt: serverTimestamp(),
      });
    });

    await batch.commit();
    return { saleId, invoiceNumber };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `sales/${saleId}`);
  }
}

export async function fetchSaleItems(saleId: string): Promise<SaleItem[]> {
  const path = `sales/${saleId}/items`;
  try {
    const q = query(collection(db, 'sales', saleId, 'items'), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<SaleItem, 'id'>),
    }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function refundSaleBatch(sale: Sale, currentMedicines: Medicine[]): Promise<void> {
  if (sale.status === 'refunded') return;
  const items = await fetchSaleItems(sale.id);
  const medMap = new Map(currentMedicines.map((m) => [m.id, m]));
  const path = `sales/${sale.id}`;

  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'sales', sale.id), {
      status: 'refunded',
      updatedAt: serverTimestamp(),
    });

    for (const item of items) {
      const med = medMap.get(item.medicineId);
      if (med) {
        batch.update(doc(db, 'medicines', med.id), {
          stockQty: Math.round(med.stockQty + item.quantity),
          updatedAt: serverTimestamp(),
        });
      }
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}
