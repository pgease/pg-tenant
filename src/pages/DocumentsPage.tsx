import React, { useState, useEffect } from 'react';
import {
  FileText,
  ArrowLeft,
  ShieldCheck,
  Download,
  Loader2,
  ExternalLink,
  CheckCircle2,
  Clock,
  AlertCircle,
  FileSignature,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { tenantService } from '../services/tenantService';
import { useAuth } from '../context/AuthContext';
import { formatDateToDDMMYYYY } from '../utils/dateUtils';
import { SoftBlock } from '../components/shared/UiKit';
import { mapFriendlyError } from '../lib/errorMessages';

export const DocumentsPage: React.FC = () => {
  const navigate = useNavigate();
  const { tenant, propertyDetails, isLinkedTenant } = useAuth();

  const [agreements, setAgreements] = useState<any[]>([]);
  const [kycData, setKycData] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const pullStartYRef = React.useRef<number | null>(null);

  const loadDocuments = async (isSoftRefresh = false) => {
    if (isSoftRefresh) setRefreshing(true);
    else setLoading(true);
    try {
      const [agrs, kyc] = await Promise.all([
        tenantService.getAgreements().catch(() => []),
        tenantService.getKycStatus().catch(() => null),
      ]);
      setAgreements(Array.isArray(agrs) ? agrs : []);
      setKycData(kyc);
    } catch {
      // Fallback
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    void loadDocuments(false);
    try {
      (window as any).PGEaseShell?.setPullEnabled?.(false);
    } catch {
      // ignore
    }
    const onVisible = () => {
      if (document.visibilityState === 'visible') {
        void loadDocuments(true);
      }
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      document.removeEventListener('visibilitychange', onVisible);
      try {
        (window as any).PGEaseShell?.setPullEnabled?.(true);
      } catch {
        // ignore
      }
    };
  }, []);

  const handleGenerateAndOpenLink = async () => {
    setRefreshing(true);
    try {
      const { apiClient } = await import('../services/apiClient');
      const res = await apiClient.post('/tenants/kyc/initiate', { mode: 'digilocker' });
      const link = res.data?.directLink || res.data?.redirectUrl;
      if (link) {
        setKycData((prev: any) => ({ ...(prev || {}), directLink: link, status: 'REQUESTED', kycError: null }));
        await openDigioUrl(link);
      } else {
        await loadDocuments(true);
      }
    } catch (err: any) {
      setKycData((prev: any) => ({
        ...(prev || {}),
        kycError: mapFriendlyError(err, 'Unable to create DigiLocker link'),
      }));
    } finally {
      setRefreshing(false);
    }
  };

  const pollTimerRef = React.useRef<number | null>(null);

  const startKycPolling = () => {
    if (pollTimerRef.current) window.clearInterval(pollTimerRef.current);
    let attempts = 0;
    pollTimerRef.current = window.setInterval(() => {
      attempts += 1;
      void loadDocuments(true);
      if (attempts >= 12 && pollTimerRef.current) {
        window.clearInterval(pollTimerRef.current);
        pollTimerRef.current = null;
      }
    }, 5000);
  };

  useEffect(() => {
    return () => {
      if (pollTimerRef.current) window.clearInterval(pollTimerRef.current);
    };
  }, []);

  const openDigioUrl = async (url: string) => {
    startKycPolling();
    try {
      const capBrowser = (window as any).Capacitor?.Plugins?.Browser;
      if (capBrowser?.open) {
        await capBrowser.open({ url });
        return;
      }
    } catch {
      // fallback to window.open
    }
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  // Determine true KYC Status (TW-03, TW-11)
  const rawStatus = (kycData?.status || '').toUpperCase();
  const isKycVerified = Boolean(
    kycData?.isKycVerified ||
    rawStatus === 'VERIFIED' ||
    rawStatus === 'COMPLETED'
  );
  const isRequested = rawStatus === 'REQUESTED' || rawStatus === 'ACTION_REQUIRED';
  const isInProgress = rawStatus === 'IN_PROGRESS' || rawStatus === 'INITIATED';
  const isFailed = rawStatus === 'FAILED' || rawStatus === 'REJECTED';

  const aadhaarLast4 =
    kycData?.verifiedDetails?.aadhaar?.last4 ||
    kycData?.aadhaarLast4 ||
    (tenant?.govtIdNumber ? tenant.govtIdNumber.slice(-4) : '');

  const verifiedResidentName =
    kycData?.verifiedDetails?.aadhaar?.name ||
    kycData?.nameAsPerAadhaar ||
    tenant?.name ||
    'Resident';

  return (
    <div
      className="space-y-4 pt-1 pb-6 animate-fade-in"
      onTouchStart={(e) => {
        const scrollContainer = e.currentTarget.closest('main');
        const scrollTop = scrollContainer ? scrollContainer.scrollTop : window.scrollY;
        if (scrollTop <= 2) {
          pullStartYRef.current = e.touches[0]?.clientY ?? null;
        }
      }}
      onTouchEnd={(e) => {
        const startY = pullStartYRef.current;
        pullStartYRef.current = null;
        const endY = e.changedTouches[0]?.clientY;
        if (startY !== null && endY !== undefined && endY - startY > 75 && !refreshing) {
          void loadDocuments(true);
        }
      }}
    >
      <div className="page-toolbar flex flex-wrap items-center justify-between gap-2">
        <button
          onClick={() => navigate(-1)}
          className="page-back flex items-center gap-1.5 text-xs font-semibold text-[var(--muted)] hover:text-brandText tap-target"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back</span>
        </button>

        <span className="rounded-full bg-teal-50 dark:bg-teal-950/50 px-3 py-1 text-xs font-bold text-primary">
          KYC & Legal
        </span>
      </div>

      {/* KYC Verification Status (TW-03, TW-11) */}
      {!isLinkedTenant ? (
        <div className="rounded-2xl border border-dashed border-[var(--border)] bg-[var(--surface-2)] p-5 text-center space-y-1.5">
          <ShieldCheck className="h-7 w-7 text-[var(--muted)] mx-auto" />
          <h3 className="text-xs font-bold text-[var(--text)]">Aadhaar KYC</h3>
          <p className="text-[11px] text-[var(--muted)] max-w-xs mx-auto">
            You are not linked to a PG yet. Once your PG owner adds you, your Aadhaar KYC status will appear here.
          </p>
        </div>
      ) : (
        <div className="space-y-4 pb-24">
          <div className="grid grid-cols-2 gap-3">
            <SoftBlock
              tone={isKycVerified ? 'green' : 'teal'}
              icon={<ShieldCheck className="h-4 w-4" />}
              title="Aadhaar KYC"
              subtitle={isKycVerified ? 'Verified' : isInProgress ? 'In Progress' : 'Pending'}
            />
            <SoftBlock
              tone={agreements.some((a: any) => String(a.status).toLowerCase() === 'signed') ? 'green' : 'indigo'}
              icon={<FileSignature className="h-4 w-4" />}
              title="Rent Agreement"
              subtitle={
                agreements.some((a: any) => String(a.status).toLowerCase() === 'signed')
                  ? 'Signed'
                  : agreements.length > 0
                  ? 'Pending sign'
                  : 'Not issued'
              }
            />
          </div>

          <div className="rounded-2xl border border-gray-100 dark:border-[#273244] bg-white dark:bg-[#111827] p-4 shadow-sm space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div
                className={`flex h-10 w-10 items-center justify-center rounded-2xl ${
                  isKycVerified
                    ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-300'
                    : isFailed
                    ? 'bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-300'
                    : isRequested
                    ? 'bg-amber-50 dark:bg-amber-950/50 text-amber-600 dark:text-amber-300'
                    : 'bg-teal-50 dark:bg-teal-950/50 text-primary dark:text-teal-300'
                }`}
              >
                <ShieldCheck className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-xs font-bold text-brandText dark:text-[#F1F5F9]">Aadhaar KYC</h3>
                <p className="text-[11px] text-gray-400 dark:text-[#94A3B8]">DigiLocker Digital Verification</p>
              </div>
            </div>

            {isKycVerified ? (
              <span className="rounded-full bg-emerald-50 dark:bg-emerald-950/60 px-2.5 py-0.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-200 flex items-center gap-1">
                <CheckCircle2 className="h-3 w-3" />
                Verified
              </span>
            ) : isRequested ? (
              <span className="rounded-full bg-amber-50 dark:bg-amber-950/60 px-2.5 py-0.5 text-[10px] font-bold text-amber-700 dark:text-amber-200 flex items-center gap-1">
                <Clock className="h-3 w-3" />
                Action Required
              </span>
            ) : isInProgress ? (
              <span className="rounded-full bg-blue-50 dark:bg-blue-950/60 px-2.5 py-0.5 text-[10px] font-bold text-blue-700 dark:text-blue-200 flex items-center gap-1">
                <Loader2 className="h-3 w-3 animate-spin" />
                In Progress
              </span>
            ) : isFailed ? (
              <span className="rounded-full bg-rose-50 dark:bg-rose-950/60 px-2.5 py-0.5 text-[10px] font-bold text-rose-700 dark:text-rose-200 flex items-center gap-1">
                <AlertCircle className="h-3 w-3" />
                Failed
              </span>
            ) : (
              <span className="rounded-full bg-gray-100 dark:bg-[#1E293B] px-2.5 py-0.5 text-[10px] font-bold text-gray-600 dark:text-[#CBD5E1]">
                Not Requested Yet
              </span>
            )}
          </div>

          {/* 3-step KYC progress indicator */}
          <div className="grid grid-cols-3 gap-1.5 rounded-xl bg-gray-50 dark:bg-[#1E293B] p-2 text-[10px] font-semibold">
            <div className={`flex items-center justify-center gap-1 rounded-lg py-1 ${isRequested && !isInProgress && !isKycVerified ? 'animate-pulse bg-teal-100 dark:bg-teal-900/60 text-[#008080] dark:text-teal-200' : isRequested || isInProgress || isKycVerified ? 'bg-teal-50 dark:bg-teal-950/60 text-[#008080] dark:text-teal-200' : 'text-gray-400 dark:text-[#64748B]'}`}>
              <span>1. Requested</span>
            </div>
            <div className={`flex items-center justify-center gap-1 rounded-lg py-1 ${isInProgress && !isKycVerified ? 'animate-pulse bg-teal-100 dark:bg-teal-900/60 text-[#008080] dark:text-teal-200' : isInProgress || isKycVerified ? 'bg-teal-50 dark:bg-teal-950/60 text-[#008080] dark:text-teal-200' : 'text-gray-400 dark:text-[#64748B]'}`}>
              <span>2. DigiLocker</span>
            </div>
            <div className={`flex items-center justify-center gap-1 rounded-lg py-1 ${isKycVerified ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-200' : 'text-gray-400 dark:text-[#64748B]'}`}>
              <span>3. Verified</span>
            </div>
          </div>

          {isKycVerified ? (
            <div className="grid grid-cols-2 gap-2 border-t border-gray-50 dark:border-[#273244] pt-2.5 text-xs text-gray-600 dark:text-[#CBD5E1]">
              <div>
                <span className="text-[10px] text-gray-400 dark:text-[#94A3B8] block">Name on Aadhaar</span>
                <span className="font-semibold text-brandText dark:text-[#F1F5F9]">{verifiedResidentName}</span>
              </div>
              <div>
                <span className="text-[10px] text-gray-400 dark:text-[#94A3B8] block">Aadhaar Number</span>
                <span className="font-semibold text-brandText dark:text-[#F1F5F9]">
                  {aadhaarLast4 ? `•••• •••• ${aadhaarLast4}` : 'Verified via DigiLocker'}
                </span>
              </div>
              {kycData?.verifiedAt && (
                <div className="col-span-2 text-[10px] text-gray-400 dark:text-[#94A3B8] pt-1">
                  Verified on {formatDateToDDMMYYYY(kycData.verifiedAt)}
                </div>
              )}
            </div>
          ) : (
            <div className="border-t border-gray-50 dark:border-[#273244] pt-3 space-y-2.5">
              <p className="text-xs text-gray-600 dark:text-[#CBD5E1]">
                {isFailed
                  ? 'Previous verification attempt did not complete. Generate a fresh DigiLocker link to verify.'
                  : isInProgress
                  ? 'Verification is in progress. Tap below if you need to reopen DigiLocker.'
                  : 'Complete your digital Aadhaar verification securely via DigiLocker.'}
              </p>
              {kycData?.kycError && (
                <p className="text-[11px] font-medium text-rose-600 dark:text-rose-300">
                  Could not create KYC request – {kycData.kycError}
                </p>
              )}
              <div className="rounded-xl bg-teal-50/70 dark:bg-teal-950/30 border border-teal-100 dark:border-teal-900/50 px-3 py-2 text-[11px] text-teal-900 dark:text-teal-200">
                Government DigiLocker · 100% secure · Instant verification
              </div>
              <div className="flex items-center justify-between pt-1">
                <button
                  type="button"
                  disabled={refreshing}
                  onClick={() => void loadDocuments(true)}
                  className="text-[11px] font-semibold text-[#008080] dark:text-teal-300 underline disabled:opacity-60"
                >
                  {refreshing ? 'Refreshing...' : 'Refresh status'}
                </button>
                {kycData?.directLink && (
                  <button
                    type="button"
                    disabled={refreshing}
                    onClick={handleGenerateAndOpenLink}
                    className="text-[11px] font-semibold text-[#008080] dark:text-teal-300 underline disabled:opacity-60"
                  >
                    Get new link
                  </button>
                )}
              </div>
              <p className="text-[11px] text-gray-500 dark:text-[#94A3B8]">
                Your Aadhaar KYC data is handled securely as described in our{' '}
                <a
                  href="https://pgease.com/privacy-policy/tenants"
                  target="_blank"
                  rel="noreferrer"
                  className="text-[#008080] dark:text-teal-300 underline"
                >
                  Privacy Policy
                </a>
                .
              </p>
            </div>
          )}
          </div>

          {!isKycVerified && (
            <div className="fixed bottom-16 left-0 right-0 z-20 px-4 pb-2 pointer-events-none">
              <div className="max-w-md mx-auto pointer-events-auto">
                <button
                  type="button"
                  disabled={refreshing}
                  onClick={() =>
                    kycData?.directLink
                      ? void openDigioUrl(kycData.directLink)
                      : void handleGenerateAndOpenLink()
                  }
                  className="inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-[#008080] py-3.5 text-sm font-bold text-white shadow-lg hover:bg-[#006666] disabled:opacity-60 transition-colors cursor-pointer"
                >
                  {refreshing ? <Loader2 className="h-4 w-4 animate-spin" /> : <ExternalLink className="h-4 w-4" />}
                  <span>{refreshing ? 'Opening DigiLocker...' : 'Continue to DigiLocker'}</span>
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Agreements Section (TW-14) */}
      <div className="space-y-2.5">
        <h3 className="text-xs font-bold text-[var(--text)] uppercase tracking-wider px-1">
          Rental Agreements
        </h3>

        {loading ? (
          <div className="flex flex-col items-center justify-center py-10">
            <Loader2 className="h-6 w-6 animate-spin text-primary mb-2" />
            <p className="text-xs text-[var(--muted)]">Loading documents...</p>
          </div>
        ) : agreements.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[var(--border)] bg-[var(--surface-2)] p-6 text-center space-y-2">
            <FileText className="h-8 w-8 text-[var(--muted)] mx-auto" />
            <p className="text-xs font-semibold text-[var(--text)]">No Agreement Added Yet</p>
            <p className="text-[11px] text-[var(--muted)] max-w-xs mx-auto">
              Your PG owner is preparing your rental agreement for {propertyDetails?.property?.name || 'your stay'}. Once generated, you can review and e-sign it here.
            </p>
          </div>
        ) : (
          agreements.map((doc, idx) => {
            const rawAgrStatus = (doc.status || '').toUpperCase();
            const isSigned = rawAgrStatus === 'SIGNED' || rawAgrStatus === 'COMPLETED' || Boolean(doc.isSigned);
            const signUrl = doc.signUrl || doc.signingUrl || doc.signingLink || doc.esignUrl || doc.link;
            const isReadyToSign =
              !isSigned &&
              (rawAgrStatus === 'SENT' ||
                rawAgrStatus === 'READY_TO_SIGN' ||
                rawAgrStatus === 'PENDING' ||
                rawAgrStatus === 'PENDING_SIGNATURE' ||
                rawAgrStatus === 'ESIGN_SENT' ||
                rawAgrStatus === 'INITIATED' ||
                Boolean(signUrl));
            const downloadUrl = doc.signedPdfUrl || doc.pdfUrl || doc.url;

            return (
              <div
                key={doc.id || idx}
                className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-sm space-y-3"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-teal-50 dark:bg-teal-950/50 text-primary">
                      <FileSignature className="h-5 w-5" />
                    </div>
                    <div>
                      <h4 className="text-xs font-bold text-[var(--text)]">{doc.title || 'Room Lease Agreement'}</h4>
                      <p className="text-[11px] text-[var(--muted)]">
                        {doc.startDate
                          ? `Valid from ${formatDateToDDMMYYYY(doc.startDate)}`
                          : 'Active Tenancy'}
                      </p>
                    </div>
                  </div>

                  {isSigned ? (
                    <span className="rounded-full bg-emerald-50 dark:bg-emerald-950/40 px-2.5 py-0.5 text-[10px] font-bold text-emerald-700">
                      Signed
                    </span>
                  ) : isReadyToSign ? (
                    <span className="rounded-full bg-amber-50 dark:bg-amber-950/40 px-2.5 py-0.5 text-[10px] font-bold text-amber-700">
                      Pending Signature
                    </span>
                  ) : (
                    <span className="rounded-full bg-gray-100 dark:bg-[#1E293B] px-2.5 py-0.5 text-[10px] font-bold text-[var(--text-2)]">
                      Draft
                    </span>
                  )}
                </div>

                {/* Key Terms */}
                {(doc.monthlyRent || doc.securityDeposit) && (
                  <div className="grid grid-cols-2 gap-2 rounded-xl bg-[var(--surface-2)] p-2.5 text-[11px] text-[var(--text-2)]">
                    <div>
                      <span className="text-[10px] text-[var(--muted)] block">Monthly Rent</span>
                      <span className="font-semibold text-[var(--text)]">₹{Number(doc.monthlyRent || 0).toLocaleString('en-IN')}</span>
                    </div>
                    <div>
                      <span className="text-[10px] text-[var(--muted)] block">Deposit</span>
                      <span className="font-semibold text-[var(--text)]">₹{Number(doc.securityDeposit || 0).toLocaleString('en-IN')}</span>
                    </div>
                  </div>
                )}

                {/* Action Button */}
                <div className="pt-1 flex items-center justify-end gap-2">
                  {isReadyToSign && signUrl && (
                    <a
                      href={signUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-xl bg-teal-600 px-3.5 py-2 text-xs font-bold text-white shadow-sm hover:bg-teal-700 transition-colors"
                    >
                      <span>View & Sign Agreement</span>
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  )}
                  {isReadyToSign && !signUrl && (
                    <span className="text-[11px] font-medium text-amber-700">
                      Signing link is being prepared. Ask your owner to resend if needed.
                    </span>
                  )}

                  {isSigned && downloadUrl && (
                    <a
                      href={downloadUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-xs font-bold text-primary hover:bg-gray-50 shadow-sm transition-colors"
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>Download Signed PDF</span>
                    </a>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
