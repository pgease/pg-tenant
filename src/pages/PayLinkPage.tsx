import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { AlertCircle, Loader2, LogIn } from 'lucide-react';
import { apiClient } from '../services/apiClient';
import { useAuth } from '../context/AuthContext';
import { mapFriendlyError } from '../lib/errorMessages';

export const PayLinkPage: React.FC = () => {
  const { token } = useParams<{ token: string }>();
  const navigate = useNavigate();
  const { login } = useAuth();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    if (!token) {
      setError('Invalid payment link. Please log in to pay your dues.');
      return;
    }

    (async () => {
      try {
        const res = await apiClient.get<{
          valid: boolean;
          alreadyPaid?: boolean;
          tenant: { id: string; name?: string; phone?: string };
          roomTenantId: string;
          propertyId: string;
          amount: number;
          accessToken: string;
        }>(`/tenants/pay-link/${encodeURIComponent(token)}`);

        if (!active) return;
        const data = res.data;
        if (!data?.valid || !data?.accessToken) {
          setError('Invalid payment link. Please log in to pay your dues.');
          return;
        }

        await login(data.accessToken, '', data.tenant);
        if (!active) return;

        const qs = new URLSearchParams();
        if (data.roomTenantId) qs.set('due', data.roomTenantId);
        if (data.amount) qs.set('amount', String(data.amount));
        if (data.alreadyPaid) qs.set('alreadyPaid', '1');
        navigate(`/payments?${qs.toString()}`, { replace: true });
      } catch (err: any) {
        if (!active) return;
        setError(
          mapFriendlyError(
            err,
            'This payment link is invalid or has expired. Please log in to pay your dues.',
          ),
        );
      }
    })();

    return () => {
      active = false;
    };
  }, [token, login, navigate]);

  if (!error) {
    return (
      <div className="min-h-[70vh] flex flex-col items-center justify-center px-6 text-center gap-3">
        <Loader2 className="h-8 w-8 animate-spin text-[#008080]" />
        <p className="text-sm font-semibold text-[var(--text)]">Verifying your payment link...</p>
        <p className="text-xs text-[var(--muted)]">Opening your PG dues checkout</p>
      </div>
    );
  }

  return (
    <div className="min-h-[70vh] flex items-center justify-center px-5">
      <div className="w-full max-w-sm rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-6 text-center shadow-sm space-y-4">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-50 dark:bg-amber-950/40 text-amber-600">
          <AlertCircle className="h-6 w-6" />
        </div>
        <div className="space-y-1.5">
          <h2 className="text-base font-bold text-[var(--text)]">Payment Link Unavailable</h2>
          <p className="text-xs text-[var(--text-2)] leading-relaxed">{error}</p>
        </div>
        <button
          type="button"
          onClick={() => navigate(`/login?redirect=${encodeURIComponent('/payments')}`, { replace: true })}
          className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#008080] px-4 py-3 text-xs font-bold text-white shadow-sm hover:bg-[#006666] active:scale-[0.98] transition-all cursor-pointer"
        >
          <LogIn className="h-4 w-4" />
          <span>Login to pay</span>
        </button>
      </div>
    </div>
  );
};
