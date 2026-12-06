import React, { useEffect, useState } from 'react';
import { RefreshCw, Shield, UserCheck, UserX } from 'lucide-react';
import { fetchAllStaff, updateStaffRole, updateStaffStatus } from '../../lib/pharmacyService';
import type { StaffMember, UserRole, UserStatus } from '../../types/pharmacy';

interface StaffManagerProps {
  currentAdminUid: string;
}

export function StaffManager({ currentAdminUid }: StaffManagerProps) {
  const [staff, setStaff] = useState<StaffMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyUid, setBusyUid] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadStaff = async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await fetchAllStaff();
      setStaff(list);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load staff list.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadStaff();
  }, []);

  const handleToggleRole = async (member: StaffMember) => {
    if (member.uid === currentAdminUid) return;
    const nextRole: UserRole = member.role === 'admin' ? 'seller' : 'admin';
    setBusyUid(member.uid);
    try {
      await updateStaffRole(member.uid, nextRole, currentAdminUid);
      setStaff((prev) => prev.map((s) => (s.uid === member.uid ? { ...s, role: nextRole } : s)));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update role.');
    } finally {
      setBusyUid(null);
    }
  };

  const handleToggleStatus = async (member: StaffMember) => {
    if (member.uid === currentAdminUid) return;
    const nextStatus: UserStatus = member.status === 'active' ? 'suspended' : 'active';
    setBusyUid(member.uid);
    try {
      await updateStaffStatus(member.uid, nextStatus);
      setStaff((prev) =>
        prev.map((s) => (s.uid === member.uid ? { ...s, status: nextStatus } : s))
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update status.');
    } finally {
      setBusyUid(null);
    }
  };

  return (
    <div className="space-y-5">
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="font-display text-base font-semibold text-slate-900">
            Staff &amp; Role Management
          </h3>
          <p className="text-xs text-slate-500">
            Promote verified Sellers to Admin or suspend counter access anytime
          </p>
        </div>
        <button
          type="button"
          onClick={loadStaff}
          disabled={loading}
          className="inline-flex items-center justify-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 min-h-[40px] self-start sm:self-auto"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh Staff
        </button>
      </div>

      {error && (
        <div className="p-3.5 text-xs text-red-700 bg-red-50 border border-red-200 rounded-xl">
          {error}
        </div>
      )}

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {loading ? (
          <div className="p-6 space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-12 bg-slate-100 rounded-lg animate-pulse" />
            ))}
          </div>
        ) : staff.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">No staff accounts found.</div>
        ) : (
          <div className="divide-y divide-slate-200">
            {staff.map((member) => {
              const isSelf = member.uid === currentAdminUid;
              const isBusy = busyUid === member.uid;
              return (
                <div
                  key={member.uid}
                  className="p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-medium text-sm text-slate-900">{member.displayName}</span>
                      {isSelf && <span className="text-xs text-slate-400">(You)</span>}
                      <span className="text-slate-300">·</span>
                      <span
                        className={`text-xs font-medium ${
                          member.role === 'admin' ? 'text-teal-700' : 'text-slate-600'
                        }`}
                      >
                        {member.role === 'admin' ? 'Administrator' : 'Seller'}
                      </span>
                      <span className="text-slate-300">·</span>
                      <span
                        className={`text-xs font-medium ${
                          member.status === 'active' ? 'text-emerald-700' : 'text-red-600'
                        }`}
                      >
                        {member.status === 'active' ? 'Active' : 'Suspended'}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 truncate">
                      {member.privateInfo?.email || 'Verified staff'}
                      {member.privateInfo?.licenseNumber
                        ? ` · License: ${member.privateInfo.licenseNumber}`
                        : ''}
                    </p>
                  </div>

                  {!isSelf && (
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleToggleRole(member)}
                        className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-slate-100 rounded-lg hover:bg-slate-200 disabled:opacity-50 min-h-[40px]"
                      >
                        <Shield className="w-3.5 h-3.5" />
                        {member.role === 'admin' ? 'Make Seller' : 'Promote to Admin'}
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleToggleStatus(member)}
                        className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg disabled:opacity-50 min-h-[40px] ${
                          member.status === 'active'
                            ? 'text-red-700 bg-red-50 hover:bg-red-100'
                            : 'text-emerald-700 bg-emerald-50 hover:bg-emerald-100'
                        }`}
                      >
                        {member.status === 'active' ? (
                          <>
                            <UserX className="w-3.5 h-3.5" />
                            Suspend
                          </>
                        ) : (
                          <>
                            <UserCheck className="w-3.5 h-3.5" />
                            Activate
                          </>
                        )}
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
