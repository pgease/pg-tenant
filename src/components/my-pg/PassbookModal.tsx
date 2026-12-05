import React, { useEffect, useState } from 'react';
import { Receipt, CheckCircle, Clock, Loader2 } from 'lucide-react';
import { BottomSheet } from '../shared/UiKit';
import { tenantService } from '../../services/tenantService';

interface PassbookModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const PassbookModal: React.FC<PassbookModalProps> = ({ isOpen, onClose }) => {
  const [history, setHistory] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (isOpen) {
      setLoading(true);
      tenantService
        .getRentHistory()
        .then((res) => {
          const list = Array.isArray(res) ? res : res.collections || res.data || [];
          setHistory(list);
        })
        .catch((err) => console.error('Failed to load passbook history:', err))
        .finally(() => setLoading(false));
    }
  }, [isOpen]);

  if (!isOpen) return null;

  return (
    <BottomSheet
      open={isOpen}
      onClose={onClose}
      title="Payment Passbook"
      subtitle="Receipts & Payment History"
      icon={
        <div className="h-8 w-8 rounded-xl bg-amber-50 dark:bg-amber-950/40 flex items-center justify-center text-amber-700 font-bold shrink-0">
          <Receipt className="h-4 w-4" />
        </div>
      }
    >
        {/* Content */}
        <div className="space-y-3">
          {loading ? (
            <div className="flex flex-col items-center justify-center py-12 text-[var(--muted)]">
              <Loader2 className="h-8 w-8 animate-spin text-primary mb-2" />
              <p className="text-xs">Loading payment records...</p>
            </div>
          ) : history.length === 0 ? (
            <div className="py-12 text-center text-[var(--muted)]">
              <Receipt className="h-10 w-10 mx-auto text-gray-300 mb-2" />
              <p className="text-sm font-semibold text-[var(--text)]">No Payment History Yet</p>
              <p className="text-xs mt-1">Receipts will appear here once rent payments are processed.</p>
            </div>
          ) : (
            history.map((item, index) => {
              const isPaid = item.status === 'paid';
              return (
                <div
                  key={item.id || index}
                  className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-sm hover:border-gray-200 transition-all space-y-2"
                >
                  <div className="flex items-center justify-between">
                    <div>
                      <span className="text-xs font-bold text-[var(--text)]">
                        {item.periodYear ? `${item.periodYear}-${String(item.periodMonth).padStart(2, '0')}` : 'Rent Collection'}
                      </span>
                      <p className="text-[10px] text-[var(--muted)]">
                        {item.paidAt ? new Date(item.paidAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : 'Pending reconciliation'}
                      </p>
                    </div>

                    <span
                      className={`flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                        isPaid
                          ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700'
                          : 'bg-amber-50 dark:bg-amber-950/40 text-amber-700'
                      }`}
                    >
                      {isPaid ? <CheckCircle className="h-3 w-3" /> : <Clock className="h-3 w-3" />}
                      {isPaid ? 'PAID' : item.status?.toUpperCase() || 'PENDING'}
                    </span>
                  </div>

                  <div className="flex items-center justify-between pt-1 border-t border-[var(--border)] text-xs">
                    <span className="text-[var(--muted)]">
                      Method: <strong className="text-[var(--text)] capitalize">{item.paymentMethod || 'UPI / Gateway'}</strong>
                    </span>
                    <span className="text-sm font-black text-[var(--text)]">
                      ₹{Number(item.amountPaid || item.amount || 0).toLocaleString('en-IN')}
                    </span>
                  </div>
                </div>
              );
            })
          )}
        </div>
    </BottomSheet>
  );
};
