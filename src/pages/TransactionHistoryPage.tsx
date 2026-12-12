import React, { useState, useEffect, useMemo } from 'react';
import { BottomSheet } from '../components/shared/UiKit';
import {
  CreditCard,
  ArrowLeft,
  CheckCircle2,
  Clock,
  Download,
  RefreshCw,
  AlertCircle,
  XCircle,
  Calendar,
  Filter,
  Printer,
  ExternalLink,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { tenantService } from '../services/tenantService';
import { useAuth } from '../context/AuthContext';
import { ListSkeleton } from '../components/ui/ListSkeleton';
import { InlineError } from '../components/ui/InlineError';
import { formatDateToDDMMYYYY } from '../utils/dateUtils';
import { SwipeTabs } from '../components/common/SwipeTabs';
import {
  classifyPaymentStatus,
  formatPaymentStatusLabel,
  resolveTransactionModeLabel,
} from '../lib/paymentDisplay';

interface TransactionItem {
  id: string;
  title: string;
  subtitle?: string;
  amount: number;
  currency?: string;
  status: 'SUCCESS' | 'PAID' | 'APPROVED' | 'PENDING_VERIFICATION' | 'PENDING' | 'REJECTED' | 'FAILED' | string;
  date: string;
  formattedDate?: string;
  period?: string;
  periodMonth?: number;
  periodYear?: number;
  paymentMethod?: string;
  transactionId?: string;
  utr?: string;
  rejectionReason?: string;
  receiptNumber?: string;
  receiptUrl?: string;
}

function formatDDMMYYYY(dateVal: string | Date | null | undefined): string {
  return formatDateToDDMMYYYY(dateVal) || '—';
}

export const TransactionHistoryPage: React.FC = () => {
  const navigate = useNavigate();
  const { isAuthenticated, isLinkedTenant, propertyDetails } = useAuth();
  const [selectedReceipt, setSelectedReceipt] = useState<TransactionItem | null>(null);

  const [transactions, setTransactions] = useState<TransactionItem[]>([]);
  const [totalPaid, setTotalPaid] = useState<number>(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filters
  const [statusFilter, setStatusFilter] = useState<'all' | 'success' | 'verification' | 'rejected'>('all');
  const [monthFilter, setMonthFilter] = useState<string>('all');

  const loadHistory = async () => {
    if (!isAuthenticated) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await tenantService.getRentHistory(1, 50);
      const list: TransactionItem[] = res.transactions || res.history || (Array.isArray(res) ? res : []);
      setTransactions(list);
      const approvedSum = list
        .filter((t) => {
          const st = (t.status || '').toUpperCase();
          return st === 'SUCCESS' || st === 'PAID' || st === 'APPROVED' || st === 'PARTIAL';
        })
        .reduce((sum, t) => sum + (Number(t.amount) || 0), 0);
      setTotalPaid(list.length > 0 ? approvedSum : Number(res.totalAmountPaid || 0));
    } catch (err: any) {
      console.error('Failed to load transaction history:', err);
      setError('Could not load payment history. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadHistory();
  }, [isAuthenticated]);

  // Extract unique months from transactions for filter dropdown
  const monthOptions = useMemo(() => {
    const months = new Set<string>();
    transactions.forEach((tx) => {
      if (tx.period) months.add(tx.period);
      else if (tx.date) {
        const d = new Date(tx.date);
        if (!isNaN(d.getTime())) {
          months.add(d.toLocaleString('en-IN', { month: 'long', year: 'numeric' }));
        }
      }
    });
    return Array.from(months);
  }, [transactions]);

  // Filtered transactions
  const filteredTransactions = useMemo(() => {
    return transactions.filter((tx) => {
      const st = (tx.status || '').toUpperCase();

      // Status filter
      if (statusFilter === 'success') {
        if (st !== 'SUCCESS' && st !== 'PAID' && st !== 'APPROVED' && st !== 'PARTIAL') return false;
      } else if (statusFilter === 'verification') {
        if (classifyPaymentStatus(tx.status) !== 'under_review') return false;
      } else if (statusFilter === 'rejected') {
        if (st !== 'REJECTED' && st !== 'FAILED') return false;
      }

      // Month filter
      if (monthFilter !== 'all') {
        const matchesPeriod = tx.period === monthFilter;
        let matchesDate = false;
        if (tx.date) {
          const d = new Date(tx.date);
          if (!isNaN(d.getTime())) {
            matchesDate = d.toLocaleString('en-IN', { month: 'long', year: 'numeric' }) === monthFilter;
          }
        }
        if (!matchesPeriod && !matchesDate) return false;
      }

      return true;
    });
  }, [transactions, statusFilter, monthFilter]);

  const statusCounts = useMemo(() => {
    let success = 0;
    let verification = 0;
    let rejected = 0;
    transactions.forEach((t) => {
      const st = (t.status || '').toUpperCase();
      if (st === 'SUCCESS' || st === 'PAID' || st === 'APPROVED' || st === 'PARTIAL') success++;
      else if (classifyPaymentStatus(t.status) === 'under_review') verification++;
      else if (st === 'REJECTED' || st === 'FAILED') rejected++;
    });
    return { all: transactions.length, success, verification, rejected };
  }, [transactions]);

  return (
    <div className="space-y-4 pt-1 pb-6 animate-fade-in">
      {/* Header */}
      <div className="page-toolbar flex flex-wrap items-center justify-between gap-2">
        <button
          onClick={() => navigate(-1)}
          className="page-back flex items-center gap-1.5 text-xs font-semibold text-[var(--muted)] hover:text-brandText tap-target"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back</span>
        </button>

        <button
          onClick={loadHistory}
          disabled={loading}
          className="flex items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-xs font-medium text-[var(--text-2)] hover:bg-gray-50 active:scale-95 transition-all disabled:opacity-50"
        >
          <RefreshCw className={`h-3 w-3 ${loading ? 'animate-spin text-primary' : ''}`} />
          <span>Refresh</span>
        </button>
      </div>

      {/* Total Paid Summary Card */}
      <div className="rounded-2xl border border-teal-100 dark:border-[#273244] bg-gradient-to-br from-teal-500/10 via-teal-500/5 to-white dark:to-[#111827] dark:from-[#0F766E]/20 dark:via-[#111827] dark:to-[#111827] p-4 shadow-sm flex items-center justify-between">
        <div>
          <span className="text-[11px] font-semibold text-[var(--muted)]">Total Rent Paid to Date</span>
          <p className="text-xl font-black text-[var(--text)] mt-0.5">
            ₹{totalPaid.toLocaleString('en-IN')}
          </p>
          <p className="text-[10px] text-teal-800 dark:text-teal-200 font-medium mt-0.5">
            {propertyDetails?.property?.name || 'Verified Tenancy'}
          </p>
        </div>

        <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-teal-100 dark:bg-teal-950/60 text-primary">
          <CreditCard className="h-6 w-6" />
        </div>
      </div>

      {/* Month Filter Dropdown */}
      {monthOptions.length > 0 && (
        <div className="flex items-center justify-end gap-1.5">
          <Calendar className="h-3.5 w-3.5 text-[var(--muted)] shrink-0" />
          <select
            value={monthFilter}
            onChange={(e) => setMonthFilter(e.target.value)}
            className="h-8 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2 text-xs font-medium text-[var(--text-2)] shadow-xs focus:outline-none focus:ring-1 focus:ring-primary"
          >
            <option value="all">All Months</option>
            {monthOptions.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
        </div>
      )}

      {/* Horizontally Scrollable Status Segmented Control + Transactions List */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar rounded-2xl border border-[#E2E8F0] dark:border-[#273244] bg-white dark:bg-[#111827] p-1">
        {[
          { id: 'all', label: 'All', count: statusCounts.all },
          { id: 'success', label: 'Paid', count: statusCounts.success },
          { id: 'verification', label: 'Under review', count: statusCounts.verification },
          { id: 'rejected', label: 'Rejected', count: statusCounts.rejected },
        ].map((tab) => {
          const active = statusFilter === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusFilter(tab.id as typeof statusFilter)}
              className={`shrink-0 whitespace-nowrap inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition-colors ${
                active
                  ? 'bg-[#0F766E] text-white'
                  : 'text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-[#F1F5F9]'
              }`}
            >
              <span>{tab.label}</span>
              <span
                className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold tabular-nums ${
                  active
                    ? 'bg-white/20 text-white'
                    : 'bg-slate-100 dark:bg-[#1F2937] text-[#64748B] dark:text-[#94A3B8]'
                }`}
              >
                {tab.count}
              </span>
            </button>
          );
        })}
      </div>

      <SwipeTabs
        tabs={[
          { id: 'all', label: 'All', badge: statusCounts.all },
          { id: 'success', label: 'Paid', badge: statusCounts.success },
          { id: 'verification', label: 'Under review', badge: statusCounts.verification },
          { id: 'rejected', label: 'Rejected', badge: statusCounts.rejected },
        ]}
        value={statusFilter}
        onChange={(v) => setStatusFilter(v as typeof statusFilter)}
        className="hidden"
      >
      <div className="space-y-3">
        {error ? (
          <InlineError message={error} onRetry={loadHistory} />
        ) : loading ? (
          <ListSkeleton rows={4} />
        ) : filteredTransactions.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-[var(--border)] bg-[var(--surface-2)] p-10 text-center space-y-3">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-teal-50 dark:bg-teal-950/50 text-primary">
              <CreditCard className="h-6 w-6" />
            </div>
            <h3 className="text-sm font-bold text-[var(--text)]">
              {transactions.length === 0 ? 'No Transactions Yet' : 'No Transactions Match Filter'}
            </h3>
            <p className="text-xs text-[var(--muted)] max-w-xs mx-auto">
              {transactions.length === 0
                ? isLinkedTenant
                  ? 'When you pay your monthly rent or submit UTR payment proofs, your official records will appear here.'
                  : 'Sign in to your linked PG stay to view your payment receipts and ledger.'
                : 'Try selecting a different status or month filter to see past records.'}
            </p>
            {transactions.length > 0 && (statusFilter !== 'all' || monthFilter !== 'all') && (
              <button
                type="button"
                onClick={() => {
                  setStatusFilter('all');
                  setMonthFilter('all');
                }}
                className="mt-2 inline-flex items-center gap-1 text-xs font-bold text-primary hover:underline"
              >
                <Filter className="h-3 w-3" /> Clear Filters
              </button>
            )}
          </div>
        ) : (
          filteredTransactions.map((tx) => {
            const bucket = classifyPaymentStatus(tx.status);
            const isSuccess = bucket === 'paid';
            const isUnderReview = bucket === 'under_review';
            const isPending = bucket === 'pending';
            const isRejected = bucket === 'rejected';

            const statusBadgeConfig = isSuccess
              ? {
                  label: formatPaymentStatusLabel(tx.status),
                  badgeClass:
                    'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800',
                }
              : isUnderReview
              ? {
                  label: 'Under review',
                  badgeClass:
                    'bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800',
                }
              : isRejected
              ? {
                  label: formatPaymentStatusLabel(tx.status),
                  badgeClass:
                    'bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800',
                }
              : isPending
              ? {
                  label: 'Pending',
                  badgeClass:
                    'bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800',
                }
              : {
                  label: formatPaymentStatusLabel(tx.status),
                  badgeClass:
                    'bg-slate-100 dark:bg-[#1F2937] text-[#334155] dark:text-[#CBD5E1] border-[#E2E8F0] dark:border-[#273244]',
                };

            const modeLabel = resolveTransactionModeLabel(tx);
            const displayUtr = tx.utr || tx.transactionId;

            return (
              <div
                key={tx.id}
                className="rounded-2xl border border-[#E2E8F0] dark:border-[#273244] bg-white dark:bg-[#111827] p-4 shadow-sm space-y-3 transition-all hover:border-[#0F766E]/40"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${
                        isSuccess
                          ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600'
                          : isUnderReview
                          ? 'bg-amber-50 dark:bg-amber-950/40 text-amber-600'
                          : isRejected
                          ? 'bg-rose-50 dark:bg-rose-950/40 text-rose-600'
                          : 'bg-gray-100 dark:bg-[#1E293B] text-[var(--muted)]'
                      }`}
                    >
                      {isSuccess ? (
                        <CheckCircle2 className="h-5 w-5" />
                      ) : isUnderReview ? (
                        <Clock className="h-5 w-5" />
                      ) : isRejected ? (
                        <XCircle className="h-5 w-5" />
                      ) : (
                        <CreditCard className="h-5 w-5" />
                      )}
                    </div>

                    <div className="min-w-0">
                      <h4 className="text-xs sm:text-sm font-bold text-[var(--text)] truncate">
                        {tx.title || 'Rent Payment'}
                      </h4>
                      <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8] flex items-center gap-1.5 mt-0.5">
                        <span className="font-medium text-[#334155] dark:text-[#CBD5E1] whitespace-nowrap">
                          {tx.date
                            ? new Date(tx.date).toLocaleDateString('en-GB', {
                                day: 'numeric',
                                month: 'short',
                                year: 'numeric',
                              })
                            : formatDDMMYYYY(tx.date)}
                        </span>
                        {tx.period ? (
                          <>
                            <span className="text-slate-300 dark:text-slate-600">•</span>
                            <span className="truncate">{tx.period}</span>
                          </>
                        ) : null}
                      </p>
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <span className="text-xs sm:text-base font-black text-[var(--text)]">
                      ₹{Number(tx.amount).toLocaleString('en-IN')}
                    </span>
                    <span
                      className={`block text-[10px] font-bold mt-0.5 px-2 py-0.5 rounded-full border text-center ${statusBadgeConfig.badgeClass}`}
                    >
                      {statusBadgeConfig.label}
                    </span>
                  </div>
                </div>

                {/* Rejection Warning Box */}
                {isRejected && (
                  <div className="rounded-xl border border-rose-200 bg-rose-50 dark:bg-rose-950/40 p-3 text-xs text-rose-900 dark:text-rose-200 flex items-start gap-2.5">
                    <AlertCircle className="h-4 w-4 text-rose-600 shrink-0 mt-0.5" />
                    <div className="min-w-0">
                      <span className="font-bold text-rose-950">Payment Proof Rejected by PG Manager</span>
                      <p className="text-[11px] text-rose-800 dark:text-rose-200 mt-0.5 leading-relaxed">
                        {tx.rejectionReason ? `Reason: ${tx.rejectionReason}` : 'Rejected by owner'}
                      </p>
                    </div>
                  </div>
                )}

                {/* Footer metadata & receipt action */}
                <div className="flex flex-wrap items-center justify-between border-t border-gray-50 pt-2.5 gap-2 text-[11px] text-[var(--muted)]">
                  <div className="flex flex-wrap items-center gap-2">
                    {modeLabel && (
                      <span className="rounded-md bg-teal-50 dark:bg-teal-950/50 text-teal-800 dark:text-teal-200 px-2 py-0.5 text-[10px] font-bold">
                        {modeLabel}
                      </span>
                    )}
                    {displayUtr && (
                      <span className="text-[10px] font-mono text-[var(--muted)] truncate max-w-[170px]" title={displayUtr}>
                        Ref: {displayUtr}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    {tx.receiptNumber && (
                      <span className="text-[10px] font-mono text-[var(--muted)]">
                        #{tx.receiptNumber}
                      </span>
                    )}
                    {(tx.receiptUrl || isSuccess) && (
                      <button
                        type="button"
                        onClick={async () => {
                          if (!tx.receiptUrl) {
                            try {
                              const receipt = await tenantService.getPaymentReceipt(tx.id);
                              setSelectedReceipt({
                                ...tx,
                                receiptNumber: receipt?.receiptNumber || tx.receiptNumber,
                                receiptUrl: receipt?.receiptUrl || receipt?.url || tx.receiptUrl,
                              });
                              return;
                            } catch {
                              // Fall back to in-app receipt view with available transaction details
                            }
                          }
                          setSelectedReceipt(tx);
                        }}
                        className="inline-flex items-center gap-1 font-bold text-primary hover:underline text-[11px] tap-target"
                      >
                        <Download className="h-3 w-3" />
                        <span>Receipt</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
      </SwipeTabs>

      {/* In-App Official Payment Receipt Modal */}
      <BottomSheet
        open={Boolean(selectedReceipt)}
        onClose={() => setSelectedReceipt(null)}
        title={
          selectedReceipt
            ? `#${selectedReceipt.receiptNumber || `RCP_${selectedReceipt.id.slice(0, 8).toUpperCase()}`}`
            : 'Payment Receipt'
        }
        subtitle="PG Ease Payment Receipt"
      >
        {selectedReceipt && (
          <div className="space-y-4 text-xs">
            <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/50 px-4 py-3 flex items-center justify-between">
              <span className="font-semibold text-emerald-900 dark:text-emerald-200">Amount Paid</span>
              <span className="text-lg font-extrabold text-emerald-700 dark:text-emerald-300 tabular-nums">
                ₹{Number(selectedReceipt.amount || 0).toLocaleString('en-IN')}
              </span>
            </div>

            <div className="divide-y divide-[var(--border)]">
              <div className="py-2 flex justify-between gap-3">
                <span className="text-[var(--muted)]">Description</span>
                <span className="font-semibold text-[var(--text)] text-right">{selectedReceipt.title || 'Rent Payment'}</span>
              </div>
              {(selectedReceipt.subtitle || propertyDetails?.property?.name) && (
                <div className="py-2 flex justify-between gap-3">
                  <span className="text-[var(--muted)]">PG / Room</span>
                  <span className="font-medium text-[var(--text)] text-right">
                    {selectedReceipt.subtitle || propertyDetails?.property?.name}
                  </span>
                </div>
              )}
              <div className="py-2 flex justify-between gap-3">
                  <span className="text-[var(--muted)]">Period</span>
                  <span className="font-medium text-[var(--text)]">{selectedReceipt.period || '—'}</span>
                </div>
                <div className="py-2 flex justify-between gap-3">
                  <span className="text-[var(--muted)]">Date</span>
                  <span className="font-medium text-[var(--text)]">{formatDDMMYYYY(selectedReceipt.date)}</span>
                </div>
                {resolveTransactionModeLabel(selectedReceipt) && (
                  <div className="py-2 flex justify-between gap-3">
                    <span className="text-[var(--muted)]">Payment Mode</span>
                    <span className="font-medium text-[var(--text)]">
                      {resolveTransactionModeLabel(selectedReceipt)}
                    </span>
                  </div>
                )}
                {(selectedReceipt.utr || selectedReceipt.transactionId) && (
                  <div className="py-2 flex justify-between gap-3">
                    <span className="text-[var(--muted)]">UTR / Ref</span>
                    <span className="font-mono text-[var(--text)] text-right break-all">
                      {selectedReceipt.utr || selectedReceipt.transactionId}
                    </span>
                  </div>
                )}
                <div className="py-2 flex justify-between gap-3">
                  <span className="text-[var(--muted)]">Status</span>
                  <span className="font-bold text-emerald-700">{selectedReceipt.status}</span>
                </div>
              </div>

              <div className="flex items-center gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#008080] px-3 py-2.5 text-xs font-semibold text-white hover:bg-[#006666]"
                >
                  <Printer className="h-3.5 w-3.5" />
                  Print / Save PDF
                </button>
                {selectedReceipt.receiptUrl && (
                  <a
                    href={selectedReceipt.receiptUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[var(--border)] px-3 py-2.5 text-xs font-semibold text-[var(--text-2)]"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    Web Link
                  </a>
                )}
              </div>
            </div>
        )}
      </BottomSheet>
    </div>
  );
};
