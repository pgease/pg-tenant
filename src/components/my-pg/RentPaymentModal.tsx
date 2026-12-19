import React, { useState, useEffect } from 'react';
import { BottomSheet } from '../shared/UiKit';
import {
  CreditCard,
  QrCode,
  Copy,
  Check,
  Upload,
  ArrowRight,
  ExternalLink,
  ShieldCheck,
  Loader2,
  CheckCircle2,
  AlertCircle,
  Banknote,
  Building2,
  Calendar,
  UserCheck,
  FileText,
  Sparkles,
  Home,
  Zap,
  Phone,
  X,
} from 'lucide-react';
import { type RentCollectionDetails, tenantService } from '../../services/tenantService';
import { formatPeriod } from '../../utils/formatters';
import { handoverRecipientLabel, type PgStaffOption } from '../../lib/pgStaff';
import {
  computePayableSelection,
  isRentSettled,
  isSecuritySettled,
  lineOutstanding,
  selectAllUnpaid,
  unpaidDueLines,
} from '../../lib/paymentSelection';
import { useAuth } from '../../context/AuthContext';
import { mapFriendlyError } from '../../lib/errorMessages';
import { NativeDatePicker } from '../common/NativeDatePicker';
import { formatDateToDDMMYYYY, getKolkataTodayYYYYMMDD } from '../../utils/dateUtils';

interface RentPaymentModalProps {
  isOpen: boolean;
  onClose: () => void;
  dues: RentCollectionDetails | null;
  onPaymentSuccess?: () => void;
  initialItem?: 'all' | 'rent' | 'security' | 'dues';
  securityDepositAmount?: number;
  isSecurityPaid?: boolean;
  preselectedDueId?: string | null;
}

type PaymentMode = 'gateway' | 'upi' | 'cash';

