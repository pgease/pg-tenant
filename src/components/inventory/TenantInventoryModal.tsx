import React, { useState, useEffect } from 'react';
import { BottomSheet, StatTile } from '../shared/UiKit';
import {
  Package,
  Bed,
  Tv,
  ShieldCheck,
  Tag,
  Loader2,
} from 'lucide-react';
import {
  inventoryService,
  type TenantInventorySnapshot,
} from '../../services/inventoryService';

interface TenantInventoryModalProps {
  open: boolean;
  onClose: () => void;
  tenantId: string;
  roomNumber?: string;
  bedNumber?: string;
}

export const TenantInventoryModal: React.FC<TenantInventoryModalProps> = ({
  open,
  onClose,
  tenantId,
  roomNumber = '',
  bedNumber = '',
}) => {
  const [loading, setLoading] = useState(true);
  const [snapshot, setSnapshot] = useState<TenantInventorySnapshot | null>(null);
  const [activeTab, setActiveTab] = useState<'bed' | 'room'>('bed');

  useEffect(() => {
    if (open) {
      setLoading(true);
      inventoryService
        .getTenantInventory(tenantId, roomNumber, bedNumber)
        .then((data) => setSnapshot(data))
        .finally(() => setLoading(false));
    }
  }, [open, tenantId, roomNumber, bedNumber]);

  if (!open) return null;

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title="Items Given to Me"
      subtitle={`Annexure A Handover • Room ${roomNumber}, Bed ${bedNumber}`}
      icon={
        <div className="flex h-9 w-9 items-center justify-center rounded-2xl bg-[#008080] text-white shrink-0">
          <Package className="h-4 w-4" />
        </div>
      }
    >
        {/* Tabs: Bed Items vs Room Shared Items */}
        <div className="flex rounded-2xl border border-[var(--border)] bg-[var(--surface-2)] p-1.5 gap-2 text-xs">
          <button
            type="button"
            onClick={() => setActiveTab('bed')}
            className={`flex-1 flex items-center justify-center gap-1.5 py-2 rounded-xl font-bold transition-all ${
              activeTab === 'bed'
                ? 'bg-[var(--surface)] text-teal-800 dark:text-teal-200 shadow-sm border border-teal-100'
                : 'text-[var(--muted)] hover:text-gray-900'
            }`}
          >
            <Bed className="h-4 w-4 text-teal-600" />
            <span>My Bed Items ({snapshot?.bedItems.length || 0})</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('room')}
            className={`flex-1 flex items-center justify-center gap-1.5 py-2 rounded-xl font-bold transition-all ${
              activeTab === 'room'
                ? 'bg-[var(--surface)] text-teal-800 dark:text-teal-200 shadow-sm border border-teal-100'
                : 'text-[var(--muted)] hover:text-gray-900'
            }`}
          >
            <Tv className="h-4 w-4 text-teal-600" />
            <span>Room Shared ({snapshot?.roomItems.length || 0})</span>
          </button>
        </div>

        {/* Modal Body */}
        {loading ? (
          <div className="py-20 text-center">
            <Loader2 className="h-6 w-6 animate-spin mx-auto text-teal-600" />
            <p className="text-xs text-[var(--muted)] mt-2">Loading your handover checklist...</p>
          </div>
        ) : (
          <div className="flex-1 overflow-y-auto p-4 space-y-3 text-xs">
            <StatTile
              tone="teal"
              icon={<Package className="h-4 w-4" />}
              value={`${(snapshot?.bedItems.length || 0) + (snapshot?.roomItems.length || 0)} items issued`}
              label={`Room ${roomNumber || '—'}${bedNumber ? ` · Bed ${bedNumber}` : ''} handover`}
            />

            {/* Agreement Notice Banner */}
            <div className="rounded-2xl border border-teal-100 bg-teal-50 dark:bg-teal-950/50 p-3 flex items-start gap-2.5">
              <ShieldCheck className="h-4 w-4 text-teal-700 flex-shrink-0 mt-0.5" />
              <div className="space-y-0.5 text-[11px] text-teal-900 dark:text-teal-200">
                <span className="font-bold">E-Signed Rent Agreement Checklist</span>
                <p className="text-teal-800/80 leading-relaxed">
                  These items were formally handed over at move-in as part of your digital rental agreement.
                  At checkout, this list is verified for security deposit return.
                </p>
              </div>
            </div>

            {/* Items List */}
            <div className="space-y-2">
              {((activeTab === 'bed' ? snapshot?.bedItems : snapshot?.roomItems) || []).length === 0 ? (
                <div className="py-8 text-center border border-dashed border-[var(--border)] rounded-2xl bg-[var(--surface-2)]">
                  <Package className="h-7 w-7 mx-auto text-gray-300 mb-1.5" />
                  <p className="text-xs font-semibold text-[var(--text-2)]">No items issued yet</p>
                  <p className="text-[10px] text-[var(--muted)] mt-0.5">
                    No items have been assigned to your {activeTab === 'bed' ? 'bed' : 'room'} yet.
                  </p>
                </div>
              ) : (
                (activeTab === 'bed' ? snapshot?.bedItems : snapshot?.roomItems)?.map(
                  (item, idx) => (
                    <div
                      key={idx}
                      className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-3 shadow-xs grid grid-cols-[auto_1fr_auto] items-center gap-3"
                    >
                      <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-50 dark:bg-teal-950/50 text-[#008080] dark:text-teal-300">
                        <Package className="h-4 w-4" />
                      </div>
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex items-center gap-1.5">
                          <span className="font-bold text-[var(--text)] text-xs truncate">{item.name}</span>
                          <span className="rounded-md bg-gray-100 dark:bg-[#1E293B] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--text-2)] shrink-0">
                            ×{item.qty}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-2 text-[10px] text-[var(--muted)]">
                          <span className="capitalize">{item.condition}</span>
                          {item.serialOrTag && (
                            <span className="flex items-center gap-1">
                              <Tag className="h-3 w-3" /> {item.serialOrTag}
                            </span>
                          )}
                        </div>
                      </div>

                      <span
                        className={`text-[10px] font-bold px-2.5 py-1 rounded-full shrink-0 ${
                          item.condition === 'new'
                            ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 border border-emerald-200'
                            : 'bg-blue-50 dark:bg-blue-950/40 text-blue-700 border border-blue-200'
                        }`}
                      >
                        Verified
                      </span>
                    </div>
                  )
                )
              )}
            </div>

            {/* Footer Legal Clause */}
            <div className="rounded-xl bg-[var(--surface-2)] p-2.5 text-[10px] text-[var(--muted)] italic leading-relaxed border border-[var(--border)]">
              "Items listed in Annexure A shall be returned in the same condition at checkout, normal wear and tear excepted."
            </div>
          </div>
        )}

        {/* Modal Footer */}
        <div className="border-t border-[var(--border)] p-3.5 bg-[var(--surface-2)]">
          <button
            type="button"
            onClick={onClose}
            className="w-full rounded-2xl bg-teal-700 py-3 text-xs font-bold text-white shadow-md hover:bg-teal-800 active:scale-[0.98] transition-all cursor-pointer"
          >
            Acknowledge & Done
          </button>
        </div>
    </BottomSheet>
  );
};
