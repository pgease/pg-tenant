import React from 'react';
import { LogOut, X } from 'lucide-react';

interface LogoutConfirmModalProps {
  open: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}

export const LogoutConfirmModal: React.FC<LogoutConfirmModalProps> = ({
  open,
  onCancel,
  onConfirm,
}) => {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-labelledby="logout-modal-title"
      onClick={onCancel}
    >
      <div
        className="w-full max-w-sm rounded-2xl border border-[#E2E8F0] dark:border-[#273244] bg-white dark:bg-[#111827] p-6 shadow-2xl space-y-4 text-center"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex justify-end -mt-2 -mr-2">
          <button
            type="button"
            onClick={onCancel}
            aria-label="Close"
            className="flex h-8 w-8 items-center justify-center rounded-full text-[#64748B] dark:text-[#94A3B8] hover:bg-slate-100 dark:hover:bg-[#1F2937]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mx-auto -mt-4 flex h-12 w-12 items-center justify-center rounded-full bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-400">
          <LogOut className="h-6 w-6" />
        </div>

        <div className="space-y-1.5">
          <h3 id="logout-modal-title" className="text-lg font-bold text-[#0F172A] dark:text-[#F1F5F9]">
            Log out of PG Ease?
          </h3>
          <p className="text-xs sm:text-sm text-[#64748B] dark:text-[#94A3B8]">
            Are you sure you want to log out? You can sign back in anytime using your mobile number and OTP.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2.5 pt-2">
          <button
            type="button"
            onClick={onCancel}
            className="min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#273244] bg-white dark:bg-[#1F2937] px-4 py-2.5 text-xs font-semibold text-[#0F172A] dark:text-[#F1F5F9] hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="min-h-[44px] rounded-xl bg-rose-600 hover:bg-rose-700 px-4 py-2.5 text-xs font-bold text-white shadow-sm transition-colors cursor-pointer"
          >
            Yes, Log Out
          </button>
        </div>
      </div>
    </div>
  );
};