export const RentPaymentModal: React.FC<RentPaymentModalProps> = ({
  isOpen,
  onClose,
  dues,
  onPaymentSuccess,
  initialItem = 'all',
  securityDepositAmount = 0,
  isSecurityPaid = false,
  preselectedDueId = null,
}) => {
  const { propertyDetails } = useAuth();
  const [paymentMode, setPaymentMode] = useState<PaymentMode>('gateway');
  const [paymentOptions, setPaymentOptions] = useState<{
    manual?: {
      available?: boolean;
      upiId?: string | null;
      payeeName?: string | null;
      qrImageUrl?: string | null;
      upiDeepLink?: string | null;
      bank?: {
        accountName?: string;
        accountNumberMasked?: string;
        ifscCode?: string;
        bankName?: string;
      } | null;
    };
    gateway?: {
      available?: boolean;
      reasonCode?: string;
      message?: string;
    };
  } | null>(null);
  const [copiedField, setCopiedField] = useState<string | null>(null);

  // Itemized Selection State
  const effectiveRent = Number(dues?.lineItems?.rent?.amount || 0);
  const effectiveSecurity = Number(
    dues?.lineItems?.securityDeposit?.amount || securityDepositAmount || 0,
  );
  const effectiveMisc = Number(
    dues?.lineItems?.miscellaneous?.otherDuesAmount ??
    dues?.lineItems?.miscellaneous?.amount ??
    0,
  );

  // Extract individual other dues
  const otherDuesList = dues?.lineItems?.miscellaneous?.otherDues || [];
  const linesList = (dues?.lines || []).filter((line) => {
    const kind = `${line.category || ''} ${(line as { type?: string }).type || ''}`.toLowerCase();
    return !kind.includes('rent') && !kind.includes('deposit');
  });

  const individualDues = otherDuesList.length > 0
    ? otherDuesList.map((item) => ({
        id: item.id,
        title: item.title || item.dueType || 'Extra Charge',
        amount: Number(item.amount || item.balance || 0),
        balance: item.balance !== undefined && item.balance !== null ? Number(item.balance) : undefined,
        dueDate: item.dueDate,
        type: item.dueType || 'Due',
        isPaid: item.isPaid === true,
      }))
    : linesList.length > 0
    ? linesList.map((l) => ({
        id: l.id,
        title: l.label || 'Extra Charge',
        amount: Number(l.amount || 0),
        balance: l.balance !== undefined && l.balance !== null ? Number(l.balance) : undefined,
        dueDate: dues?.nextDueDate,
        type: l.category || 'Due',
        isPaid: false,
      }))
    : [];

  const rentPaid = isRentSettled({
    lineIsPaid: dues?.lineItems?.rent?.isPaid === true,
    rentDue: dues?.summary?.rentDue,
  });
  const securityPaid = isSecuritySettled({
    flaggedPaid: isSecurityPaid === true,
    lineIsPaid: dues?.lineItems?.securityDeposit?.isPaid === true,
  });
  const miscFallbackPaid = individualDues.length === 0 && dues?.lineItems?.miscellaneous?.isPaid === true;
  const dueSelectionKey = JSON.stringify(
    individualDues.map((due) => ({
      id: due.id,
      amount: due.amount,
      balance: due.balance ?? null,
      isPaid: due.isPaid === true,
    })),
  );

  const [includeRent, setIncludeRent] = useState(true);
  const [includeSecurity, setIncludeSecurity] = useState(false);
  const [includeMisc, setIncludeMisc] = useState(false);
  const [selectedDueIds, setSelectedDueIds] = useState<string[]>([]);

  // Gateway state
  const [gatewayConfig, setGatewayConfig] = useState<{
    available: boolean;
    checkoutMode: 'hosted' | 'seamless_upi';
    reason?: string;
  }>({ available: false, checkoutMode: 'hosted' });
  const [isInitiatingGateway, setIsInitiatingGateway] = useState(false);

  // Direct UPI state
  const [utrNumber, setUtrNumber] = useState('');
  const [screenshotFile, setScreenshotFile] = useState<File | null>(null);

  // Cash payment state
  const [cashAmount, setCashAmount] = useState<number | string>('');
  const [cashRecipient, setCashRecipient] = useState('');
  const [cashDate, setCashDate] = useState<string>(() => getKolkataTodayYYYYMMDD(0));
  const [cashReceiptFile, setCashReceiptFile] = useState<File | null>(null);
  const [cashNotes, setCashNotes] = useState('');
  const [handoverStaff, setHandoverStaff] = useState<PgStaffOption[]>([]);
  const [staffLoad, setStaffLoad] = useState<'idle' | 'loading' | 'ready' | 'empty'>('idle');
  const [cashRecipientOther, setCashRecipientOther] = useState(false);

  // General submission state
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submissionSuccess, setSubmissionSuccess] = useState(false);
  const [successType, setSuccessType] = useState<'upi' | 'cash'>('upi');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Sync initial selection based on user click. Paid lines stay off.
  useEffect(() => {
    if (!isOpen) return;

    const miscLines = JSON.parse(dueSelectionKey) as Array<{
      id: string;
      amount: number;
      balance: number | null;
      isPaid: boolean;
    }>;
    const unpaid = selectAllUnpaid({
      rentAmount: effectiveRent,
      rentPaid,
      securityAmount: effectiveSecurity,
      securityPaid,
      miscLines,
      miscFallbackAmount: effectiveMisc,
      miscFallbackPaid,
    });

    if (preselectedDueId) {
      const allowed = unpaid.selectedDueIds.includes(preselectedDueId);
      setSelectedDueIds(allowed ? [preselectedDueId] : []);
      setIncludeMisc(allowed);
      setIncludeRent(false);
      setIncludeSecurity(false);
      return;
    }

    if (initialItem === 'security') {
      setIncludeSecurity(unpaid.includeSecurity);
      setIncludeRent(false);
      setIncludeMisc(false);
      setSelectedDueIds([]);
    } else if (initialItem === 'rent') {
      setIncludeRent(unpaid.includeRent);
      setIncludeSecurity(false);
      setIncludeMisc(false);
      setSelectedDueIds([]);
    } else if (initialItem === 'dues') {
      setIncludeMisc(unpaid.includeMisc);
      setSelectedDueIds(unpaid.selectedDueIds);
      setIncludeRent(false);
      setIncludeSecurity(false);
    } else {
      setIncludeRent(unpaid.includeRent);
      setIncludeSecurity(unpaid.includeSecurity);
      setIncludeMisc(unpaid.includeMisc);
      setSelectedDueIds(unpaid.selectedDueIds);
    }
  }, [
    isOpen,
    initialItem,
    preselectedDueId,
    effectiveRent,
    effectiveSecurity,
    effectiveMisc,
    rentPaid,
    securityPaid,
    miscFallbackPaid,
    dueSelectionKey,
  ]);

  const selection = computePayableSelection({
    rentAmount: effectiveRent,
    rentPaid,
    includeRent,
    securityAmount: effectiveSecurity,
    securityPaid,
    includeSecurity,
    miscLines: individualDues,
    includeMisc,
    selectedDueIds,
    miscFallbackAmount: effectiveMisc,
    miscFallbackPaid,
  });
  const payableAmount = selection.amount;
  const availableUnpaidMisc = individualDues.length > 0
    ? unpaidDueLines(individualDues).reduce((sum, line) => sum + line.outstanding, 0)
    : (miscFallbackPaid ? 0 : effectiveMisc);
  const miscGroupSettled = effectiveMisc > 0 && availableUnpaidMisc <= 0;
  const miscDisplayAmount = selection.miscCounted
    ? selection.miscOutstanding
    : (availableUnpaidMisc > 0 ? availableUnpaidMisc : effectiveMisc);

  // Sync cash amount with live payableAmount
  useEffect(() => {
    if (payableAmount > 0) {
      setCashAmount(payableAmount);
    }
  }, [payableAmount]);

  // Check gateway availability and reset forms on open
  useEffect(() => {
    if (!isOpen) return;

    let isMounted = true;
    setSubmissionSuccess(false);
    setErrorMessage(null);
    setUtrNumber('');
    setScreenshotFile(null);
    setCashRecipient('');
    setCashRecipientOther(false);
    setCashDate(getKolkataTodayYYYYMMDD(0));
    setCashReceiptFile(null);
    setCashNotes('');

    Promise.allSettled([
      tenantService.getEasebuzzConfig(),
      tenantService.getPaymentOptions(),
    ]).then(([cfgRes, optsRes]) => {
      if (!isMounted) return;
      const cfg =
        cfgRes.status === 'fulfilled'
          ? cfgRes.value
          : { available: false, checkoutMode: 'hosted' as const };
      const opts = optsRes.status === 'fulfilled' ? optsRes.value : null;
      setPaymentOptions(opts);

      const gwAvailable = Boolean(
        opts?.gateway ? opts.gateway.available : cfg.available,
      );
      setGatewayConfig({
        ...cfg,
        available: gwAvailable,
        reason: opts?.gateway?.message || cfg.reason,
      });

      if (gwAvailable) {
        setPaymentMode('gateway');
      } else {
        setPaymentMode('upi');
      }
    });

    return () => {
      isMounted = false;
    };
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;
    setStaffLoad('loading');
    setHandoverStaff([]);
    tenantService
      .getHandoverStaff()
      .then((people) => {
        if (cancelled) return;
        setHandoverStaff(people);
        setStaffLoad(people.length > 0 ? 'ready' : 'empty');
        if (people.length > 0) {
          setCashRecipient((prev) => prev || handoverRecipientLabel(people[0]));
        }
      })
      .catch(() => {
        if (cancelled) return;
        setHandoverStaff([]);
        setStaffLoad('empty');
      });
    return () => {
      cancelled = true;
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const getSelectedPurposeText = () => {
    const items: string[] = [];
    if (selection.rentCounted) items.push(`Monthly Rent (₹${effectiveRent.toLocaleString('en-IN')})`);
    if (selection.securityCounted) items.push(`Security Deposit (₹${effectiveSecurity.toLocaleString('en-IN')})`);
    if (selection.miscCounted) items.push(`Utilities/Dues (₹${selection.miscOutstanding.toLocaleString('en-IN')})`);
    return items.length > 0 ? items.join(' + ') : 'Stay Dues';
  };

  const handleInitiateGateway = async () => {
    if (payableAmount <= 0) {
      setErrorMessage('Please select at least one item to pay.');
      return;
    }
    setErrorMessage(null);
    setIsInitiatingGateway(true);
    try {
      const res = await tenantService.createEasebuzzPayment({
        checkoutMode: gatewayConfig.checkoutMode,
        dueIds: dues?.rentCollectionId ? [dues.rentCollectionId] : undefined,
        amount: payableAmount,
        includeRent: selection.rentCounted,
        includeSecurityDeposit: selection.securityCounted,
        includeMiscellaneous: selection.miscCounted,
      } as any);

      if (res.checkoutUrl) {
        window.location.href = res.checkoutUrl;
      } else {
        throw new Error('Checkout URL not received from gateway. Please try direct UPI or cash handover.');
      }
    } catch (err: any) {
      setErrorMessage(
        mapFriendlyError(
          err,
          'Online payment is unavailable right now. Please try Direct UPI or Cash.',
        ),
      );
    } finally {
      setIsInitiatingGateway(false);
    }
  };

  const copyToClipboard = (text: string, fieldName: string) => {
    navigator.clipboard.writeText(text);
    setCopiedField(fieldName);
    setTimeout(() => setCopiedField(null), 2000);
  };

  // Handle Direct UPI / UTR submission
  const handleManualUpiSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (payableAmount <= 0) {
      setErrorMessage('Please select at least one item to pay.');
      return;
    }

    const cleanUtr = utrNumber.replace(/\s/g, '');
    if (cleanUtr && cleanUtr.length !== 12) {
      setErrorMessage('UTR / Reference number must be exactly 12 digits (or leave blank if uploading screenshot).');
      return;
    }

    if (!cleanUtr && !screenshotFile) {
      setErrorMessage('Please provide either the 12-digit UTR/reference number or upload a payment screenshot.');
      return;
    }

    setSubmitting(true);
    try {
      let photoUrl = '';
      if (screenshotFile) {
        setUploading(true);
        photoUrl = await tenantService.uploadPaymentProof(screenshotFile);
        setUploading(false);
      }

      await tenantService.submitManualPayment({
        amount: payableAmount,
        reference: cleanUtr || 'SCREENSHOT_UPLOADED',
        notes: `Direct UPI transfer of ₹${payableAmount.toLocaleString('en-IN')} for ${getSelectedPurposeText()} (${dues?.period?.label || 'Current Month'}). UTR: ${cleanUtr || 'N/A'}.`,
        photoUrl: photoUrl || undefined,
        rentCollectionId: dues?.rentCollectionId || undefined,
        paymentMethod: 'UPI_MANUAL',
      });

      setSuccessType('upi');
      setSubmissionSuccess(true);
      setTimeout(() => {
        onPaymentSuccess?.();
        onClose();
      }, 2500);
    } catch (err: any) {
      setErrorMessage(mapFriendlyError(err, 'Failed to submit payment details. Please try again.'));
    } finally {
      setSubmitting(false);
      setUploading(false);
    }
  };

  // Handle Cash Handover submission
  const handleCashSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    const amount = Number(cashAmount);
    if (!amount || isNaN(amount) || amount <= 0) {
      setErrorMessage('Please enter a valid cash amount paid.');
      return;
    }

    if (staffLoad === 'loading') {
      setErrorMessage('Staff list is still loading. Please wait a moment.');
      return;
    }

    if (!cashRecipient.trim()) {
      setErrorMessage(
        handoverStaff.length > 0
          ? 'Please choose the staff member you handed the cash to.'
          : 'Please enter the name of the person you handed the cash to.',
      );
      return;
    }

    setSubmitting(true);
    try {
      let photoUrl = '';
      if (cashReceiptFile) {
        setUploading(true);
        photoUrl = await tenantService.uploadPaymentProof(cashReceiptFile);
        setUploading(false);
      }

      const formattedCashDate = formatDateToDDMMYYYY(cashDate) || formatDateToDDMMYYYY(getKolkataTodayYYYYMMDD(0));
      const handoverDetail = `Cash of ₹${amount.toLocaleString('en-IN')} handed over to ${cashRecipient.trim()} on ${formattedCashDate} for ${getSelectedPurposeText()}.`;
      const finalNote = cashNotes.trim() ? `${handoverDetail} Note: ${cashNotes.trim()}` : handoverDetail;

      await tenantService.submitManualPayment({
        amount,
        paymentMethod: 'CASH',
        reference: 'CASH_HANDOVER',
        notes: finalNote,
        photoUrl: photoUrl || undefined,
        rentCollectionId: dues?.rentCollectionId || undefined,
      });

      setSuccessType('cash');
      setSubmissionSuccess(true);
      setTimeout(() => {
        onPaymentSuccess?.();
        onClose();
      }, 2500);
    } catch (err: any) {
      setErrorMessage(mapFriendlyError(err, 'Failed to submit cash payment confirmation. Please try again.'));
    } finally {
      setSubmitting(false);
      setUploading(false);
    }
  };

  const settlement = dues?.settlement || {};
  const manualOpt = paymentOptions?.manual;
  const upiId = settlement.upiId || settlement.settlementUpiId || manualOpt?.upiId || null;
  const payeeName =
    dues?.owner?.name ||
    manualOpt?.payeeName ||
    settlement.accountHolderName ||
    dues?.property?.name ||
    'PG Stay';

  // Format amount for standard NPCI UPI intent (must be positive number with 2 decimal places, e.g. 315.00)
  const formattedAmount = payableAmount > 0 ? payableAmount.toFixed(2) : '';
  const note = `PG Stay ${dues?.tenant?.name || ''} ${dues?.period?.label || ''}`.trim() || `Rent ${payeeName}`;

  // Always generate live UPI Intent URL with the actual selected payableAmount
  const upiIntentUrl = upiId
    ? `upi://pay?pa=${encodeURIComponent(upiId)}&pn=${encodeURIComponent(payeeName)}${formattedAmount ? `&am=${formattedAmount}` : ''}&cu=INR&tn=${encodeURIComponent(note)}`
    : null;

  // Always render dynamic QR matching the live payable amount, fallback to static backend image if no UPI ID
  const qrImageUrl =
    settlement.qrImageUrl ||
    (settlement as any)?.settlementQrImageUrl ||
    (settlement as any)?.settlementQrCodeUrl ||
    manualOpt?.qrImageUrl;
  const qrDisplayUrl = upiIntentUrl
    ? `https://api.qrserver.com/v1/create-qr-code/?size=300x300&data=${encodeURIComponent(upiIntentUrl)}`
    : qrImageUrl || (settlement.upiQrString ? `https://api.qrserver.com/v1/create-qr-code/?size=300x300&data=${encodeURIComponent(settlement.upiQrString)}` : null);
  const displayAccountNum =
    settlement.accountNumberMasked ||
    settlement.accountNumber ||
    settlement.settlementAccountNumber ||
    manualOpt?.bank?.accountNumberMasked;
  const displayIfsc = settlement.ifscCode || settlement.settlementIfsc || manualOpt?.bank?.ifscCode;
  const displayHolder =
    settlement.accountHolderName ||
    settlement.settlementAccountHolder ||
    manualOpt?.bank?.accountName ||
    dues?.owner?.name ||
    'PG Owner';
  const displayBank = settlement.bankName || settlement.settlementBankName || manualOpt?.bank?.bankName;
  const manualAvailable = Boolean(manualOpt?.available || upiId || displayAccountNum || qrDisplayUrl);
  const ownerPhone =
    (propertyDetails as any)?.owner?.phone ||
    (propertyDetails as any)?.owner?.mobileContactNumber ||
    (propertyDetails as any)?.property?.contactNumber ||
    (dues?.owner as any)?.phone ||
    '';

  const formattedPeriodLabel = formatPeriod(dues?.period?.label) || 'Current Stay';
  const formatDueTitlePeriod = (raw?: string | null): string => {
    const text = String(raw || '');
    return text.replace(/\((\d{1,2}\/\d{4}|\d{4}-\d{1,2})\)/g, (_, p) => {
      const full = formatPeriod(p);
      const short = full.replace(/^([A-Za-z]{3})[a-z]+\s+/, '$1 ');
      return `(${short})`;
    });
  };

  return (
    <BottomSheet
      open={isOpen}
      onClose={onClose}
      title={`Pay Rent & Dues (${formattedPeriodLabel})`}
      subtitle="Secure payment & rent receipt desk"
      icon={
        <div className="h-9 w-9 rounded-2xl bg-teal-50 dark:bg-teal-950/50 flex items-center justify-center text-primary border border-teal-100/80 dark:border-teal-800/50 shrink-0">
          <CreditCard className="h-4 w-4" />
        </div>
      }
    >
        {/* Content Container */}
        <div className="space-y-4">
          {/* Amount Due Card */}
          <div className="rounded-2xl bg-gradient-to-br from-teal-500/10 via-emerald-50/40 to-white dark:to-[#111827] dark:from-teal-500/15 dark:via-[#1F2937] dark:to-[#111827] p-4 border border-teal-200/80 dark:border-teal-800/50 shadow-xs flex items-center justify-between">
            <div>
              <span className="text-[11px] font-bold text-teal-800 dark:text-teal-200 uppercase tracking-wider">
                Total Selected Payable
              </span>
              <p className="text-2xl font-black text-[var(--text)] mt-0.5 tracking-tight">
                ₹{payableAmount.toLocaleString('en-IN')}
              </p>
            </div>
            <div className="text-right">
              <span className="inline-flex items-center gap-1 rounded-full bg-teal-100 dark:bg-teal-950/60 px-3 py-1 text-xs font-bold text-teal-900 dark:text-teal-200 border border-teal-200">
                <span className="h-1.5 w-1.5 rounded-full bg-teal-600 animate-pulse" />
                {`${selection.itemCount} Item(s)`}
              </span>
            </div>
          </div>

          {/* Interactive Itemized Selection Checklist */}
          <div className="rounded-2xl border border-gray-200/80 bg-[var(--surface-2)] p-3.5 space-y-2.5 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[var(--text)] font-bold text-xs uppercase tracking-wider">
                Select Items to Pay
              </span>
              <button
                type="button"
                onClick={() => {
                  const unpaid = selectAllUnpaid({
                    rentAmount: effectiveRent,
                    rentPaid,
                    securityAmount: effectiveSecurity,
                    securityPaid,
                    miscLines: individualDues,
                    miscFallbackAmount: effectiveMisc,
                    miscFallbackPaid,
                  });
                  setIncludeRent(unpaid.includeRent);
                  setIncludeSecurity(unpaid.includeSecurity);
                  setIncludeMisc(unpaid.includeMisc);
                  setSelectedDueIds(unpaid.selectedDueIds);
                }}
                className="text-[10px] font-bold text-primary hover:underline px-2 py-0.5 rounded bg-[var(--surface)] border border-[var(--border)] shadow-2xs shrink-0"
              >
                Select All
              </button>
            </div>

            <div className="space-y-1.5">
                {/* 1. Monthly Rent Option */}
                {effectiveRent > 0 && (
                  <div
                    role="checkbox"
                    aria-checked={selection.rentCounted}
                    aria-disabled={rentPaid}
                    onClick={() => {
                      if (rentPaid) return;
                      setIncludeRent(!includeRent);
                    }}
                    className={`grid grid-cols-[auto_1fr_auto] items-center gap-3 p-3 rounded-xl border transition-all ${
                      rentPaid
                        ? 'bg-[var(--surface)] border-[var(--border)] cursor-default'
                        : selection.rentCounted
                        ? 'bg-[var(--surface)] border-teal-500 shadow-xs cursor-pointer'
                        : 'bg-white/60 border-[var(--border)] opacity-60 hover:opacity-100 cursor-pointer'
                    }`}
                  >
                    <div className={`flex h-5 w-5 items-center justify-center rounded-md border transition-all shrink-0 ${
                      rentPaid
                        ? 'border-gray-200 bg-[var(--surface-2)]'
                        : selection.rentCounted
                        ? 'bg-primary border-primary text-white'
                        : 'border-gray-300 bg-[var(--surface)]'
                    }`}>
                      {selection.rentCounted && <Check className="h-3.5 w-3.5 stroke-[3]" />}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <Home className="h-3.5 w-3.5 text-primary shrink-0" />
                        <span className="font-bold text-[var(--text)] truncate">{dues?.lineItems?.rent?.title || 'Monthly Room Rent'}</span>
                      </div>
                      <span className="text-[11px] text-[var(--muted)] block truncate">{formattedPeriodLabel} cycle</span>
                    </div>
                    <div className="text-right shrink-0">
                      <span className="text-[15px] font-bold text-[var(--text)] tabular-nums block">₹{effectiveRent.toLocaleString('en-IN')}</span>
                      <span className={`text-[10px] font-bold ${rentPaid ? 'text-emerald-600' : 'text-amber-600'}`}>
                        {rentPaid ? 'Paid ✓' : 'Due'}
                      </span>
                    </div>
                  </div>
                )}

                {/* 2. Security Deposit Option */}
                {effectiveSecurity > 0 && (
                  <div
                    role="checkbox"
                    aria-checked={selection.securityCounted}
                    aria-disabled={securityPaid}
                    onClick={() => {
                      if (securityPaid) return;
                      setIncludeSecurity(!includeSecurity);
                    }}
                    className={`grid grid-cols-[auto_1fr_auto] items-center gap-3 p-3 rounded-xl border transition-all ${
                      securityPaid
                        ? 'bg-[var(--surface)] border-[var(--border)] cursor-default'
                        : selection.securityCounted
                        ? 'bg-[var(--surface)] border-teal-500 shadow-xs cursor-pointer'
                        : 'bg-white/60 border-[var(--border)] opacity-60 hover:opacity-100 cursor-pointer'
                    }`}
                  >
                    <div className={`flex h-5 w-5 items-center justify-center rounded-md border transition-all shrink-0 ${
                      securityPaid
                        ? 'border-gray-200 bg-[var(--surface-2)]'
                        : selection.securityCounted
                        ? 'bg-primary border-primary text-white'
                        : 'border-gray-300 bg-[var(--surface)]'
                    }`}>
                      {selection.securityCounted && <Check className="h-3.5 w-3.5 stroke-[3]" />}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <ShieldCheck className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                        <span className="font-bold text-[var(--text)] truncate">{dues?.lineItems?.securityDeposit?.title || 'Security Deposit'}</span>
                      </div>
                      <span className="text-[10px] text-[var(--muted)] block truncate">Refundable caution deposit</span>
                    </div>
                    <div className="text-right shrink-0">
                      <span className="text-[15px] font-bold text-[var(--text)] tabular-nums block">₹{effectiveSecurity.toLocaleString('en-IN')}</span>
                      <span className={`text-[10px] font-bold ${securityPaid ? 'text-emerald-600' : 'text-amber-600'}`}>
                        {securityPaid ? 'Secured ✓' : 'Deposit Due'}
                      </span>
                    </div>
                  </div>
                )}

                {/* 3. Miscellaneous & Utilities Option */}
                {effectiveMisc > 0 && (
                  <div className="space-y-1.5">
                    <div
                      role="checkbox"
                      aria-checked={selection.miscCounted}
                      aria-disabled={miscGroupSettled}
                      onClick={() => {
                        if (miscGroupSettled) return;
                        const nextState = !includeMisc;
                        setIncludeMisc(nextState);
                        if (nextState) {
                          setSelectedDueIds(unpaidDueLines(individualDues).map((due) => due.id));
                        } else {
                          setSelectedDueIds([]);
                        }
                      }}
                      className={`flex items-center justify-between gap-2 p-2.5 rounded-xl border transition-all ${
                        miscGroupSettled
                          ? 'bg-[var(--surface)] border-[var(--border)] cursor-default'
                          : selection.miscCounted
                          ? 'bg-[var(--surface)] border-teal-500 shadow-xs cursor-pointer'
                          : 'bg-white/60 border-[var(--border)] opacity-60 hover:opacity-100 cursor-pointer'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className={`flex h-5 w-5 items-center justify-center rounded-md border transition-all shrink-0 ${
                          miscGroupSettled
                            ? 'border-gray-200 bg-[var(--surface-2)]'
                            : selection.miscCounted
                            ? 'bg-primary border-primary text-white'
                            : 'border-gray-300 bg-[var(--surface)]'
                        }`}>
                          {selection.miscCounted && <Check className="h-3.5 w-3.5 stroke-[3]" />}
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <Zap className="h-3.5 w-3.5 text-amber-500 shrink-0" />
                            <span className="font-bold text-[var(--text)] truncate">{dues?.lineItems?.miscellaneous?.title || 'Utilities & Maintenance'}</span>
                          </div>
                          <span className="text-[10px] text-[var(--muted)] block truncate">
                            {individualDues.length > 0
                              ? `${selection.payableDueIds.length} of ${individualDues.length} item(s) selected`
                              : (dues?.lineItems?.miscellaneous?.description || 'Electricity & maintenance dues')}
                          </span>
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <span className="text-[15px] font-bold text-[var(--text)] block tabular-nums">
                          ₹{miscDisplayAmount.toLocaleString('en-IN')}
                        </span>
                        <span className={`text-[10px] font-bold ${miscGroupSettled ? 'text-emerald-600' : 'text-amber-600'}`}>
                          {miscGroupSettled ? 'Paid ✓' : 'Pending'}
                        </span>
                      </div>
                    </div>

                    {/* Indented Individual Dues Breakdown */}
                    {includeMisc && individualDues.length > 0 && (
                      <div className="pl-4 pt-1 space-y-1.5 animate-fade-in">
                        {individualDues.map((d) => {
                          const outstanding = lineOutstanding(d);
                          const linePaid = outstanding <= 0;
                          const isSelected = !linePaid && selectedDueIds.includes(d.id);
                          const shownAmount = linePaid ? Number(d.amount || 0) : outstanding;
                          return (
                            <div
                              key={d.id}
                              role="checkbox"
                              aria-checked={isSelected}
                              aria-disabled={linePaid}
                              onClick={(e) => {
                                e.stopPropagation();
                                if (linePaid) return;
                                if (isSelected) {
                                  const updated = selectedDueIds.filter((id) => id !== d.id);
                                  setSelectedDueIds(updated);
                                  if (updated.length === 0) setIncludeMisc(false);
                                } else {
                                  setSelectedDueIds([...selectedDueIds, d.id]);
                                }
                              }}
                              className={`flex items-center justify-between gap-2 p-2 rounded-xl border text-[11px] transition-all ${
                                linePaid
                                  ? 'bg-[var(--surface)] border-[var(--border)] cursor-default'
                                  : isSelected
                                  ? 'bg-amber-50 dark:bg-amber-950/40 border-amber-300 shadow-2xs cursor-pointer'
                                  : 'bg-[var(--surface)] border-[var(--border)] opacity-60 hover:opacity-100 cursor-pointer'
                              }`}
                            >
                              <div className="flex items-center gap-2 min-w-0">
                                <div className={`flex h-4 w-4 items-center justify-center rounded border transition-all shrink-0 ${
                                  linePaid
                                    ? 'border-gray-200 bg-[var(--surface-2)]'
                                    : isSelected
                                    ? 'bg-amber-500 border-amber-500 text-white'
                                    : 'border-gray-300 bg-[var(--surface)]'
                                }`}>
                                  {isSelected && <Check className="h-3 w-3 stroke-[3]" />}
                                </div>
                                <div className="min-w-0">
                                  <span className="font-bold text-[12.5px] text-[var(--text)] block truncate">{formatDueTitlePeriod(d.title)}</span>
                                  <span className="text-[10.5px] text-[var(--muted)] block truncate">
                                    {linePaid ? 'Paid ✓' : d.type}
                                  </span>
                                </div>
                              </div>
                              <span className="text-[15px] font-bold text-[var(--text)] tabular-nums shrink-0">₹{shownAmount.toLocaleString('en-IN')}</span>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}
              </div>
          </div>

          {/* Submission Success View */}
          {submissionSuccess ? (
            <div className="rounded-2xl bg-teal-50 dark:bg-teal-950/50 p-6 text-center border border-teal-200 animate-fade-in space-y-2">
              <CheckCircle2 className="h-14 w-14 text-primary mx-auto" />
              <h3 className="text-base font-bold text-[var(--text)]">
                {successType === 'cash' ? 'Cash Payment Submitted!' : 'Payment Submitted for Verification!'}
              </h3>
              <p className="text-xs text-[var(--muted)] max-w-sm mx-auto leading-relaxed">
                {successType === 'cash'
                  ? 'Your cash payment report has been sent to the PG manager. Once confirmed, your rent register and digital receipt will be updated automatically.'
                  : 'Your owner has been notified with your UTR reference. The rent register will update once reconciled.'}
              </p>
            </div>
          ) : (
            <>
              {/* Error banner */}
              {errorMessage && (
                <div className="flex items-center gap-2 rounded-xl bg-red-50 dark:bg-red-950/40 p-3 text-xs text-red-700 border border-red-200 animate-fade-in">
                  <AlertCircle className="h-4 w-4 flex-shrink-0 text-red-500" />
                  <span>{errorMessage}</span>
                </div>
              )}

              {/* MODE 1: ONLINE INSTANT GATEWAY */}
              {paymentMode === 'gateway' && (
                <div className="space-y-4 animate-fade-in">
                  {gatewayConfig.available ? (
                    <>
                      <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-xs space-y-3">
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-[var(--muted)]">Payment Method</span>
                          <span className="font-bold text-[var(--text)] flex items-center gap-1">
                            <Sparkles className="h-3.5 w-3.5 text-primary" />
                            Easebuzz Instant UPI
                          </span>
                        </div>
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-[var(--muted)]">Supported UPI Apps</span>
                          <span className="font-medium text-[var(--text)]">GPay • PhonePe • Paytm • BHIM</span>
                        </div>
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-[var(--muted)]">Settlement</span>
                          <span className="font-medium text-[var(--text)]">Direct to PG Owner Bank Account</span>
                        </div>
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-[var(--muted)]">Convenience Fee</span>
                          <span className="font-bold text-emerald-600">₹0 (Zero Extra Fee)</span>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={handleInitiateGateway}
                        disabled={isInitiatingGateway || payableAmount <= 0}
                        className="flex w-full items-center justify-center gap-2 rounded-xl bg-primary py-4 text-sm font-bold text-white shadow-lg shadow-primary/25 disabled:opacity-50 hover:bg-primary-dark active:scale-[0.98] transition-all tap-target"
                      >
                        {isInitiatingGateway ? (
                          <>
                            <Loader2 className="h-4 w-4 animate-spin" />
                            <span>Opening UPI Gateway...</span>
                          </>
                        ) : payableAmount <= 0 ? (
                          <span>Select an item to pay (₹0)</span>
                        ) : (
                          <>
                            <span>Pay ₹{payableAmount.toLocaleString('en-IN')} via Instant UPI</span>
                            <ArrowRight className="h-4 w-4" />
                          </>
                        )}
                      </button>

                      <p className="text-center text-[11px] text-[var(--muted)] flex items-center justify-center gap-1.5">
                        <ShieldCheck className="h-3.5 w-3.5 text-primary" />
                        256-bit encrypted checkout with instant receipt generation
                      </p>
                    </>
                  ) : manualAvailable ? (
                    <div className="rounded-2xl border border-amber-200 dark:border-amber-800/50 bg-amber-50 dark:bg-amber-950/40 p-4 space-y-3 text-center">
                      <AlertCircle className="h-7 w-7 text-amber-600 mx-auto" />
                      <div>
                        <h3 className="text-xs font-bold text-[var(--text)]">Online payment isn&apos;t set up by your PG yet</h3>
                        <p className="text-[11px] text-[var(--muted)] mt-1 leading-relaxed">
                          Online payment isn&apos;t set up by your PG yet. You can pay by UPI or cash and record it here.
                        </p>
                      </div>
                      {upiId && (
                        <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-xs font-mono font-bold text-[var(--text)]">
                          UPI ID: {upiId}
                        </div>
                      )}
                      <div className="flex flex-col sm:flex-row gap-2 justify-center pt-1">
                        <button
                          type="button"
                          onClick={() => setPaymentMode('upi')}
                          className="rounded-xl bg-primary px-4 py-2 text-xs font-bold text-white hover:bg-primary-dark shadow-xs transition-all flex items-center justify-center gap-1.5"
                        >
                          <QrCode className="h-3.5 w-3.5" />
                          <span>I&apos;ve paid – record payment</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setPaymentMode('cash')}
                          className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700 shadow-xs transition-all flex items-center justify-center gap-1.5"
                        >
                          <Banknote className="h-3.5 w-3.5" />
                          <span>Paid in Cash</span>
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="rounded-2xl border border-amber-200 dark:border-amber-800/50 bg-amber-50 dark:bg-amber-950/40 p-4 space-y-3 text-center">
                      <AlertCircle className="h-7 w-7 text-amber-600 mx-auto" />
                      <div>
                        <h3 className="text-xs font-bold text-[var(--text)]">Ask your PG owner how to pay</h3>
                        <p className="text-[11px] text-[var(--muted)] mt-1 leading-relaxed">
                          Online payment isn&apos;t set up by your PG yet, and no UPI/bank details are saved. Ask your PG owner how to pay, or record a cash handover below.
                        </p>
                      </div>
                      <div className="flex flex-col sm:flex-row gap-2 justify-center pt-1">
                        {ownerPhone && (
                          <a
                            href={`tel:${ownerPhone}`}
                            className="rounded-xl bg-primary px-4 py-2 text-xs font-bold text-white hover:bg-primary-dark shadow-xs transition-all flex items-center justify-center gap-1.5"
                          >
                            <Phone className="h-3.5 w-3.5" />
                            <span>Call owner</span>
                          </a>
                        )}
                        <button
                          type="button"
                          onClick={() => setPaymentMode('cash')}
                          className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700 shadow-xs transition-all flex items-center justify-center gap-1.5"
                        >
                          <Banknote className="h-3.5 w-3.5" />
                          <span>Paid in Cash</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* MODE 2: DIRECT UPI / UTR */}
              {paymentMode === 'upi' && (
                <form onSubmit={handleManualUpiSubmit} className="space-y-4 animate-fade-in">
                  {!gatewayConfig.available && (
                    <div className="rounded-xl border border-amber-200 dark:border-amber-800/50 bg-amber-50 dark:bg-amber-950/30 p-3 flex items-start justify-between gap-2 text-xs">
                      <div className="space-y-0.5">
                        <p className="font-bold text-[var(--text)]">
                          {manualAvailable ? 'Online payment isn\'t set up by your PG yet' : 'Ask your PG owner how to pay'}
                        </p>
                        <p className="text-[11px] text-[var(--muted)] leading-snug">
                          {manualAvailable
                            ? 'You can pay by UPI or cash and record it here.'
                            : 'Ask your PG owner how to pay, or record cash handover.'}
                        </p>
                      </div>
                      {!manualAvailable && ownerPhone && (
                        <a
                          href={`tel:${ownerPhone}`}
                          className="shrink-0 inline-flex items-center gap-1 rounded-lg bg-primary px-2.5 py-1.5 text-[11px] font-bold text-white"
                        >
                          <Phone className="h-3 w-3" /> Call owner
                        </a>
                      )}
                    </div>
                  )}
                  {/* Step 1: Direct Transfer Details */}
                  <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 space-y-3 shadow-xs">
                    <span className="text-[10px] font-bold text-[var(--muted)] uppercase tracking-wider block">
                      Step 1: Direct UPI / Bank Transfer
                    </span>

                    {/* QR Code Display */}
                    {Boolean(qrDisplayUrl) && (
                      <div className="flex flex-col items-center justify-center p-3 rounded-2xl bg-gray-50 dark:bg-[#1F2937] border border-gray-200/80 dark:border-[#273244]">
                        <div className="p-2 rounded-xl shadow-sm" style={{ backgroundColor: '#FFFFFF' }}>
                          <img
                            src={qrDisplayUrl!}
                            alt="Owner UPI QR Code"
                            className="h-44 w-44 object-contain rounded-lg"
                          />
                        </div>
                        <p className="text-[10px] text-[var(--muted)] mt-1.5 font-medium">Scan using any UPI app (GPay, PhonePe, Paytm)</p>
                      </div>
                    )}

                    {upiId ? (
                      <div className="space-y-2">
                        {upiIntentUrl && (
                          <a
                            href={upiIntentUrl}
                            className="flex items-center justify-center gap-2 rounded-xl bg-emerald-600 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-emerald-700 active:scale-95 transition-all tap-target"
                          >
                            <ExternalLink className="h-4 w-4" />
                            Open UPI App (GPay, PhonePe, Paytm)
                          </a>
                        )}

                        {/* Copy UPI ID */}
                        <div className="flex items-center justify-between rounded-xl bg-[var(--surface-2)] px-3.5 py-2.5 border border-[var(--border)]">
                          <div>
                            <span className="text-[10px] text-[var(--muted)] block">Owner UPI ID</span>
                            <span className="text-xs font-bold text-[var(--text)] font-mono break-anywhere">{upiId}</span>
                          </div>
                          <button
                            type="button"
                            onClick={() => copyToClipboard(upiId, 'upi')}
                            className="flex items-center gap-1 rounded-lg bg-[var(--surface)] px-2.5 py-1 text-xs font-semibold text-primary border border-[var(--border)] hover:bg-primary-50 tap-target"
                          >
                            {copiedField === 'upi' ? <Check className="h-3 w-3 text-emerald-600" /> : <Copy className="h-3 w-3" />}
                            {copiedField === 'upi' ? 'Copied' : 'Copy'}
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="text-xs text-[var(--muted)] bg-[var(--surface-2)] p-3 rounded-xl border border-gray-200/80">
                        Direct UPI not published. If you paid directly to owner's bank account or cash, submit your reference below.
                      </div>
                    )}

                    {/* Bank Details View (if owner added Bank Account) */}
                    {Boolean(displayAccountNum || displayIfsc) && (
                      <div className="rounded-xl border border-gray-200/80 bg-[var(--surface-2)] p-3 space-y-2 text-xs">
                        <span className="text-[10px] font-bold text-[var(--muted)] uppercase tracking-wider block flex items-center gap-1">
                          <Building2 className="h-3.5 w-3.5 text-[var(--muted)]" /> Bank Account Details
                        </span>
                        {displayBank && (
                          <div className="flex justify-between">
                            <span className="text-[var(--muted)]">Bank:</span>
                            <span className="font-semibold text-[var(--text)]">{displayBank}</span>
                          </div>
                        )}
                        {displayHolder && (
                          <div className="flex justify-between">
                            <span className="text-[var(--muted)]">Account Holder:</span>
                            <span className="font-semibold text-[var(--text)]">{displayHolder}</span>
                          </div>
                        )}
                        {displayAccountNum && (
                          <div className="flex justify-between items-center">
                            <span className="text-[var(--muted)]">Account No:</span>
                            <div className="flex items-center gap-1.5">
                              <span className="font-mono font-bold text-[var(--text)]">{displayAccountNum}</span>
                              <button
                                type="button"
                                onClick={() => copyToClipboard(displayAccountNum, 'acc')}
                                className="text-primary hover:text-primary-dark p-0.5"
                                title="Copy Account Number"
                              >
                                {copiedField === 'acc' ? <Check className="h-3 w-3 text-emerald-600" /> : <Copy className="h-3 w-3" />}
                              </button>
                            </div>
                          </div>
                        )}
                        {displayIfsc && (
                          <div className="flex justify-between items-center">
                            <span className="text-[var(--muted)]">IFSC Code:</span>
                            <div className="flex items-center gap-1.5">
                              <span className="font-mono font-bold text-[var(--text)]">{displayIfsc}</span>
                              <button
                                type="button"
                                onClick={() => copyToClipboard(displayIfsc, 'ifsc')}
                                className="text-primary hover:text-primary-dark p-0.5"
                                title="Copy IFSC"
                              >
                                {copiedField === 'ifsc' ? <Check className="h-3 w-3 text-emerald-600" /> : <Copy className="h-3 w-3" />}
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Step 2: Upload Proof & UTR */}
                  <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 space-y-3 shadow-xs">
                    <span className="text-[10px] font-bold text-[var(--muted)] uppercase tracking-wider block">
                      Step 2: Submit Payment Confirmation
                    </span>

                    {/* Amount Paid */}
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="text-[11px] font-semibold text-[var(--muted)]">
                          Amount Paid (₹)
                        </label>
                        <span className="text-[10px] text-teal-700 font-semibold">
                          {getSelectedPurposeText()}
                        </span>
                      </div>
                      <input
                        type="text"
                        readOnly
                        value={`₹${payableAmount.toLocaleString('en-IN')}`}
                        className="w-full rounded-xl border border-[var(--border)] bg-gray-100 dark:bg-[#1E293B] px-3.5 py-2.5 text-xs font-bold text-[var(--text)] select-none"
                      />
                    </div>

                    {/* 12-digit UTR Input */}
                    <div>
                      <label className="block text-[11px] font-semibold text-[var(--muted)] mb-1">
                        12-digit UTR / Ref Number <span className="font-normal">(Optional if screenshot attached)</span>
                      </label>
                      <input
                        type="text"
                        maxLength={12}
                        placeholder="e.g. 429182749102"
                        value={utrNumber}
                        onChange={(e) => setUtrNumber(e.target.value.replace(/\D/g, ''))}
                        className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-2)] px-3.5 py-2.5 text-xs font-mono font-semibold text-[var(--text)] focus:border-primary focus:bg-white focus:outline-none"
                      />
                      <p className="text-[10px] text-[var(--muted)] mt-1">Found in your payment app as UPI Transaction ID or Ref ID.</p>
                    </div>

                    {/* Screenshot File Upload */}
                    <div>
                      <label className="block text-[11px] font-semibold text-[var(--muted)] mb-1">
                        Payment Screenshot / Receipt <span className="font-normal">(Optional if UTR provided)</span>
                      </label>
                      <label className="flex flex-col items-center justify-center rounded-xl border-2 border-dashed border-[var(--border)] bg-[var(--surface-2)] p-4 cursor-pointer hover:border-primary hover:bg-teal-50/30 transition-all">
                        <Upload className="h-5 w-5 text-primary mb-1" />
                        <span className="text-xs font-semibold text-[var(--text)] text-center truncate max-w-[280px]">
                          {screenshotFile ? screenshotFile.name : 'Tap to upload screenshot'}
                        </span>
                        <span className="text-[10px] text-[var(--muted)] mt-0.5">PNG, JPG up to 10MB</span>
                        <input
                          type="file"
                          accept="image/*"
                          className="sr-only"
                          onChange={(e) => {
                            if (e.target.files?.[0]) {
                              setScreenshotFile(e.target.files[0]);
                            }
                          }}
                        />
                      </label>
                    </div>
                  </div>

                  {/* Submit Button */}
                  <button
                    type="submit"
                    disabled={submitting || uploading}
                    className="flex w-full items-center justify-center gap-2 rounded-xl bg-primary py-4 text-sm font-bold text-white shadow-lg shadow-primary/25 disabled:opacity-50 hover:bg-primary-dark active:scale-[0.98] transition-all tap-target"
                  >
                    {submitting || uploading ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        <span>Submitting Proof...</span>
                      </>
                    ) : (
                      'Submit Payment Proof'
                    )}
                  </button>
                </form>
              )}

              {/* MODE 3: PAID VIA CASH */}
              {paymentMode === 'cash' && (
                <form onSubmit={handleCashSubmit} className="space-y-4 animate-fade-in">
                  <div className="rounded-2xl border border-emerald-100 bg-emerald-50 dark:bg-emerald-950/40 p-4 space-y-1.5 text-xs text-emerald-950">
                    <div className="flex items-center gap-2 font-bold text-emerald-800 dark:text-emerald-200">
                      <Banknote className="h-4 w-4 text-emerald-600" />
                      <span>In-Person Cash Payment</span>
                    </div>
                    <p className="text-[11px] text-emerald-800/80 leading-relaxed">
                      Handed cash directly to the PG owner or manager? Record your cash payment here. Once verified by the management, your rent ledger and official receipt will be updated.
                    </p>
                  </div>

                  <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 space-y-3.5 shadow-xs">
                    {/* Amount Paid */}
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-1.5">
                        <label className="text-[11.5px] font-semibold text-[var(--muted)]">
                          Cash Amount Paid (₹) <span className="text-red-500">*</span>
                        </label>
                        <button
                          type="button"
                          onClick={() => setCashAmount(dues?.totalPayable ?? payableAmount)}
                          className="rounded-full bg-[#E6F3F3] dark:bg-teal-950/60 border border-[#008080]/25 px-2.5 py-1 text-[10.5px] font-bold text-[#008080] dark:text-teal-300 hover:bg-[#CCE6E6] transition-colors cursor-pointer whitespace-nowrap"
                        >
                          Fill Full Due (₹{(dues?.totalPayable ?? payableAmount).toLocaleString('en-IN')})
                        </button>
                      </div>
                      <div className="relative">
                        <span className="absolute left-3.5 top-1/2 -translate-y-1/2 font-bold text-[var(--muted)] text-base">₹</span>
                        <input
                          type="number"
                          min="1"
                          placeholder="e.g. 5000"
                          value={cashAmount}
                          onChange={(e) => setCashAmount(e.target.value)}
                          required
                          className="w-full h-12 rounded-xl border border-[var(--border)] bg-[var(--surface-2)] pl-8 pr-3.5 text-lg font-bold tabular-nums text-[var(--text)] focus:border-[#008080] focus:bg-[var(--surface)] focus:outline-none"
                        />
                      </div>
                    </div>

                    {/* Handed Over To — compact dropdown */}
                    <div>
                      <label className="text-[11.5px] font-semibold text-[var(--muted)] mb-1.5 flex items-center gap-1.5">
                        <UserCheck className="h-3.5 w-3.5 text-[#008080]" />
                        <span>Handed Over To (Person / Desk)</span>
                        <span className="text-red-500">*</span>
                      </label>
                      {staffLoad === 'loading' ? (
                        <p className="rounded-xl border border-[var(--border)] bg-[var(--surface-2)] px-3.5 py-2.5 text-xs text-[var(--muted)]">
                          Loading PG staff…
                        </p>
                      ) : handoverStaff.length > 0 ? (
                        <div className="space-y-2">
                          <select
                            aria-label="Handed Over To"
                            value={cashRecipientOther ? '__OTHER__' : cashRecipient}
                            onChange={(e) => {
                              const val = e.target.value;
                              if (val === '__OTHER__') {
                                setCashRecipientOther(true);
                                setCashRecipient('');
                              } else {
                                setCashRecipientOther(false);
                                setCashRecipient(val);
                              }
                            }}
                            className="w-full h-11 rounded-xl border border-[var(--border)] bg-[var(--surface-2)] px-3.5 text-sm font-medium text-[var(--text)] focus:border-[#008080] focus:bg-[var(--surface)] focus:outline-none"
                          >
                            {handoverStaff.map((person) => {
                              const value = handoverRecipientLabel(person);
                              return (
                                <option key={value} value={value}>
                                  {person.name} · {person.role}
                                </option>
                              );
                            })}
                            <option value="__OTHER__">Other person…</option>
                          </select>
                          {cashRecipientOther && (
                            <input
                              type="text"
                              placeholder="Name of the person"
                              value={cashRecipient}
                              onChange={(e) => setCashRecipient(e.target.value)}
                              className="w-full h-11 rounded-xl border border-[var(--border)] bg-[var(--surface-2)] px-3.5 text-sm font-medium text-[var(--text)] focus:border-[#008080] focus:bg-[var(--surface)] focus:outline-none"
                            />
                          )}
                        </div>
                      ) : (
                        <div className="space-y-1.5">
                          <p className="rounded-xl border border-dashed border-[var(--border)] bg-[var(--surface-2)] px-3.5 py-2.5 text-[11px] text-[var(--muted)] leading-relaxed">
                            Enter the name of the person who received the cash.
                          </p>
                          <input
                            type="text"
                            placeholder="Name of the person"
                            value={cashRecipient}
                            onChange={(e) => setCashRecipient(e.target.value)}
                            className="w-full h-11 rounded-xl border border-[var(--border)] bg-[var(--surface-2)] px-3.5 text-sm font-medium text-[var(--text)] focus:border-[#008080] focus:bg-[var(--surface)] focus:outline-none"
                          />
                        </div>
                      )}
                    </div>

                    {/* Date of Payment */}
                    <div>
                      <label className="text-[11px] font-semibold text-[var(--muted)] mb-1 flex items-center gap-1.5">
                        <Calendar className="h-3.5 w-3.5 text-emerald-600" />
                        <span>Date of Cash Handover</span>
                      </label>
                      <NativeDatePicker
                        value={cashDate}
                        onChange={setCashDate}
                        max={getKolkataTodayYYYYMMDD(0)}
                        placeholder="dd/mm/yyyy"
                        className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-2)] px-3.5 py-2.5 text-xs font-medium text-[var(--text)] focus-within:border-emerald-600 focus-within:bg-white"
                      />
                    </div>

                    {/* Optional Paper Receipt Slip — compact row */}
                    <div>
                      <label className="block text-[11.5px] font-semibold text-[var(--muted)] mb-1.5">
                        Physical Cash Slip / Receipt Memo <span className="font-normal">(Optional)</span>
                      </label>
                      {cashReceiptFile ? (
                        <div className="flex items-center justify-between gap-2 rounded-xl border border-[#008080]/30 bg-[#E6F3F3]/60 dark:bg-teal-950/30 px-3 py-2.5">
                          <div className="flex items-center gap-2 min-w-0">
                            <FileText className="h-4 w-4 text-[#008080] shrink-0" />
                            <span className="text-xs font-semibold text-[var(--text)] truncate">
                              {cashReceiptFile.name}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => setCashReceiptFile(null)}
                            aria-label="Remove receipt"
                            className="flex h-7 w-7 items-center justify-center rounded-lg text-[var(--muted)] hover:bg-white/60 dark:hover:bg-slate-800 hover:text-red-600 shrink-0 cursor-pointer"
                          >
                            <X className="h-4 w-4" />
                          </button>
                        </div>
                      ) : (
                        <label className="flex items-center gap-3 rounded-xl border border-dashed border-[var(--border)] bg-[var(--surface-2)] px-3.5 py-3 cursor-pointer hover:border-[#008080] transition-all">
                          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#E6F3F3] dark:bg-teal-950/50 text-[#008080]">
                            <FileText className="h-4 w-4" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <span className="block text-xs font-semibold text-[var(--text)] truncate">
                              Upload paper receipt or signed voucher
                            </span>
                            <span className="block text-[10.5px] text-[var(--muted)]">PNG, JPG up to 10MB</span>
                          </div>
                          <input
                            type="file"
                            accept="image/*"
                            className="sr-only"
                            onChange={(e) => {
                              if (e.target.files?.[0]) {
                                setCashReceiptFile(e.target.files[0]);
                              }
                            }}
                          />
                        </label>
                      )}
                    </div>

                    {/* Additional Notes */}
                    <div>
                      <div className="flex justify-between items-center mb-1">
                        <label className="text-[11px] font-semibold text-[var(--muted)]">
                          Additional Note <span className="font-normal">(Optional)</span>
                        </label>
                        <span className={`text-[10px] tabular-nums font-mono ${cashNotes.length >= 254 ? "text-red-500 font-bold" : "text-[var(--muted)]"}`}>
                          {cashNotes.length}/254
                        </span>
                      </div>
                      <textarea
                        rows={2}
                        maxLength={254}
                        placeholder="e.g. Paid in full at reception desk during room inspection."
                        value={cashNotes}
                        onChange={(e) => setCashNotes(e.target.value.slice(0, 254))}
                        className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-2)] px-3.5 py-2 text-xs font-medium text-[var(--text)] focus:border-emerald-600 focus:bg-white focus:outline-none resize-none"
                      />
                    </div>
                  </div>

                  {/* Submit Button */}
                  <button
                    type="submit"
                    disabled={submitting || uploading}
                    className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 py-4 text-sm font-bold text-white shadow-lg shadow-emerald-600/25 disabled:opacity-50 hover:bg-emerald-700 active:scale-[0.98] transition-all tap-target"
                  >
                    {submitting || uploading ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        <span>Submitting Cash Report...</span>
                      </>
                    ) : (
                      <>
                        <Banknote className="h-4 w-4" />
                        <span>Confirm Cash Handover</span>
                      </>
                    )}
                  </button>
                </form>
              )}
            </>
          )}
        </div>

        <div className="shrink-0 border-t border-[var(--border)] bg-[var(--surface)] px-3 pt-2 pb-safe">
          <div className={`grid ${gatewayConfig.available ? 'grid-cols-3' : 'grid-cols-2'} gap-1 rounded-2xl bg-gray-100 dark:bg-[#1E293B] p-1.5 border border-gray-200/70 dark:border-slate-700/70`}>
            {gatewayConfig.available && (
              <button
                type="button"
                onClick={() => {
                  setPaymentMode('gateway');
                  setErrorMessage(null);
                }}
                className={`flex flex-col items-center justify-center gap-1 rounded-xl px-1 py-2 text-xs font-bold transition-all ${
                  paymentMode === 'gateway'
                    ? 'bg-[var(--surface)] text-primary shadow-sm ring-1 ring-black/5'
                    : 'text-[var(--muted)] hover:text-brandText hover:bg-white/50'
                }`}
              >
                <CreditCard className="h-4 w-4 flex-shrink-0" />
                <span className="text-center leading-tight">Instant UPI</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setPaymentMode('upi');
                setErrorMessage(null);
              }}
              className={`flex flex-col items-center justify-center gap-1 rounded-xl px-1 py-2 text-xs font-bold transition-all ${
                paymentMode === 'upi'
                  ? 'bg-[var(--surface)] text-primary shadow-sm ring-1 ring-black/5'
                  : 'text-[var(--muted)] hover:text-brandText hover:bg-white/50'
              }`}
            >
              <QrCode className="h-4 w-4 flex-shrink-0" />
              <span className="text-center leading-tight">Direct UPI / QR</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setPaymentMode('cash');
                setErrorMessage(null);
              }}
              className={`flex flex-col items-center justify-center gap-1 rounded-xl px-1 py-2 text-xs font-bold transition-all ${
                paymentMode === 'cash'
                  ? 'bg-[var(--surface)] text-emerald-700 shadow-sm ring-1 ring-black/5'
                  : 'text-[var(--muted)] hover:text-brandText hover:bg-white/50'
              }`}
            >
              <Banknote className="h-4 w-4 flex-shrink-0 text-emerald-600" />
              <span className="text-center leading-tight">Paid in Cash</span>
            </button>
          </div>
        </div>
    </BottomSheet>
  );
};
