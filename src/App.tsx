/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import React, { useEffect, useState } from 'react';
import { ShieldAlert } from 'lucide-react';
import { AppShell, type WorkspaceMode } from './components/AppShell';
import { AuthScreen } from './components/AuthScreen';
import { ErrorBoundary } from './components/ErrorBoundary';
import { InvoiceModal } from './components/InvoiceModal';
import { ProfileModal } from './components/ProfileModal';
import { AdminOverview } from './components/admin/AdminOverview';
import { InventoryManager } from './components/admin/InventoryManager';
import { SalesLedger } from './components/admin/SalesLedger';
import { StaffManager } from './components/admin/StaffManager';
import { SuppliersManager } from './components/admin/SuppliersManager';
import { SellerPOS } from './components/seller/SellerPOS';
import { SellerSalesHistory } from './components/seller/SellerSalesHistory';
import { StockLookup } from './components/seller/StockLookup';
import { AuthProvider, useAuth } from './context/AuthContext';
import {
  refundSaleBatch,
  subscribeMedicines,
  subscribeSales,
} from './lib/pharmacyService';
import type { Medicine, Sale } from './types/pharmacy';

function PharmacyWorkspace() {
  const {
    authReady,
    firebaseUser,
    profile,
    profileLoading,
    profileError,
    logout,
  } = useAuth();

  const [workspace, setWorkspace] = useState<WorkspaceMode>('seller');
  const [adminTab, setAdminTab] = useState('overview');
  const [sellerTab, setSellerTab] = useState('pos');

  const [medicines, setMedicines] = useState<Medicine[]>([]);
  const [loadingMedicines, setLoadingMedicines] = useState(true);
  const [sales, setSales] = useState<Sale[]>([]);
  const [loadingSales, setLoadingSales] = useState(true);
  const [dataError, setDataError] = useState<string | null>(null);

  const [selectedSale, setSelectedSale] = useState<Sale | null>(null);
  const [pendingReceiptSaleId, setPendingReceiptSaleId] = useState<string | null>(null);
  const [showProfileModal, setShowProfileModal] = useState(false);

  // Sync default workspace when profile loads
  useEffect(() => {
    if (profile?.role === 'admin') {
      setWorkspace('admin');
    } else if (profile?.role === 'seller') {
      setWorkspace('seller');
    }
  }, [profile?.uid, profile?.role]);

  // Real-time subscriptions strictly gated on verified active profile
  useEffect(() => {
    if (!authReady || !firebaseUser?.emailVerified || !profile || profile.status !== 'active') {
      setMedicines([]);
      setSales([]);
      return;
    }

    setLoadingMedicines(true);
    setLoadingSales(true);
    setDataError(null);

    const unsubMeds = subscribeMedicines(
      (list) => {
        setMedicines(list);
        setLoadingMedicines(false);
      },
      (err) => {
        setDataError(err.message);
        setLoadingMedicines(false);
      }
    );

    const unsubSales = subscribeSales(
      profile.uid,
      profile.role === 'admin',
      (list) => {
        setSales(list);
        setLoadingSales(false);
      },
      (err) => {
        setDataError(err.message);
        setLoadingSales(false);
      }
    );

    return () => {
      unsubMeds();
      unsubSales();
    };
  }, [authReady, firebaseUser?.emailVerified, profile?.uid, profile?.role, profile?.status]);

  // Open newly completed sale receipt as soon as snapshot includes it
  useEffect(() => {
    if (!pendingReceiptSaleId) return;
    const match = sales.find((s) => s.id === pendingReceiptSaleId);
    if (match) {
      setSelectedSale(match);
      setPendingReceiptSaleId(null);
    }
  }, [pendingReceiptSaleId, sales]);

  if (!authReady || profileLoading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-teal-600 text-white font-display font-bold flex items-center justify-center animate-pulse">
            Rx
          </div>
          <p className="text-xs font-medium text-slate-500">Loading MeridianRx workspace...</p>
        </div>
      </div>
    );
  }

  if (!firebaseUser || !firebaseUser.emailVerified) {
    return <AuthScreen />;
  }

  if (profileError || !profile) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <h2 className="font-display text-base font-semibold text-slate-900">
            Unable to load staff profile
          </h2>
          <p className="text-xs text-slate-600 break-words">
            {profileError || 'Profile record was not found.'}
          </p>
          <button
            type="button"
            onClick={logout}
            className="px-4 py-2 text-xs font-medium text-white bg-slate-900 rounded-lg min-h-[40px]"
          >
            Sign Out
          </button>
        </div>
      </div>
    );
  }

  if (profile.status === 'suspended') {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="flex items-center gap-2.5 text-red-600">
            <ShieldAlert className="w-5 h-5 shrink-0" />
            <h2 className="font-display text-base font-semibold text-slate-900">
              Account Suspended
            </h2>
          </div>
          <p className="text-sm text-slate-600 leading-relaxed">
            Your pharmacy staff access has been suspended by an administrator. Please contact your pharmacy manager to reactivate your account.
          </p>
          <button
            type="button"
            onClick={logout}
            className="w-full py-2.5 px-4 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 min-h-[44px]"
          >
            Sign Out
          </button>
        </div>
      </div>
    );
  }

  const effectiveWorkspace: WorkspaceMode = profile.role === 'admin' ? workspace : 'seller';
  const activeTab = effectiveWorkspace === 'admin' ? adminTab : sellerTab;

  const handleSelectTab = (tab: string) => {
    if (effectiveWorkspace === 'admin') setAdminTab(tab);
    else setSellerTab(tab);
  };

  const handleRefundSale = async (sale: Sale) => {
    await refundSaleBatch(sale, medicines);
  };

  return (
    <AppShell
      profile={profile}
      workspace={effectiveWorkspace}
      activeTab={activeTab}
      onSwitchWorkspace={setWorkspace}
      onSelectTab={handleSelectTab}
      onOpenProfile={() => setShowProfileModal(true)}
      onLogout={logout}
    >
      {dataError && (
        <div className="mb-4 p-3.5 text-xs text-red-700 bg-red-50 border border-red-200 rounded-xl break-words">
          {dataError}
        </div>
      )}

      {effectiveWorkspace === 'admin' ? (
        <>
          {adminTab === 'overview' && (
            <AdminOverview
              adminUid={profile.uid}
              medicines={medicines}
              sales={sales}
              loadingMedicines={loadingMedicines}
              onNavigate={setAdminTab}
              onSelectSale={setSelectedSale}
            />
          )}
          {adminTab === 'inventory' && (
            <InventoryManager
              adminUid={profile.uid}
              medicines={medicines}
              loading={loadingMedicines}
            />
          )}
          {adminTab === 'sales' && (
            <SalesLedger
              sales={sales}
              loading={loadingSales}
              onSelectSale={setSelectedSale}
            />
          )}
          {adminTab === 'suppliers' && <SuppliersManager />}
          {adminTab === 'staff' && <StaffManager currentAdminUid={profile.uid} />}
        </>
      ) : (
        <>
          {sellerTab === 'pos' && (
            <SellerPOS
              sellerId={profile.uid}
              sellerName={profile.displayName}
              medicines={medicines}
              sales={sales}
              loading={loadingMedicines}
              onSaleCompleted={(saleId) => setPendingReceiptSaleId(saleId)}
            />
          )}
          {sellerTab === 'my-sales' && (
            <SellerSalesHistory
              sales={sales}
              sellerId={profile.uid}
              loading={loadingSales}
              onSelectSale={setSelectedSale}
            />
          )}
          {sellerTab === 'lookup' && (
            <StockLookup medicines={medicines} loading={loadingMedicines} />
          )}
        </>
      )}

      {selectedSale && (
        <InvoiceModal
          sale={selectedSale}
          canRefund={profile.role === 'admin'}
          onRefund={handleRefundSale}
          onClose={() => setSelectedSale(null)}
        />
      )}

      {showProfileModal && <ProfileModal onClose={() => setShowProfileModal(false)} />}
    </AppShell>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <PharmacyWorkspace />
      </AuthProvider>
    </ErrorBoundary>
  );
}
