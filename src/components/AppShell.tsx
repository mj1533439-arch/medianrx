import React, { useState } from 'react';
import {
  BarChart3,
  ClipboardList,
  LogOut,
  Menu,
  Package,
  Receipt,
  Search,
  ShoppingCart,
  Truck,
  UserCircle2,
  Users,
  X,
} from 'lucide-react';
import type { UserProfile } from '../types/pharmacy';

export type WorkspaceMode = 'admin' | 'seller';

interface NavItem {
  id: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

const ADMIN_NAV: NavItem[] = [
  { id: 'overview', label: 'Overview', icon: BarChart3 },
  { id: 'inventory', label: 'Inventory', icon: Package },
  { id: 'sales', label: 'Sales & Invoices', icon: Receipt },
  { id: 'suppliers', label: 'Suppliers', icon: Truck },
  { id: 'staff', label: 'Staff & Roles', icon: Users },
];

const SELLER_NAV: NavItem[] = [
  { id: 'pos', label: 'POS Counter', icon: ShoppingCart },
  { id: 'my-sales', label: 'My Sales', icon: ClipboardList },
  { id: 'lookup', label: 'Stock Lookup', icon: Search },
];

interface AppShellProps {
  profile: UserProfile;
  workspace: WorkspaceMode;
  activeTab: string;
  onSwitchWorkspace: (ws: WorkspaceMode) => void;
  onSelectTab: (tab: string) => void;
  onOpenProfile: () => void;
  onLogout: () => void;
  children: React.ReactNode;
}

export function AppShell({
  profile,
  workspace,
  activeTab,
  onSwitchWorkspace,
  onSelectTab,
  onOpenProfile,
  onLogout,
  children,
}: AppShellProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navItems = workspace === 'admin' ? ADMIN_NAV : SELLER_NAV;
  const currentItem = navItems.find((n) => n.id === activeTab) || navItems[0];

  const handleNavClick = (id: string) => {
    onSelectTab(id);
    setMobileMenuOpen(false);
  };

  const sidebarContent = (
    <div className="flex flex-col h-full bg-white border-r border-slate-200">
      <div className="h-14 px-5 border-b border-slate-200 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-teal-600 text-white font-display font-bold text-sm flex items-center justify-center shrink-0">
            Rx
          </div>
          <span className="font-display font-bold text-base tracking-tight text-slate-900 whitespace-nowrap">
            MeridianRx
          </span>
        </div>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          aria-label="Close navigation menu"
          className="lg:hidden p-2 text-slate-500 hover:text-slate-900 rounded-lg"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Admin Workspace Switcher */}
      {profile.role === 'admin' && (
        <div className="p-4 border-b border-slate-200">
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            <button
              type="button"
              onClick={() => {
                onSwitchWorkspace('admin');
                setMobileMenuOpen(false);
              }}
              className={`flex-1 py-1.5 px-2.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                workspace === 'admin'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Admin Panel
            </button>
            <button
              type="button"
              onClick={() => {
                onSwitchWorkspace('seller');
                setMobileMenuOpen(false);
              }}
              className={`flex-1 py-1.5 px-2.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                workspace === 'seller'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Seller POS
            </button>
          </div>
        </div>
      )}

      <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = item.id === activeTab;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleNavClick(item.id)}
              className={`w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-lg transition-colors min-h-[44px] ${
                active
                  ? 'bg-teal-50 text-teal-800'
                  : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
              }`}
            >
              <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-teal-700' : 'text-slate-400'}`} />
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </nav>

      <div className="p-3 border-t border-slate-200 space-y-1 shrink-0">
        <button
          type="button"
          onClick={() => {
            setMobileMenuOpen(false);
            onOpenProfile();
          }}
          className="w-full flex items-center gap-3 px-3 py-2.5 text-left rounded-lg hover:bg-slate-50 transition-colors min-h-[44px]"
        >
          <UserCircle2 className="w-5 h-5 text-slate-400 shrink-0" />
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold text-slate-900 truncate">{profile.displayName}</p>
            <p className="text-[11px] text-slate-500 capitalize">{profile.role} Account</p>
          </div>
        </button>

        <button
          type="button"
          onClick={onLogout}
          className="w-full flex items-center gap-3 px-3 py-2 text-xs font-medium text-slate-600 hover:text-red-700 hover:bg-red-50 rounded-lg transition-colors min-h-[40px]"
        >
          <LogOut className="w-4 h-4 shrink-0" />
          <span>Sign Out</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen no-print">
        {sidebarContent}
      </aside>

      {/* Mobile Slide-Over Drawer */}
      {mobileMenuOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex no-print">
          <div
            className="fixed inset-0 bg-slate-900/50"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative w-72 max-w-[82vw] h-full z-10">{sidebarContent}</div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-20 h-14 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-4 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-2 -ml-2 text-slate-600 hover:text-slate-900 rounded-lg min-w-[40px] min-h-[40px] flex items-center justify-center"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="hidden sm:inline text-slate-400 whitespace-nowrap">
                {workspace === 'admin' ? 'Admin Panel' : 'Seller Panel'}
              </span>
              <span className="hidden sm:inline text-slate-300">/</span>
              <h1 className="font-display font-semibold text-slate-900 truncate">
                {currentItem.label}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {profile.role === 'admin' && (
              <button
                type="button"
                onClick={() => onSwitchWorkspace(workspace === 'admin' ? 'seller' : 'admin')}
                className="px-3 py-1.5 text-xs font-medium text-teal-700 bg-teal-50 rounded-lg hover:bg-teal-100 transition-colors whitespace-nowrap min-h-[36px]"
              >
                {workspace === 'admin' ? 'Open Seller POS' : 'Back to Admin'}
              </button>
            )}
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">{children}</main>
      </div>
    </div>
  );
}
