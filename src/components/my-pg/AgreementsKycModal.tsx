import React, { useState, useEffect } from 'react';
import { BottomSheet } from '../shared/UiKit';
import {
  FileCheck,
  ExternalLink,
  CheckCircle2,
  Clock,
  Loader2,
} from 'lucide-react';
import { tenantService } from '../../services/tenantService';
import { formatDateToDDMMYYYY } from '../../utils/dateUtils';

interface AgreementsKycModalProps {
  isOpen: boolean;
  onClose: () => void;
  tenantData?: any;
}

export const AgreementsKycModal: React.FC<AgreementsKycModalProps> = ({
  isOpen,
  onClose,
  tenantData,
}) => {
  const [agreements, setAgreements] = useState<any[]>([]);
  const [kycData, setKycData] = useState<any | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setLoading(true);
      Promise.all([
        tenantService.getAgreements().catch(() => []),
        tenantService.getKycStatus().catch(() => null),
      ])
        .then(([agrs, kyc]) => {
          setAgreements(Array.isArray(agrs) ? agrs : []);
          setKycData(kyc);
        })
        .finally(() => setLoading(false));
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const rawStatus = (kycData?.status || '').toUpperCase();
  const isKycVerified = Boolean(
    kycData?.isKycVerified ||
    rawStatus === 'VERIFIED' ||
    rawStatus === 'COMPLETED' ||
    tenantData?.isKycVerified
  );
  const isRequested = rawStatus === 'REQUESTED' || rawStatus === 'ACTION_REQUIRED';
  const isInProgress = rawStatus === 'IN_PROGRESS' || rawStatus === 'INITIATED';
  const isFailed = rawStatus === 'FAILED' || rawStatus === 'REJECTED';

  const aadhaarLast4 =
    kycData?.verifiedDetails?.aadhaar?.last4 ||
    kycData?.aadhaarLast4 ||
    '';

  return (
    <BottomSheet
      open={isOpen}
      onClose={onClose}
      title="Agreements & KYC Status"
      subtitle="Legal Documents & Identity Verification"
      icon={
        <div className="h-8 w-8 rounded-xl bg-teal-50 dark:bg-teal-950/50 flex items-center justify-center text-primary font-bold shrink-0">
          <FileCheck className="h-4 w-4" />
        </div>
      }
    >
        {/* Content */}
        <div className="space-y-4">
          {/* KYC Status Card */}
          <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-sm space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[var(--text)]">Aadhaar KYC (DigiLocker)</span>
              <span
                className={`flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                  isKycVerified
                    ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700'
                    : isFailed
                    ? 'bg-rose-50 dark:bg-rose-950/40 text-rose-700'
                    : isRequested
                    ? 'bg-amber-50 dark:bg-amber-950/40 text-amber-700'
                    : 'bg-gray-100 dark:bg-[#1E293B] text-[var(--text-2)]'
                }`}
              >
                {isKycVerified ? (
                  <>
                    <CheckCircle2 className="h-3 w-3" />
                    VERIFIED
                  </>
                ) : isRequested ? (
                  <>
                    <Clock className="h-3 w-3" />
                    ACTION REQUIRED
                  </>
                ) : isInProgress ? (
                  <>
                    <Loader2 className="h-3 w-3 animate-spin" />
                    IN PROGRESS
                  </>
                ) : isFailed ? (
                  <>FAILED</>
                ) : (
                  <>NOT REQUESTED YET</>
                )}
              </span>
            </div>
            <p className="text-xs text-[var(--muted)] leading-relaxed">
              {isKycVerified
                ? `Aadhaar verified via DigiLocker${aadhaarLast4 ? ` (•••• •••• ${aadhaarLast4})` : ''}.`
                : isRequested
                ? 'Your PG owner has requested digital Aadhaar verification via DigiLocker.'
                : isInProgress
                ? 'Verification in progress.'
                : isFailed
                ? 'Aadhaar verification failed. Please try again.'
                : 'Your PG owner has not requested DigiLocker KYC yet.'}
            </p>
            {isRequested && kycData?.directLink && (
              <a
                href={kycData.directLink}
                target="_blank"
                rel="noreferrer"
                className="mt-2 inline-flex items-center justify-center gap-1.5 w-full rounded-xl bg-amber-600 py-2 text-xs font-bold text-white shadow-sm hover:bg-amber-700"
              >
                <span>Complete DigiLocker KYC</span>
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            )}
          </div>

          {/* Rental Agreements Section */}
          <div className="space-y-2.5">
            <h3 className="text-xs font-bold text-[var(--muted)] uppercase tracking-wider px-1">
              Rental Agreement Documents
            </h3>

            {loading ? (
              <div className="flex items-center justify-center py-6">
                <Loader2 className="h-6 w-6 animate-spin text-primary" />
              </div>
            ) : agreements.length === 0 ? (
              <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface-2)] p-4 text-center">
                <FileCheck className="h-8 w-8 text-gray-300 mx-auto mb-1.5" />
                <p className="text-xs font-semibold text-[var(--text)]">Digital Agreement Active</p>
                <p className="text-[11px] text-[var(--muted)] mt-0.5">
                  Standard PG Ease tenancy terms apply to your assigned bed and room.
                </p>
              </div>
            ) : (
              agreements.map((agr, idx) => (
                <div
                  key={agr.id || idx}
                  className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-sm flex items-center justify-between"
                >
                  <div>
                    <h4 className="text-xs font-bold text-[var(--text)]">{agr.title || 'PG Tenancy Agreement'}</h4>
                    <p className="text-[11px] text-[var(--muted)] mt-0.5">
                      Valid through: {agr.endDate ? formatDateToDDMMYYYY(agr.endDate) : 'Active Stay'}
                    </p>
                  </div>
                  {agr.pdfUrl && (
                    <a
                      href={agr.pdfUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="flex items-center gap-1 rounded-xl bg-primary-50 px-3 py-1.5 text-xs font-bold text-primary hover:bg-primary-100 tap-target"
                    >
                      <span>PDF</span>
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
    </BottomSheet>
  );
};
