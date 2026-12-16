import React, { useState, useEffect } from 'react';
import {
  Clock,
  CreditCard,
  ShieldCheck,
  Home,
  Zap,
  Tag,
  Receipt,
  Download,
  FileText,
  Check,
  XCircle,
  AlertCircle,
} from 'lucide-react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { tenantService, type RentCollectionDetails, type OtherDueItem } from '../services/tenantService';
import { RentPaymentModal } from '../components/my-pg/RentPaymentModal';
import { PullToRefresh } from '../components/common/PullToRefresh';
import { formatDueDateLabel } from '../utils/dateUtils';
import { toast, toastError } from '../components/ui/use-toast';
import {
  classifyPaymentStatus,
  formatPaymentStatusLabel,
  resolveTransactionModeLabel,
} from '../lib/paymentDisplay';

type CategoryTab = 'all' | 'rent' | 'deposit' | 'utilities' | 'other';

export const PaymentsPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { isAuthenticated, isLinkedTenant, propertyDetails, checkTenancy, isCheckingTenancy } = useAuth();

  const [dues, setDues] = useState<RentCollectionDetails | null>(null);
  const [transactions, setTransactions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [showPayModal, setShowPayModal] = useState(false);
  const [modalInitialItem, setModalInitialItem] = useState<'all' | 'rent' | 'security' | 'dues'>('all');
  const [modalPreselectedDueId, setModalPreselectedDueId] = useState<string | null>(null);
  const [selectedCategoryTab, setSelectedCategoryTab] = useState<CategoryTab>('all');
  const [downloadingReceiptId, setDownloadingReceiptId] = useState<string | null>(null);
  const [historyLoadError, setHistoryLoadError] = useState(false);

  const loadPaymentData = async () => {
    setLoading(true);
    setLoadError(null);
    setHistoryLoadError(false);
    try {
      if (isAuthenticated && isLinkedTenant) {
        const [duesRes, historyRes] = await Promise.allSettled([
          tenantService.getRentDues(),
          tenantService.getRentHistory(1, 20),
        ]);

        if (duesRes.status === 'fulfilled' && duesRes.value) {
          setDues(duesRes.value);
        } else if (duesRes.status === 'rejected') {
          setLoadError("We couldn't refresh your dues right now.");
        }

        if (historyRes.status === 'fulfilled' && historyRes.value) {
          const txList =
            historyRes.value.transactions ||
            historyRes.value.history ||
            (Array.isArray(historyRes.value) ? historyRes.value : []);
          setTransactions(txList);
        } else if (historyRes.status === 'rejected') {
          setHistoryLoadError(true);
        }
      }
    } catch (err) {
      console.error('Failed to load payment data:', err);
      setLoadError("We couldn't refresh your dues right now.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPaymentData();
  }, [isAuthenticated, isLinkedTenant]);

  const [alreadyPaidNotice, setAlreadyPaidNotice] = useState(false);

  useEffect(() => {
    const dueParam = searchParams.get('due');
    const isAlreadyPaid = searchParams.get('alreadyPaid') === '1';
    if (isAlreadyPaid) {
      setAlreadyPaidNotice(true);
    } else if (dueParam && !loading && dues) {
      setModalInitialItem('rent');
      setModalPreselectedDueId(dueParam);
      setShowPayModal(true);
    }
  }, [searchParams, loading, dues]);

  // Standard Monthly Rent
  const monthlyRent = Number(
    dues?.lineItems?.rent?.amount ??
    propertyDetails?.roomTenant?.rentAmount ??
    (propertyDetails?.roomTenant as any)?.monthlyRent ??
    propertyDetails?.room?.monthlyRent ??
    0
  );

  const isRentPaid = Boolean(
    dues?.lineItems?.rent?.isPaid ||
    (dues?.summary?.rentDue === 0 && (dues?.summary?.amountPaid ?? 0) > 0)
  );

  // Security Deposit
  const securityDepositAmount = Number(
    dues?.lineItems?.securityDeposit?.amount ??
    propertyDetails?.roomTenant?.securityDeposit ??
    (propertyDetails?.roomTenant as any)?.depositAmount ??
    propertyDetails?.room?.securityDeposit ??
    dues?.breakdown?.securityDeposit ??
    0
  );

  const isSecurityPaid = Boolean(
    dues?.lineItems?.securityDeposit?.isPaid ||
    (propertyDetails?.roomTenant as any)?.securityDepositPaid ||
    (propertyDetails?.roomTenant as any)?.isSecurityDepositPaid ||
    (propertyDetails?.roomTenant as any)?.depositPaid
  );

  // Miscellaneous and Other Dues
  const otherDuesList: OtherDueItem[] = dues?.lineItems?.miscellaneous?.otherDues || [];

  const rawBalanceDue = dues?.summary?.balanceDue !== undefined
    ? Number(dues.summary.balanceDue)
    : dues?.summary?.totalPayable !== undefined
    ? Number(dues.summary.totalPayable)
    : dues?.payable !== undefined
    ? Number(dues.payable)
    : Number(dues?.totalPayable || 0);

  const itemizedPendingTotal =
    (!isRentPaid ? monthlyRent : 0) +
    (!isSecurityPaid ? securityDepositAmount : 0) +
    otherDuesList
      .filter((d) => !d.isPaid)
      .reduce((sum, d) => sum + Number(d.balance ?? d.amount ?? 0), 0);

  const balanceDue = Math.max(rawBalanceDue, itemizedPendingTotal);
  const paidThisMonth = Number(dues?.summary?.amountPaid ?? 0);

  const populatedCategoryCount = [
    monthlyRent > 0,
    securityDepositAmount > 0,
    otherDuesList.length > 0,
  ].filter(Boolean).length;
  const showCategoryTabs = populatedCategoryCount > 1;

  const modalDues = dues ?? ({
    period: { label: 'Current Stay' },
    lineItems: {
      rent: { amount: monthlyRent, isPaid: isRentPaid },
      securityDeposit: { amount: securityDepositAmount, isPaid: isSecurityPaid },
      miscellaneous: { otherDues: otherDuesList, amount: 0 },
    },
    summary: { balanceDue },
  } as any);

  const duesStatus = (dues?.status || (balanceDue > 0 ? 'DUE' : 'PAID')).toUpperCase();
  const nextDueDateVal = (dues as any)?.nextDueDate;
  const rentDueDay = (propertyDetails as any)?.room?.rentDueDate ?? (propertyDetails as any)?.stay?.rentDueDate ?? null;
  const dueLabel = formatDueDateLabel(nextDueDateVal, {
    isPaid: balanceDue <= 0,
    rentDueDay,
  });

  const openPaymentForItem = (item: 'all' | 'rent' | 'security' | 'dues', dueId?: string) => {
    setModalInitialItem(item);
    setModalPreselectedDueId(dueId || null);
    setShowPayModal(true);
  };

  const handleDownloadReceipt = async (tx: any) => {
    const id = tx.id;
    if (!id) return;
    setDownloadingReceiptId(id);
    try {
      if (tx.receiptUrl) {
        window.open(tx.receiptUrl, '_blank', 'noopener');
        return;
      }
      const receipt = await tenantService.getPaymentReceipt(id);
      if (receipt?.receiptUrl || receipt?.url) {
        window.open(receipt.receiptUrl || receipt.url, '_blank', 'noopener');
      } else {
        toast({
          title: 'Receipt Verified',
          description: `Receipt #${receipt?.receiptNumber || tx.receiptNumber || id.slice(0, 8)} is verified.`,
          variant: 'success',
        });
      }
    } catch (err: any) {
      toastError(err, 'Could not download receipt at this time.');
    } finally {
      setDownloadingReceiptId(null);
    }
  };

  if (!isAuthenticated) {
    return (
      <div className="pt-12 pb-16 text-center space-y-4 animate-fade-in">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-3xl bg-teal-50 dark:bg-teal-950/50 text-[#008080] shadow-sm">
          <CreditCard className="h-7 w-7" />
        </div>
        <div>
          <h2 className="text-base font-bold text-[var(--text)]">Sign In to View Payments</h2>
          <p className="text-xs text-[var(--muted)] mt-1 max-w-xs mx-auto">
            Please log in with your phone to view rent dues, pay online, and download receipts.
          </p>
        </div>
        <button
          onClick={() => navigate('/login')}
          className="rounded-xl bg-[#008080] px-6 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-[#006666]"
        >
          Sign In
        </button>
      </div>
    );
  }

  if (!isLinkedTenant) {
    return (
      <div className="pt-12 pb-16 text-center space-y-4 animate-fade-in">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-3xl bg-teal-50 dark:bg-teal-950/50 text-[#008080] shadow-sm">
          <CreditCard className="h-7 w-7" />
        </div>
        <div>
          <h2 className="text-base font-bold text-[var(--text)]">No Active PG Stay Linked</h2>
          <p className="text-xs text-[var(--muted)] mt-1 max-w-xs mx-auto leading-relaxed">
            Your monthly rent dues and receipts will appear here once your PG manager adds your phone number.
          </p>
        </div>
        <div className="flex gap-2 justify-center max-w-xs mx-auto pt-2">
          <button
            onClick={() => checkTenancy()}
            disabled={isCheckingTenancy}
            className="flex-1 rounded-xl border border-teal-200 bg-[var(--surface)] py-2.5 text-xs font-bold text-[#008080] shadow-sm hover:bg-teal-50"
          >
            {isCheckingTenancy ? 'Syncing...' : 'Sync Status'}
          </button>
          <button
            onClick={() => navigate('/search')}
            className="flex-1 rounded-xl bg-[#008080] py-2.5 text-xs font-bold text-white shadow-sm hover:bg-[#006666]"
          >
            Find PGs
          </button>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="space-y-4 pt-1 pb-8 animate-fade-in">
        <div className="h-44 rounded-3xl bg-slate-200/70 animate-pulse" />
        <div className="h-40 rounded-2xl bg-slate-200/70 animate-pulse" />
        <div className="h-56 rounded-2xl bg-slate-200/70 animate-pulse" />
      </div>
    );
  }

  return (
    <PullToRefresh onRefresh={loadPaymentData} className="space-y-5 pt-1 pb-8 animate-fade-in">
      {alreadyPaidNotice && (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 dark:bg-emerald-950/40 p-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-xl bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 flex items-center justify-center shrink-0">
              <Check className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xs font-bold text-emerald-950">This rent is already paid</p>
              <p className="text-[11px] text-emerald-700">Your payment has been recorded. You can view your receipt below.</p>
            </div>
          </div>
          {transactions[0]?.id && (
            <button
              type="button"
              onClick={() => navigate('/payments/history')}
              className="rounded-xl bg-emerald-700 px-3 py-1.5 text-[11px] font-bold text-white shrink-0 hover:bg-emerald-800"
            >
              View Receipt
            </button>
          )}
        </div>
      )}
      {/* Payment Modal */}
      <RentPaymentModal
        isOpen={showPayModal}
        onClose={() => setShowPayModal(false)}
        dues={modalDues}
        initialItem={modalInitialItem}
        securityDepositAmount={securityDepositAmount}
        isSecurityPaid={isSecurityPaid}
        preselectedDueId={modalPreselectedDueId}
        onPaymentSuccess={() => {
          loadPaymentData();
        }}
      />

      {/* ==================================================================== */}
      {/* 1. OUTSTANDING BALANCE SUMMARY (T5)                                   */}
      {/* ==================================================================== */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#006666] via-[#004d4d] to-[#003333] p-6 text-white shadow-xl shadow-teal-900/15">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="rounded-full bg-white/20 px-2.5 py-0.5 text-[10px] font-bold tracking-wide uppercase">
                {dues?.period?.label || 'Current Cycle'}
              </span>
              <span className="text-xs text-teal-100/90 truncate max-w-[200px]">
                {propertyDetails?.property?.name || 'Active Stay'}
              </span>
            </div>

            <span className="text-xs font-medium text-teal-100/80 block pt-1">
              Outstanding Balance
            </span>
            <h2 className="text-3xl sm:text-4xl font-black tracking-tight text-white tabular-nums">
              ₹{balanceDue.toLocaleString('en-IN')}
            </h2>

            <p
              className={`text-sm font-semibold flex items-center gap-1.5 pt-0.5 ${
                dueLabel.isOverdue ? 'text-rose-200' : 'text-teal-100/90'
              }`}
            >
              <Clock className={`h-3.5 w-3.5 shrink-0 ${dueLabel.isOverdue ? 'text-rose-200' : 'text-teal-300'}`} />
              <span>{dueLabel.text}</span>
              {balanceDue === 0 && <span className="text-emerald-300 font-bold ml-1">· All Clear ✓</span>}
            </p>
          </div>

          <button
            type="button"
            onClick={() => openPaymentForItem('all')}
            className="flex items-center justify-center gap-2 rounded-2xl bg-[var(--surface)] px-6 py-3.5 text-xs font-black text-[#008080] shadow-lg hover:bg-teal-50 active:scale-95 transition-all shrink-0 cursor-pointer"
          >
            <CreditCard className="h-4 w-4 text-[#008080]" />
            <span>{balanceDue > 0 ? `Pay All (₹${balanceDue.toLocaleString('en-IN')})` : 'Advance Payment'}</span>
          </button>
        </div>
      </div>

      <p className="px-1 text-[11px] text-[var(--muted)]">
        Rent is paid to your PG Owner. PG Ease does not hold your money.{' '}
        <a
          href="https://pgease.com/refund-policy/tenants"
          target="_blank"
          rel="noreferrer"
          className="font-semibold text-[#008080] underline"
        >
          Refund Policy
        </a>
      </p>

      {loadError && (
        <div className="rounded-2xl border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 p-3.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs text-rose-800 dark:text-rose-200 font-medium">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{loadError}</span>
          </div>
          <button
            type="button"
            onClick={loadPaymentData}
            className="text-xs font-bold text-[#008080] dark:text-[#2DD4BF] hover:underline shrink-0"
          >
            Retry
          </button>
        </div>
      )}

      {/* Compact Pending / Paid This Month Tiles */}
      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-3.5 shadow-xs">
          <span className="text-[11px] font-semibold text-[var(--muted)] block">Pending</span>
          <p className="text-lg sm:text-xl font-black text-amber-700 dark:text-amber-300 tabular-nums mt-0.5">
            ₹{balanceDue.toLocaleString('en-IN')}
          </p>
        </div>
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-3.5 shadow-xs">
          <span className="text-[11px] font-semibold text-[var(--muted)] block">Paid this month</span>
          <p className="text-lg sm:text-xl font-black text-emerald-700 dark:text-emerald-300 tabular-nums mt-0.5">
            ₹{paidThisMonth.toLocaleString('en-IN')}
          </p>
        </div>
      </div>

      {/* ==================================================================== */}
      {/* 2. ITEMISED DUES LIST (T5: Rent, Electricity, Maint, Deposit)        */}
      {/* ==================================================================== */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between px-1">
          <h3 className="text-xs font-bold text-[var(--text)] uppercase tracking-wider flex items-center gap-1.5">
            <Receipt className="h-4 w-4 text-[#008080]" />
            <span>Itemised Dues</span>
          </h3>
          <span
            className={`text-xs font-semibold ${
              dueLabel.isOverdue ? 'text-rose-600 dark:text-rose-400' : 'text-[var(--muted)]'
            }`}
          >
            {dueLabel.text}
          </span>
        </div>

        <div className="overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)] shadow-sm divide-y divide-gray-100">
          {/* 1. Monthly Room Rent */}
          <div className="flex items-center justify-between p-4 hover:bg-slate-50/50 transition-colors">
            <div className="flex items-center gap-3 min-w-0 pr-2">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-50 dark:bg-teal-950/50 text-[#008080]">
                <Home className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <p className="text-xs sm:text-sm font-bold text-[var(--text)] truncate">Room Rent</p>
                <p className="text-[11px] text-[var(--muted)] truncate">Monthly accommodation charges</p>
              </div>
            </div>

            <div className="flex items-center gap-3 shrink-0">
              <div className="text-right">
                <span className="block text-sm sm:text-base font-black text-[var(--text)] tabular-nums">
                  ₹{monthlyRent.toLocaleString('en-IN')}
                </span>
                <span
                  className={`inline-block rounded-full px-2 py-0.5 text-[9px] font-bold ${
                    isRentPaid
                      ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-200'
                      : balanceDue > 0 && duesStatus === 'OVERDUE'
                      ? 'bg-red-100 dark:bg-red-950/60 text-red-800 dark:text-red-200'
                      : 'bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-200'
                  }`}
                >
                  {isRentPaid ? 'Paid' : balanceDue > 0 && duesStatus === 'OVERDUE' ? 'Overdue' : 'Pending'}
                </span>
              </div>

              {!isRentPaid && (
                <button
                  type="button"
                  onClick={() => openPaymentForItem('rent')}
                  className="rounded-xl bg-[#008080] hover:bg-[#006666] text-white px-3 py-1.5 text-xs font-bold transition-all shadow-xs"
                >
                  Pay
                </button>
              )}
            </div>
          </div>

          {/* 2. Security Deposit */}
          <div className="flex items-center justify-between p-4 hover:bg-slate-50/50 transition-colors">
            <div className="flex items-center gap-3 min-w-0 pr-2">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700">
                <ShieldCheck className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <p className="text-xs sm:text-sm font-bold text-[var(--text)] truncate">Security Deposit</p>
                <p className="text-[11px] text-[var(--muted)] truncate">Refundable caution deposit</p>
              </div>
            </div>

            <div className="flex items-center gap-3 shrink-0">
              <div className="text-right">
                <span className="block text-sm sm:text-base font-black text-[var(--text)] tabular-nums">
                  ₹{securityDepositAmount.toLocaleString('en-IN')}
                </span>
                <span
                  className={`inline-block rounded-full px-2 py-0.5 text-[9px] font-bold ${
                    isSecurityPaid ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-200' : 'bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-200'
                  }`}
                >
                  {isSecurityPaid ? 'Paid' : 'Pending'}
                </span>
              </div>

              {!isSecurityPaid && securityDepositAmount > 0 && (
                <button
                  type="button"
                  onClick={() => openPaymentForItem('security')}
                  className="rounded-xl bg-[#008080] hover:bg-[#006666] text-white px-3 py-1.5 text-xs font-bold transition-all shadow-xs"
                >
                  Pay
                </button>
              )}
            </div>
          </div>

          {/* 3. Electricity & Utilities */}
          {otherDuesList.map((due) => (
            <div key={due.id} className="flex items-center justify-between p-4 hover:bg-slate-50/50 transition-colors">
              <div className="flex items-center gap-3 min-w-0 pr-2">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-50 dark:bg-amber-950/40 text-amber-700">
                  <Zap className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs sm:text-sm font-bold text-[var(--text)] truncate">
                    {(due as any).type === 'ELECTRICITY' || due.dueType === 'ELECTRICITY'
                      ? 'Electricity meter'
                      : (due.title || due.dueType || 'Utilities & Maintenance')}
                  </p>
                  <p className="text-[11px] text-[var(--muted)] truncate">
                    {((due as any).type === 'ELECTRICITY' || due.dueType === 'ELECTRICITY') &&
                    (due as any).metadata?.unitsConsumed !== undefined
                      ? `${(due as any).metadata.initialReading ?? 0} → ${(due as any).metadata.finalReading ?? 0} · ${(due as any).metadata.unitsConsumed} units × ₹${(due as any).metadata.amountPerUnit ?? 0}`
                      : due.dueDate
                        ? formatDueDateLabel(due.dueDate, { isPaid: true }).text
                        : 'Utility charge'}
                  </p>
                  {((due as any).type === 'ELECTRICITY' || due.dueType === 'ELECTRICITY') &&
                    ((due as any).metadata?.periodStart || (due as any).metadata?.dueDate || due.dueDate) && (
                      <p className="text-[10.5px] text-[var(--muted)] truncate mt-0.5">
                        {(due as any).metadata?.periodStart && (due as any).metadata?.periodEnd
                          ? `${new Date((due as any).metadata.periodStart).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' })} – ${new Date((due as any).metadata.periodEnd).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' })}`
                          : null}
                        {((due as any).metadata?.dueDate || due.dueDate)
                          ? `${(due as any).metadata?.periodStart ? ' · ' : ''}Due ${new Date((due as any).metadata?.dueDate || due.dueDate).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' })}`
                          : null}
                      </p>
                    )}
                </div>
              </div>

              <div className="flex items-center gap-3 shrink-0">
                <div className="text-right">
                  <span className="block text-sm sm:text-base font-black text-[var(--text)] tabular-nums">
                    ₹{Number(due.amount || 0).toLocaleString('en-IN')}
                  </span>
                  <span
                    className={`inline-block rounded-full px-2 py-0.5 text-[9px] font-bold ${
                      due.isPaid ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-200' : 'bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-200'
                    }`}
                  >
                    {due.isPaid ? 'Paid' : 'Pending'}
                  </span>
                </div>

                {!due.isPaid && (
                  <button
                    type="button"
                    onClick={() => openPaymentForItem('dues', due.id)}
                    className="rounded-xl bg-[#008080] hover:bg-[#006666] text-white px-3 py-1.5 text-xs font-bold transition-all shadow-xs"
                  >
                    Pay
                  </button>
                )}
              </div>
            </div>
          ))}

          {otherDuesList.length === 0 && (
            <div className="flex items-center justify-between p-4 text-xs text-[var(--muted)]">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--surface-2)] text-[var(--muted)]">
                  <Zap className="h-5 w-5" />
                </div>
                <div>
                  <p className="font-bold text-[var(--text)]">Electricity & Maintenance</p>
                  <p className="text-[11px] text-[var(--muted)]">Included in rent or no pending meter charges</p>
                </div>
              </div>
              <span className="rounded-full bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 text-[10px] font-bold px-2 py-0.5">
                Cleared
              </span>
            </div>
          )}
        </div>
      </div>

      {/* ==================================================================== */}
      {/* 3. CATEGORISED BILLS TAB / ACCORDION (T5)                             */}
      {/* ==================================================================== */}
      <div className="space-y-3">
        <div className="flex items-center justify-between px-1">
          <h3 className="text-xs font-bold text-[var(--text)] uppercase tracking-wider flex items-center gap-1.5">
            <Tag className="h-4 w-4 text-[#008080]" />
            <span>Bills by Category</span>
          </h3>
        </div>

        {/* Category Pills — only rendered when multiple categories exist */}
        {showCategoryTabs && (
          <div className="flex gap-1.5 overflow-x-auto pb-1 scrollbar-none">
            {[
              { id: 'all' as const, label: 'All Bills' },
              { id: 'rent' as const, label: 'Rent' },
              { id: 'deposit' as const, label: 'Security Deposit' },
              { id: 'utilities' as const, label: 'Utilities & Extra' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSelectedCategoryTab(tab.id)}
                className={`rounded-xl px-3 py-1.5 text-xs font-bold whitespace-nowrap transition-colors cursor-pointer ${
                  selectedCategoryTab === tab.id
                    ? 'bg-[#008080] text-white shadow-xs'
                    : 'bg-[var(--surface)] border border-[var(--border)] text-[var(--text-2)] hover:bg-gray-50'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        )}

        {/* Tab Content Cards */}
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-sm space-y-3">
          {(selectedCategoryTab === 'all' || selectedCategoryTab === 'rent') && (
            <div className="flex items-center justify-between py-2 border-b border-gray-50">
              <div>
                <p className="text-xs font-bold text-[var(--text)]">Monthly Room Rent</p>
                <p className="text-[11px] text-[var(--muted)]">{dueLabel.text}</p>
              </div>
              <div className="text-right">
                <span className="font-black text-[var(--text)] text-sm tabular-nums">
                  ₹{monthlyRent.toLocaleString('en-IN')}
                </span>
                <p className="text-[10px] font-bold text-emerald-600">{isRentPaid ? 'Settled' : 'Unpaid'}</p>
              </div>
            </div>
          )}

          {(selectedCategoryTab === 'all' || selectedCategoryTab === 'deposit') && (
            <div className="flex items-center justify-between py-2 border-b border-gray-50">
              <div>
                <p className="text-xs font-bold text-[var(--text)]">Refundable Security Deposit</p>
                <p className="text-[11px] text-[var(--muted)]">One-time security deposit held</p>
              </div>
              <div className="text-right">
                <span className="font-black text-[var(--text)] text-sm tabular-nums">
                  ₹{securityDepositAmount.toLocaleString('en-IN')}
                </span>
                <p className="text-[10px] font-bold text-emerald-600">{isSecurityPaid ? 'Held in Vault' : 'Pending'}</p>
              </div>
            </div>
          )}

          {(selectedCategoryTab === 'all' || selectedCategoryTab === 'utilities') && (
            otherDuesList.length > 0 ? (
              otherDuesList.map((d) => (
                <div key={d.id} className="flex items-center justify-between py-2 border-b border-gray-50 last:border-b-0">
                  <div>
                    <p className="text-xs font-bold text-[var(--text)]">{d.title || d.dueType}</p>
                    <p className="text-[11px] text-[var(--muted)]">Meter / Utility split</p>
                  </div>
                  <div className="text-right">
                    <span className="font-black text-[var(--text)] text-sm tabular-nums">
                      ₹{Number(d.amount).toLocaleString('en-IN')}
                    </span>
                    <p className="text-[10px] font-bold text-amber-600">{d.isPaid ? 'Paid' : 'Due'}</p>
                  </div>
                </div>
              ))
            ) : (
              <p className="text-xs text-[var(--muted)] py-1">No additional utility or electricity dues billed.</p>
            )
          )}
        </div>
      </div>

      {/* ==================================================================== */}
      {/* 4. PAYMENT HISTORY LIST WITH RECEIPT DOWNLOAD (T5)                    */}
      {/* ==================================================================== */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between px-1">
          <h3 className="text-xs font-bold text-[var(--text)] uppercase tracking-wider flex items-center gap-1.5">
            <FileText className="h-4 w-4 text-[#008080]" />
            <span>Payment History</span>
          </h3>
          <button
            type="button"
            onClick={() => navigate('/payments/history')}
            className="text-[11px] font-bold text-[#008080] hover:underline"
          >
            View all transactions →
          </button>
        </div>

        <div className="overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)] shadow-sm divide-y divide-gray-100 dark:divide-[#273244]">
          {historyLoadError && transactions.length === 0 ? (
            <div className="p-5 flex items-center justify-between gap-3 text-xs text-[var(--muted)]">
              <span>Payment history unavailable</span>
              <button
                type="button"
                onClick={loadPaymentData}
                className="font-bold text-[#008080] dark:text-[#2DD4BF] hover:underline shrink-0"
              >
                Retry
              </button>
            </div>
          ) : transactions.length > 0 ? (
            transactions.slice(0, 6).map((tx) => {
              const amount = Number(tx.amount || tx.rentAmount || 0);
              const dateStr = tx.paidAt || tx.paymentDate || tx.date || tx.createdAt;
              const formattedDate = dateStr
                ? new Date(dateStr).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
                : 'Recent';
              const mode = resolveTransactionModeLabel(tx);
              const bucket = classifyPaymentStatus(tx.status);
              const isUnderReview = bucket === 'under_review';
              const isPending = bucket === 'pending';
              const isRejected = bucket === 'rejected';
              const isPaid = bucket === 'paid';
              const isOther = bucket === 'other';
              const statusLabel = formatPaymentStatusLabel(tx.status);

              return (
                <div key={tx.id} className="p-4 hover:bg-slate-50/50 dark:hover:bg-[#1F2937]/40 transition-colors space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-3 min-w-0 pr-2">
                      <div
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                          isUnderReview || isPending
                            ? 'bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300'
                            : isRejected
                              ? 'bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300'
                              : isOther
                                ? 'bg-slate-100 dark:bg-[#1F2937] text-[#334155] dark:text-[#CBD5E1]'
                                : 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300'
                        }`}
                      >
                        {isUnderReview || isPending || isOther ? (
                          <Clock className="h-4 w-4" />
                        ) : isRejected ? (
                          <XCircle className="h-4 w-4" />
                        ) : (
                          <Check className="h-4 w-4 stroke-[3]" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <p className="text-xs font-bold text-[var(--text)] truncate">
                            {tx.title || 'Rent Settlement'}
                          </p>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-bold border ${
                              isUnderReview || isPending
                                ? 'bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-200 border-amber-200 dark:border-amber-800'
                                : isRejected
                                  ? 'bg-rose-50 dark:bg-rose-950/50 text-rose-800 dark:text-rose-200 border-rose-200 dark:border-rose-800'
                                  : isOther
                                    ? 'bg-slate-100 dark:bg-[#1F2937] text-[#334155] dark:text-[#CBD5E1] border-[#E2E8F0] dark:border-[#273244]'
                                    : 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-200 border-emerald-200 dark:border-emerald-800'
                            }`}
                          >
                            {statusLabel}
                          </span>
                        </div>
                        <p className="text-[11px] text-[var(--muted)] truncate mt-0.5">
                          {formattedDate}
                          {mode && (
                            <>
                              {' · '}
                              <span className="uppercase font-semibold">{mode}</span>
                            </>
                          )}
                          {tx.utr || tx.transactionId ? ` · Ref ${tx.utr || tx.transactionId}` : ''}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2.5 shrink-0">
                      <span
                        className={`text-sm font-black tabular-nums ${
                          isRejected
                            ? 'text-rose-700 dark:text-rose-300'
                            : isUnderReview || isPending
                              ? 'text-amber-700 dark:text-amber-300'
                              : isOther
                                ? 'text-[#334155] dark:text-[#CBD5E1]'
                                : 'text-emerald-700 dark:text-emerald-300'
                        }`}
                      >
                        ₹{amount.toLocaleString('en-IN')}
                      </span>

                      {isPaid && (
                        <button
                          type="button"
                          onClick={() => handleDownloadReceipt(tx)}
                          disabled={downloadingReceiptId === tx.id}
                          className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border)] text-[#008080] hover:bg-teal-50 dark:hover:bg-teal-950/40 transition-colors"
                          title="Download receipt PDF"
                        >
                          <Download className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </div>

                  {isRejected && (
                    <p className="rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 px-3 py-1.5 text-[11px] text-rose-800 dark:text-rose-200">
                      {tx.rejectionReason ? `Reason: ${tx.rejectionReason}` : 'Rejected by owner'}
                    </p>
                  )}
                </div>
              );
            })
          ) : (
            <div className="p-8 text-center space-y-1.5">
              <Receipt className="h-7 w-7 mx-auto text-[var(--muted)] opacity-60" />
              <p className="text-xs font-semibold text-[var(--text)]">No payments yet</p>
            </div>
          )}
        </div>
      </div>
    </PullToRefresh>
  );
};
