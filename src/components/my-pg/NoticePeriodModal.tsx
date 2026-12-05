import React, { useState, useEffect } from 'react';
import { BottomSheet } from '../shared/UiKit';
import {
  FileText,
  CheckCircle2,
  Loader2,
  XCircle,
} from 'lucide-react';
import { tenantService } from '../../services/tenantService';
import { NativeDatePicker } from '../common/NativeDatePicker';
import { formatDateToDDMMYYYY, getKolkataTodayYYYYMMDD } from '../../utils/dateUtils';

interface NoticePeriodModalProps {
  isOpen: boolean;
  onClose: () => void;
  noticeData?: any;
  onStatusChanged?: () => void;
}

export const NoticePeriodModal: React.FC<NoticePeriodModalProps> = ({
  isOpen,
  onClose,
  noticeData,
  onStatusChanged,
}) => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [showCancelConfirmModal, setShowCancelConfirmModal] = useState(false);

  // Form fields
  const [reason, setReason] = useState('Job relocation');
  const [vacateOn, setVacateOn] = useState('');
  const [remarks, setRemarks] = useState('');

  const isUnderNotice = Boolean(noticeData && (noticeData.status === 'UNDER_NOTICE' || noticeData.noticeRaisedOn));
  const noticeDays = Number(noticeData?.noticePeriodDays || noticeData?.roomTenant?.noticePeriodDays) || 30;
  const minVacateDate = getKolkataTodayYYYYMMDD(noticeDays);

  useEffect(() => {
    if (isOpen) {
      setError(null);
      setSuccessMsg(null);
      // Default vacate date: noticeDays from today in Asia/Kolkata
      setVacateOn(minVacateDate);
    }
  }, [isOpen, minVacateDate]);

  if (!isOpen) return null;

  const handleRaiseNotice = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!vacateOn) {
      setError('Please select your expected vacate date.');
      return;
    }
    if (vacateOn < minVacateDate) {
      setError(`Expected vacate date must be at least ${noticeDays} days in advance (${formatDateToDDMMYYYY(minVacateDate)}).`);
      return;
    }

    setLoading(true);

    try {
      await tenantService.raiseNotice({
        reason,
        vacateOn,
        remarks,
      });
      setSuccessMsg('Notice period successfully submitted to your PG owner.');
      setTimeout(() => {
        onStatusChanged?.();
        onClose();
      }, 2000);
    } catch (err: any) {
      const msg = err.response?.data?.message || 'Failed to raise notice period. Please check requirements.';
      setError(Array.isArray(msg) ? msg[0] : msg);
    } finally {
      setLoading(false);
    }
  };

  const handleCancelNotice = async () => {
    setError(null);
    setLoading(true);
    try {
      await tenantService.cancelNotice();
      setShowCancelConfirmModal(false);
      setSuccessMsg('Notice period has been cancelled. Your stay status is ACTIVE.');
      setTimeout(() => {
        onStatusChanged?.();
        onClose();
      }, 1500);
    } catch (err: any) {
      const msg = err.response?.data?.message || 'Failed to cancel notice.';
      setError(Array.isArray(msg) ? msg[0] : msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
    <BottomSheet
      open={isOpen}
      onClose={onClose}
      title="Notice Period Manager"
      subtitle="Move-out Request & Vacate Date"
      icon={
        <div className="h-8 w-8 rounded-xl bg-amber-50 dark:bg-amber-950/40 flex items-center justify-center text-amber-700 font-bold shrink-0">
          <FileText className="h-4 w-4" />
        </div>
      }
    >
        {/* Content */}
        <div className="space-y-4">
          {error && (
            <div className="flex items-center gap-2 rounded-xl bg-red-50 dark:bg-red-950/40 p-3 text-xs text-red-700 border border-red-200">
              <XCircle className="h-4 w-4 flex-shrink-0 text-red-500" />
              <span>{error}</span>
            </div>
          )}

          {successMsg && (
            <div className="flex items-center gap-2 rounded-xl bg-teal-50 dark:bg-teal-950/50 p-3 text-xs text-teal-800 dark:text-teal-200 border border-teal-200">
              <CheckCircle2 className="h-4 w-4 flex-shrink-0 text-primary" />
              <span>{successMsg}</span>
            </div>
          )}

          {/* Current Status Banner */}
          <div
            className={`rounded-2xl p-4 border flex items-center justify-between ${
              isUnderNotice
                ? 'border-amber-200 bg-amber-50 dark:bg-amber-950/40 text-amber-900 dark:text-amber-200'
                : 'border-emerald-200 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-200'
            }`}
          >
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider block opacity-75">
                Current Stay Status
              </span>
              <p className="text-base font-bold">
                {isUnderNotice ? 'UNDER NOTICE' : 'ACTIVE OCCUPANCY'}
              </p>
              {isUnderNotice && (noticeData?.scheduledMoveOutDate || noticeData?.vacateOn) && (
                <p className="text-xs font-semibold mt-0.5">
                  Scheduled Move-Out: {formatDateToDDMMYYYY(noticeData.scheduledMoveOutDate || noticeData.vacateOn)}
                </p>
              )}
            </div>

            <span
              className={`rounded-full px-3 py-1 text-xs font-bold ${
                isUnderNotice ? 'bg-amber-200 text-amber-800 dark:text-amber-200' : 'bg-emerald-200 text-emerald-800 dark:text-emerald-200'
              }`}
            >
              {isUnderNotice ? 'Moving Out' : 'Active'}
            </span>
          </div>

          {/* Policy Info */}
          <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-2)] p-3 text-xs text-[var(--muted)] space-y-1">
            <p className="font-semibold text-[var(--text)]">Notice Period Policy:</p>
            <p>• Minimum {noticeDays} days mandatory notice before vacating bed.</p>
            <p>• Security deposit will be refunded after room inspection and electricity settlement.</p>
          </div>

          {/* ACTIONS */}
          {isUnderNotice ? (
            <div className="space-y-3 pt-2">
              <p className="text-xs text-[var(--muted)]">
                Changed your mind? You can cancel your notice and continue your stay if the bed hasn't been reallocated.
              </p>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setShowCancelConfirmModal(true);
                }}
                disabled={loading}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-red-600 py-3.5 text-xs font-bold text-white shadow-md shadow-red-600/20 active:scale-95 hover:bg-red-700 disabled:opacity-50 transition-all tap-target"
              >
                {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Cancel Notice Period'}
              </button>
            </div>
          ) : (
            <form onSubmit={handleRaiseNotice} className="space-y-4 pt-1">
              <div>
                <label className="block text-xs font-semibold text-[var(--muted)] mb-1">
                  Reason for Moving Out
                </label>
                <select
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2.5 text-xs font-semibold text-[var(--text)] focus:border-primary focus:outline-none"
                >
                  <option value="Job relocation">Job / College Relocation</option>
                  <option value="Found another place">Found another accommodation</option>
                  <option value="Returning home">Returning home</option>
                  <option value="Completed internship">Completed college / internship</option>
                  <option value="Personal reasons">Personal reasons</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[var(--muted)] mb-1">
                  Expected Vacate Date (Minimum {noticeDays} days ahead)
                </label>
                <NativeDatePicker
                  value={vacateOn}
                  onChange={setVacateOn}
                  placeholder="dd/mm/yyyy"
                  min={minVacateDate}
                  required
                  className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2.5 text-xs font-semibold text-[var(--text)] focus-within:border-primary focus-within:ring-1 focus-within:ring-primary/20"
                />
                <p className="text-[10px] text-[var(--muted)] mt-1">
                  Earliest allowed checkout is {formatDateToDDMMYYYY(minVacateDate)}.
                </p>
              </div>

              <div>
                <div className="flex justify-between items-center mb-1">
                  <label className="text-xs font-semibold text-[var(--muted)]">
                    Remarks / Notes for Owner (Optional)
                  </label>
                  <span className={`text-[10px] tabular-nums font-mono ${remarks.length >= 254 ? "text-red-500 font-bold" : "text-[var(--muted)]"}`}>
                    {remarks.length}/254
                  </span>
                </div>
                <textarea
                  rows={2}
                  maxLength={254}
                  placeholder="Any specific instructions or forwarding notes..."
                  value={remarks}
                  onChange={(e) => setRemarks(e.target.value.slice(0, 254))}
                  className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3 text-xs text-[var(--text)] focus:border-primary focus:outline-none resize-none"
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-amber-600 py-3.5 text-xs font-bold text-white shadow-md shadow-amber-600/20 active:scale-95 hover:bg-amber-700 disabled:opacity-50 transition-all tap-target"
              >
                {loading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Submitting Notice...
                  </>
                ) : (
                  'Raise Notice Period'
                )}
              </button>
            </form>
          )}
        </div>
    </BottomSheet>

      {/* Confirmation Dialog (TW-18) */}
      <BottomSheet
        open={showCancelConfirmModal}
        onClose={() => { if (!loading) setShowCancelConfirmModal(false); }}
        title="Cancel Notice Request?"
        subtitle="Your move-out request will be cancelled and your stay will continue."
        icon={
          <div className="h-9 w-9 rounded-2xl bg-amber-100 dark:bg-amber-950/50 flex items-center justify-center text-amber-700 font-bold shrink-0">
            <FileText className="h-4 w-4" />
          </div>
        }
      >
            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowCancelConfirmModal(false)}
                disabled={loading}
                className="flex-1 rounded-xl border border-[var(--border)] py-2.5 text-xs font-bold text-[var(--text-2)] disabled:opacity-50"
              >
                Keep Notice
              </button>
              <button
                type="button"
                onClick={handleCancelNotice}
                disabled={loading}
                className="flex-1 flex items-center justify-center gap-1.5 rounded-xl bg-red-600 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-red-700 disabled:opacity-50"
              >
                {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
                <span>Yes, Cancel</span>
              </button>
            </div>
      </BottomSheet>
    </>
  );
};
