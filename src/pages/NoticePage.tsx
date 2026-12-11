import React, { useState, useEffect } from 'react';
import { BottomSheet } from '../components/shared/UiKit';
import {
  Calendar,
  ArrowLeft,
  AlertCircle,
  CheckCircle2,
  Clock,
  Loader2,
  PackageCheck,
  ShieldAlert,
  ThumbsUp,
  MessageSquare,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { tenantService } from '../services/tenantService';
import { inventoryService, type TenantCheckoutSummary } from '../services/inventoryService';
import { useAuth } from '../context/AuthContext';
import { PullToRefresh } from '../components/common/PullToRefresh';
import { NativeDatePicker } from '../components/common/NativeDatePicker';
import { formatDateToDDMMYYYY, getKolkataTodayYYYYMMDD } from '../utils/dateUtils';
import { toast, toastError } from '../components/ui/use-toast';

export const NoticePage: React.FC = () => {
  const navigate = useNavigate();
  const { propertyDetails, checkTenancy } = useAuth();

  const [noticeData, setNoticeData] = useState<any>(null);
  const [reason, setReason] = useState('');
  const [remarks, setRemarks] = useState('');
  const [vacateDate, setVacateDate] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [msg, setMsg] = useState('');

  // Checkout Inventory State
  const [checkoutSummary, setCheckoutSummary] = useState<TenantCheckoutSummary | null>(null);
  const [disputeModalOpen, setDisputeModalOpen] = useState(false);
  const [disputeText, setDisputeText] = useState('');
  const [acknowledging, setAcknowledging] = useState(false);
  const [showCancelConfirmModal, setShowCancelConfirmModal] = useState(false);

  const loadNotice = async () => {
    try {
      const data = await tenantService.getNoticePeriod();
      setNoticeData(data);
    } catch {
      // Graceful fallback
    }

    const tenantId = propertyDetails?.roomTenant?.id || propertyDetails?.tenant?.id || '';
    if (tenantId) {
      inventoryService
        .getCheckoutSummary(tenantId)
        .then((summary) => setCheckoutSummary(summary))
        .catch(() => {});
    }
  };

  const handleAgree = async () => {
    const tenantId = propertyDetails?.roomTenant?.id || propertyDetails?.tenant?.id || '';
    if (!tenantId) return;
    setAcknowledging(true);
    try {
      await inventoryService.acknowledgeCheckout(tenantId, { agree: true });
      const updated = await inventoryService.getCheckoutSummary(tenantId);
      setCheckoutSummary(updated);
      setMsg('You have successfully agreed to the checkout inventory inspection & deposit settlement.');
      toast({
        title: 'Agreement Submitted',
        description: 'You agreed to the checkout inspection & deposit settlement.',
        variant: 'success',
      });
    } catch (err: any) {
      toastError(err, 'Failed to submit agreement.');
    } finally {
      setAcknowledging(false);
    }
  };

  const handleDispute = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!disputeText.trim()) return;
    const tenantId = propertyDetails?.roomTenant?.id || propertyDetails?.tenant?.id || '';
    if (!tenantId) return;
    setAcknowledging(true);
    try {
      await inventoryService.acknowledgeCheckout(tenantId, {
        agree: false,
        disputeNote: disputeText.trim(),
      });
      const updated = await inventoryService.getCheckoutSummary(tenantId);
      setCheckoutSummary(updated);
      setDisputeModalOpen(false);
      setDisputeText('');
      setMsg('Dispute note submitted. The owner has been notified in-app.');
      toast({
        title: 'Dispute Submitted',
        description: 'Dispute note submitted. The owner has been notified.',
        variant: 'info',
      });
    } catch (err: any) {
      toastError(err, 'Failed to submit dispute.');
    } finally {
      setAcknowledging(false);
    }
  };

  useEffect(() => {
    loadNotice();
  }, []);

  const noticeDays = Number(propertyDetails?.roomTenant?.noticePeriodDays) || 30;
  const minVacateDate = getKolkataTodayYYYYMMDD(noticeDays);

  const handleRaiseNotice = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!vacateDate) {
      toast({
        title: 'Vacate Date Required',
        description: 'Please select expected vacate date.',
        variant: 'warning',
      });
      return;
    }
    if (vacateDate < minVacateDate) {
      toast({
        title: 'Invalid Vacate Date',
        description: `Expected vacate date must be at least ${noticeDays} days in advance (${formatDateToDDMMYYYY(minVacateDate)}).`,
        variant: 'warning',
      });
      return;
    }

    setSubmitting(true);
    try {
      await tenantService.raiseNotice({
        reason,
        vacateOn: vacateDate,
        remarks,
      });
      setMsg('Notice request submitted successfully.');
      toast({
        title: 'Notice Submitted',
        description: 'Notice request submitted successfully.',
        variant: 'success',
      });
      loadNotice();
      checkTenancy();
    } catch (err: any) {
      toastError(err, 'Failed to submit notice.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancelNotice = async () => {
    setSubmitting(true);
    try {
      await tenantService.cancelNotice();
      setMsg('Notice request cancelled successfully. Your stay is now active.');
      toast({
        title: 'Notice Cancelled',
        description: 'Notice request cancelled successfully. Your stay is active.',
        variant: 'success',
      });
      setShowCancelConfirmModal(false);
      loadNotice();
      checkTenancy();
    } catch (err: any) {
      toastError(err, 'Failed to cancel notice.');
    } finally {
      setSubmitting(false);
    }
  };

  const isUnderNotice = Boolean(
    noticeData?.isUnderNotice ||
    noticeData?.notice?.isOnNotice ||
    propertyDetails?.roomTenant?.status === 'UNDER_NOTICE' ||
    propertyDetails?.roomTenant?.isOnNotice
  );

  const noticeStartedDate =
    noticeData?.notice?.noticeStartedAt ||
    propertyDetails?.roomTenant?.noticeStartedAt ||
    propertyDetails?.roomTenant?.startDate;

  const vacateDateVal =
    noticeData?.notice?.vacateOn ||
    propertyDetails?.roomTenant?.vacateOn;

  const daysLeft =
    noticeData?.notice?.daysUntilVacate != null
      ? noticeData.notice.daysUntilVacate
      : vacateDateVal
      ? Math.ceil((new Date(vacateDateVal).getTime() - new Date().setHours(0, 0, 0, 0)) / (1000 * 60 * 60 * 24))
      : null;

  return (
    <div className="space-y-4 pt-1 pb-6 animate-fade-in">
      <div className="page-toolbar flex flex-wrap items-center justify-between gap-2">
        <button
          onClick={() => navigate(-1)}
          className="page-back flex items-center gap-1.5 text-xs font-semibold text-[var(--muted)] hover:text-brandText tap-target"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back</span>
        </button>

        <span className="rounded-full bg-teal-50 dark:bg-teal-950/50 px-3 py-1 text-xs font-bold text-primary">
          {noticeDays}-Day Policy
        </span>
      </div>

      <PullToRefresh onRefresh={loadNotice} className="space-y-4">

      {msg && (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 dark:bg-emerald-950/40 p-3.5 text-xs font-semibold text-emerald-800 dark:text-emerald-200 flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 flex-shrink-0 text-emerald-600" />
          <span>{msg}</span>
        </div>
      )}

      {isUnderNotice ? (
        <>
          {/* Active Notice Status Card */}
          <div className="rounded-2xl border border-amber-200 bg-amber-50 dark:bg-amber-950/40 p-5 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-amber-900 dark:text-amber-200 font-bold text-sm">
              <Clock className="h-5 w-5 text-amber-600" />
              <span>Active Move-Out Notice</span>
            </div>
            <span className="rounded-full bg-amber-100 dark:bg-amber-950/60 px-2.5 py-0.5 text-[11px] font-bold text-amber-800 dark:text-amber-200">
              Under Notice
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2 text-xs bg-white/90 p-3 rounded-xl border border-amber-200/60">
            <div>
              <span className="text-[10px] text-[var(--muted)] block font-semibold">NOTICE SERVED</span>
              <span className="font-bold text-[var(--text)]">
                {noticeStartedDate ? formatDateToDDMMYYYY(noticeStartedDate) : 'Recently'}
              </span>
            </div>
            <div>
              <span className="text-[10px] text-[var(--muted)] block font-semibold">SCHEDULED VACATE</span>
              <span className="font-bold text-amber-900 dark:text-amber-200 underline">
                {vacateDateVal ? formatDateToDDMMYYYY(vacateDateVal) : 'Scheduled'}
              </span>
            </div>
          </div>

          {daysLeft != null && (
            <p className="text-xs font-semibold text-amber-800 dark:text-amber-200">
              ⏳ {daysLeft > 0 ? `${daysLeft} days remaining until move-out` : daysLeft === 0 ? 'Vacating today' : 'Notice period completed'}
            </p>
          )}

          <p className="text-xs text-amber-900/90 leading-relaxed">
            Your checkout notice has been registered with the property manager. Please coordinate with the owner for room inspection, key handover, and security deposit settlement.
          </p>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setShowCancelConfirmModal(true);
            }}
            disabled={submitting}
            className="w-full flex items-center justify-center gap-1.5 rounded-xl border border-amber-300 bg-[var(--surface)] py-2.5 text-xs font-bold text-amber-800 dark:text-amber-200 hover:bg-amber-100/50 disabled:opacity-50"
          >
            {submitting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
            <span>Cancel Notice Request</span>
          </button>
        </div>

        {/* CHECKOUT INVENTORY INSPECTION & SETTLEMENT CARD */}
        {checkoutSummary && (
          <div className="rounded-2xl border border-teal-200 bg-[var(--surface)] p-5 shadow-sm space-y-4">
            <div className="flex items-center justify-between border-b border-[var(--border)] pb-3">
              <div className="flex items-center gap-2">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-50 dark:bg-teal-950/50 text-teal-700">
                  <PackageCheck className="h-5 w-5" />
                </div>
                <div>
                  <h4 className="text-sm font-bold text-[var(--text)]">Checkout Inspection & Deductions</h4>
                  <p className="text-[11px] text-[var(--muted)]">
                    Inspected on {checkoutSummary.inspectedAt || 'Recent Inspection'}
                  </p>
                </div>
              </div>

              {checkoutSummary.status === 'agreed' ? (
                <span className="rounded-full bg-emerald-100 dark:bg-emerald-950/60 px-2.5 py-1 text-[11px] font-bold text-emerald-800 dark:text-emerald-200 flex items-center gap-1">
                  <CheckCircle2 className="h-3.5 w-3.5" /> Agreed
                </span>
              ) : checkoutSummary.status === 'disputed' ? (
                <span className="rounded-full bg-amber-100 dark:bg-amber-950/60 px-2.5 py-1 text-[11px] font-bold text-amber-800 dark:text-amber-200 flex items-center gap-1">
                  <ShieldAlert className="h-3.5 w-3.5" /> Disputed
                </span>
              ) : (
                <span className="rounded-full bg-blue-100 dark:bg-blue-950/60 px-2.5 py-1 text-[11px] font-bold text-blue-800 dark:text-blue-200">
                  Pending Review
                </span>
              )}
            </div>

            {/* Checklist Items */}
            <div className="space-y-2">
              <span className="text-[11px] font-bold text-[var(--text-2)] uppercase tracking-wider block">
                Inspected Items ({checkoutSummary.items.length})
              </span>
              <div className="divide-y divide-gray-100 border border-[var(--border)] rounded-xl overflow-hidden bg-[var(--surface-2)] text-xs">
                {checkoutSummary.items.map((item, idx) => (
                  <div key={idx} className="p-2.5 px-3 flex items-center justify-between">
                    <div>
                      <span className="font-semibold text-[var(--text)] block">{item.name}</span>
                      {item.note && <p className="text-[10px] text-rose-600 mt-0.5">{item.note}</p>}
                    </div>

                    <div className="flex items-center gap-2">
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full capitalize ${
                          item.status === 'ok'
                            ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-200'
                            : item.status === 'damaged'
                            ? 'bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-200'
                            : item.status === 'missing'
                            ? 'bg-rose-100 dark:bg-rose-950/60 text-rose-800 dark:text-rose-200'
                            : 'bg-gray-100 dark:bg-[#1E293B] text-[var(--text-2)]'
                        }`}
                      >
                        {item.status}
                      </span>
                      {item.deductionInr > 0 && (
                        <span className="font-bold text-rose-600 text-xs">
                          -₹{item.deductionInr}
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Settlement Totals Card */}
            <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-2)] p-3.5 space-y-2 text-xs">
              <div className="flex justify-between items-center text-[var(--text-2)]">
                <span>Security Deposit Held:</span>
                <span className="font-bold text-[var(--text)]">
                  ₹{checkoutSummary.securityDeposit.toLocaleString('en-IN')}
                </span>
              </div>
              {checkoutSummary.pendingRentDues > 0 && (
                <div className="flex justify-between items-center text-[var(--text-2)]">
                  <span>Pending Dues:</span>
                  <span className="font-bold text-rose-600">
                    -₹{checkoutSummary.pendingRentDues.toLocaleString('en-IN')}
                  </span>
                </div>
              )}
              {checkoutSummary.totalDeductions > 0 && (
                <div className="flex justify-between items-center text-[var(--text-2)]">
                  <span>Inventory Deductions:</span>
                  <span className="font-bold text-rose-600">
                    -₹{checkoutSummary.totalDeductions.toLocaleString('en-IN')}
                  </span>
                </div>
              )}
              <div className="pt-2 border-t border-[var(--border)] flex justify-between items-center font-bold">
                <span className="text-[var(--text)]">
                  {checkoutSummary.isBalanceDue ? 'Balance Due:' : 'Net Refund Amount:'}
                </span>
                <span
                  className={`text-sm ${
                    checkoutSummary.isBalanceDue ? 'text-rose-700' : 'text-emerald-700'
                  }`}
                >
                  ₹
                  {(checkoutSummary.isBalanceDue
                    ? checkoutSummary.balanceDueAmount
                    : checkoutSummary.refundAmount
                  ).toLocaleString('en-IN')}
                </span>
              </div>
            </div>

            {/* User Acknowledgment status or Actions */}
            {checkoutSummary.status === 'agreed' ? (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 dark:bg-emerald-950/40 p-3 text-xs text-emerald-800 dark:text-emerald-200 flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-emerald-600 flex-shrink-0" />
                <span>You have accepted the inventory inspection and final refund settlement.</span>
              </div>
            ) : checkoutSummary.status === 'disputed' ? (
              <div className="rounded-xl border border-amber-200 bg-amber-50 dark:bg-amber-950/40 p-3 text-xs text-amber-800 dark:text-amber-200 space-y-1">
                <div className="flex items-center gap-2 font-bold">
                  <ShieldAlert className="h-4 w-4 text-amber-600 flex-shrink-0" />
                  <span>Dispute Recorded</span>
                </div>
                <p className="text-[11px] text-amber-900/80">
                  Note: "{checkoutSummary.disputeNote}". The owner has received your dispute note for resolution.
                </p>
              </div>
            ) : (
              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={handleAgree}
                  disabled={acknowledging}
                  className="flex-1 flex items-center justify-center gap-1.5 rounded-xl bg-teal-700 py-3 text-xs font-bold text-white shadow-md hover:bg-teal-800 active:scale-95 transition-all disabled:opacity-50"
                >
                  {acknowledging ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <ThumbsUp className="h-3.5 w-3.5" />}
                  <span>Agree & Confirm</span>
                </button>

                <button
                  type="button"
                  onClick={() => setDisputeModalOpen(true)}
                  disabled={acknowledging}
                  className="flex-1 flex items-center justify-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 dark:bg-amber-950/40 py-3 text-xs font-bold text-amber-900 dark:text-amber-200 hover:bg-amber-100 active:scale-95 transition-all disabled:opacity-50"
                >
                  <MessageSquare className="h-3.5 w-3.5 text-amber-700" />
                  <span>Raise Dispute</span>
                </button>
              </div>
            )}
          </div>
        )}
        </>
      ) : (
        /* Raise Notice Form */
        <form onSubmit={handleRaiseNotice} className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-sm space-y-3.5">
          <div className="flex items-center gap-2 border-b border-[var(--border)] pb-2.5">
            <Calendar className="h-5 w-5 text-primary" />
            <h3 className="text-sm font-bold text-[var(--text)]">Submit Checkout Notice</h3>
          </div>

          <div>
            <label className="text-xs font-bold text-[var(--text-2)] block mb-1">
              Expected Vacate Date <span className="font-normal text-[var(--muted)]">(Min. {noticeDays} days notice)</span>
            </label>
            <NativeDatePicker
              value={vacateDate}
              onChange={setVacateDate}
              placeholder="dd/mm/yyyy"
              min={minVacateDate}
              required
              className="w-full rounded-xl border border-[var(--border)] px-3 py-2 text-xs font-medium text-[var(--text)] bg-[var(--surface)] focus-within:border-primary focus-within:ring-1 focus-within:ring-primary/20"
            />
            <p className="text-[10px] text-[var(--muted)] mt-1">
              Earliest allowed vacate date is {formatDateToDDMMYYYY(minVacateDate)} based on your PG notice rules.
            </p>
          </div>

          <div>
            <label className="text-xs font-bold text-[var(--text-2)] block mb-1">Reason for Move Out</label>
            <select
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-2)] px-3 py-2 text-xs font-medium text-[var(--text)] focus:border-primary focus:bg-white focus:outline-none"
            >
              <option value="">Select reason...</option>
              <option value="job_relocation">Job Relocation</option>
              <option value="course_completed">Course Completed / Graduated</option>
              <option value="moving_with_family">Moving with Family / Friends</option>
              <option value="rent_budget">Rent / Budget considerations</option>
              <option value="other">Other</option>
            </select>
          </div>

          <div>
            <div className="flex justify-between items-center mb-1">
              <label className="text-xs font-bold text-[var(--text-2)]">Remarks or Feedback</label>
              <span className={`text-[10px] tabular-nums font-mono ${remarks.length >= 254 ? "text-red-500 font-bold" : "text-[var(--muted)]"}`}>
                {remarks.length}/254
              </span>
            </div>
            <textarea
              rows={3}
              maxLength={254}
              value={remarks}
              onChange={(e) => setRemarks(e.target.value.slice(0, 254))}
              placeholder="Any additional information for the property manager..."
              className="w-full rounded-xl border border-[var(--border)] p-2.5 text-xs font-medium text-[var(--text)] focus:border-primary focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full flex items-center justify-center gap-1.5 rounded-xl bg-primary py-2.5 text-xs font-bold text-white shadow-sm hover:bg-primary-dark disabled:opacity-50"
          >
            {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            <span>{submitting ? 'Submitting...' : 'Submit 30-Day Notice'}</span>
          </button>
        </form>
      )}

      {/* Policy Details */}
      <div className="rounded-2xl bg-[var(--surface-2)] p-4 border border-[var(--border)] space-y-2 text-xs text-[var(--text-2)]">
        <h4 className="font-bold text-[var(--text)] flex items-center gap-1.5">
          <AlertCircle className="h-4 w-4 text-primary" />
          Notice Period Policy
        </h4>
        <ul className="list-disc list-inside space-y-1 text-[11px] text-[var(--muted)]">
          <li>As per standard PG agreement, minimum 30 days notice is mandatory.</li>
          <li>Security deposit is calculated against room inspection and refunded after handover.</li>
        </ul>
      </div>

      {/* Raise Dispute Modal */}
      <BottomSheet
        open={disputeModalOpen}
        onClose={() => setDisputeModalOpen(false)}
        title="Dispute Inspection Item"
        subtitle="Describe your clarification for the owner"
      >
            <p className="text-xs text-[var(--text-2)] leading-relaxed">
              If an item was marked damaged or missing incorrectly, describe your clarification below. The owner will be notified to review the deduction before closing settlement.
            </p>

            <form onSubmit={handleDispute} className="space-y-3">
              <div>
                <div className="flex justify-between items-center mb-1">
                  <label className="text-xs font-bold text-[var(--text-2)]">Clarification Details</label>
                  <span className={`text-[10px] tabular-nums font-mono ${disputeText.length >= 254 ? "text-red-500 font-bold" : "text-[var(--muted)]"}`}>
                    {disputeText.length}/254
                  </span>
                </div>
                <textarea
                  rows={3}
                  maxLength={254}
                  placeholder="e.g. The almirah key was already bent when I moved in, please check move-in photos."
                  value={disputeText}
                  onChange={(e) => setDisputeText(e.target.value.slice(0, 254))}
                  className="w-full rounded-2xl border border-[var(--border)] bg-[var(--surface)] text-[var(--text)] p-3 text-xs focus:border-teal-600 focus:outline-none"
                  required
                />
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setDisputeModalOpen(false)}
                  className="flex-1 rounded-xl border border-[var(--border)] py-2.5 text-xs font-semibold text-[var(--text-2)]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={acknowledging || !disputeText.trim()}
                  className="flex-1 rounded-xl bg-amber-600 py-2.5 text-xs font-bold text-white hover:bg-amber-700 disabled:opacity-50"
                >
                  {acknowledging ? 'Submitting...' : 'Submit Note'}
                </button>
              </div>
            </form>
      </BottomSheet>
      {/* Notice Cancel Confirmation Dialog (TW-18) */}
      <BottomSheet
        open={showCancelConfirmModal}
        onClose={() => { if (!submitting) setShowCancelConfirmModal(false); }}
        title="Cancel Notice Request?"
        subtitle="Your active PG stay will continue normally."
      >
            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowCancelConfirmModal(false)}
                disabled={submitting}
                className="flex-1 rounded-xl border border-[var(--border)] py-2.5 text-xs font-bold text-[var(--text-2)] disabled:opacity-50"
              >
                Keep Notice
              </button>
              <button
                type="button"
                onClick={handleCancelNotice}
                disabled={submitting}
                className="flex-1 flex items-center justify-center gap-1.5 rounded-xl bg-amber-600 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-amber-700 disabled:opacity-50"
              >
                {submitting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
                <span>Yes, Cancel</span>
              </button>
            </div>
      </BottomSheet>
      </PullToRefresh>
    </div>
  );
};
