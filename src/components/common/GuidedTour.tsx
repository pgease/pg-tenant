import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { Sparkles, X } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

export interface TenantTourStep {
  id: string;
  selector: string;
  title: string;
  description: string;
}

export const TENANT_TOUR_STEPS: TenantTourStep[] = [
  {
    id: 'tenant-dues-card',
    selector: '[data-tour="tenant-dues-card"]',
    title: 'Your Stay & Rent Dues',
    description: 'See your current monthly rent balance and due date right on your dashboard.',
  },
  {
    id: 'tenant-record-payment',
    selector: '[data-tour="tenant-record-payment"]',
    title: 'Pay Rent or Record UTR',
    description: 'Pay online instantly or submit a manual UPI/UTR proof to your PG owner.',
  },
  {
    id: 'tenant-complaints',
    selector: '[data-tour="tenant-complaints"]',
    title: 'Complaints & Maintenance',
    description: 'Raise issues anytime and track live status updates from your PG manager.',
  },
  {
    id: 'tenant-food-menu',
    selector: '[data-tour="tenant-food-menu"]',
    title: 'Weekly Food Menu',
    description: 'Check today’s breakfast, lunch, and dinner dishes with live timings.',
  },
  {
    id: 'tenant-profile-notices',
    selector: '[data-tour="tenant-profile-notices"]',
    title: 'Profile, Notices & Help',
    description: 'Open your stay menu, Aadhaar KYC docs, PG notices, or replay this tour anytime.',
  },
];

interface StoredTourState {
  completed: boolean;
  step: number;
}

const REPLAY_EVENT = 'pgease:tenant-replay-tour';

export function tenantTourStorageKey(tenantId: string): string {
  return `pgease_tenant_tour_v1_${tenantId || 'guest'}`;
}

export function readTenantTourState(tenantId: string): StoredTourState {
  try {
    const raw = window.localStorage.getItem(tenantTourStorageKey(tenantId));
    if (!raw) return { completed: false, step: 0 };
    const parsed = JSON.parse(raw) as Partial<StoredTourState>;
    return {
      completed: Boolean(parsed.completed),
      step: typeof parsed.step === 'number' && parsed.step >= 0 ? parsed.step : 0,
    };
  } catch {
    return { completed: false, step: 0 };
  }
}

export function writeTenantTourState(tenantId: string, state: StoredTourState): void {
  try {
    window.localStorage.setItem(tenantTourStorageKey(tenantId), JSON.stringify(state));
  } catch {
    // ignore storage errors
  }
}

export function replayTenantTour(tenantId?: string | null): void {
  const id = String(tenantId || 'guest');
  writeTenantTourState(id, { completed: false, step: 0 });
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(REPLAY_EVENT));
  }
}

function findVisibleTarget(selector: string): HTMLElement | null {
  if (typeof document === 'undefined') return null;
  const candidates = Array.from(document.querySelectorAll<HTMLElement>(selector));
  for (const el of candidates) {
    const rect = el.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) return el;
  }
  return null;
}

export const GuidedTour: React.FC = () => {
  const location = useLocation();
  const { isAuthenticated, tenant } = useAuth();
  const userId = String(tenant?.id || tenant?.phone || (isAuthenticated ? 'auth' : ''));

  const [open, setOpen] = useState(false);
  const [stepIdx, setStepIdx] = useState(0);
  const [availableSteps, setAvailableSteps] = useState<TenantTourStep[]>([]);
  const [targetRect, setTargetRect] = useState<DOMRect | null>(null);
  const [replayNonce, setReplayNonce] = useState(0);
  const cardRef = useRef<HTMLDivElement | null>(null);

  const reducedMotion = useMemo(
    () =>
      typeof window !== 'undefined' &&
      Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches),
    [],
  );

  useEffect(() => {
    const onReplay = () => setReplayNonce((n) => n + 1);
    window.addEventListener(REPLAY_EVENT, onReplay);
    return () => window.removeEventListener(REPLAY_EVENT, onReplay);
  }, []);

  // Only start on Home ('/') after splash, onboarding, and dialogs are closed
  useEffect(() => {
    if (!userId || !isAuthenticated) {
      if (open) setOpen(false);
      return;
    }
    if (location.pathname !== '/') {
      if (open) setOpen(false);
      return;
    }

    const stored = readTenantTourState(userId);
    if (stored.completed) return;

    let attempts = 0;
    const tryStart = () => {
      if (document.querySelector('[role="status"][aria-label*="Loading PG Ease"]')) return false;
      if (document.querySelector('[role="dialog"], [aria-modal="true"]')) return false;
      try {
        if (window.localStorage.getItem('pgease_onboarding_carousel_seen') !== '1') {
          // Wait only if onboarding carousel DOM is visible
          if (document.querySelector('[data-onboarding-carousel]')) return false;
        }
      } catch {
        // ignore storage errors
      }
      attempts += 1;
      const visible = TENANT_TOUR_STEPS.filter((s) => findVisibleTarget(s.selector) !== null);
      const hasHomeCard = findVisibleTarget('[data-tour="tenant-dues-card"]') !== null;
      // Wait for HomePage data to finish loading so we don't lock onto only the bottom-nav tab ("1 OF 1").
      if (visible.length === 0) return false;
      if (!hasHomeCard && visible.length < 3 && attempts < 14) return false;
      const clampedStep = Math.min(stored.step, visible.length - 1);
      setAvailableSteps(visible);
      setStepIdx(clampedStep);
      setOpen(true);
      return true;
    };

    if (tryStart()) return;
    const interval = window.setInterval(() => {
      if (tryStart()) window.clearInterval(interval);
    }, 500);
    return () => window.clearInterval(interval);
  }, [userId, isAuthenticated, location.pathname, replayNonce, open]);

  const currentStep = availableSteps[stepIdx] ?? null;

  const measureTarget = useCallback(() => {
    if (!open || !currentStep) {
      setTargetRect(null);
      return;
    }
    const el = findVisibleTarget(currentStep.selector);
    if (!el) {
      setTargetRect(null);
      return;
    }
    setTargetRect(el.getBoundingClientRect());
  }, [open, currentStep]);

  useEffect(() => {
    if (!open || !currentStep) return;
    const el = findVisibleTarget(currentStep.selector);
    if (el && typeof el.scrollIntoView === 'function') {
      el.scrollIntoView({
        block: 'center',
        inline: 'nearest',
        behavior: reducedMotion ? 'auto' : 'smooth',
      });
    }
    const timer = window.setTimeout(
      () => {
        measureTarget();
        cardRef.current?.focus();
      },
      reducedMotion ? 20 : 180,
    );

    window.addEventListener('resize', measureTarget);
    window.addEventListener('scroll', measureTarget, true);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('resize', measureTarget);
      window.removeEventListener('scroll', measureTarget, true);
    };
  }, [open, currentStep, measureTarget, reducedMotion]);

  const finishTour = useCallback(() => {
    if (userId) {
      writeTenantTourState(userId, { completed: true, step: stepIdx });
    }
    setOpen(false);
  }, [userId, stepIdx]);

  const pauseTour = useCallback(() => {
    if (userId) {
      writeTenantTourState(userId, { completed: false, step: stepIdx });
    }
    setOpen(false);
  }, [userId, stepIdx]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        pauseTour();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [open, pauseTour]);

  if (!open || !currentStep || !targetRect) return null;

  const vw = typeof window !== 'undefined' ? window.innerWidth : 360;
  const vh = typeof window !== 'undefined' ? window.innerHeight : 760;
  const pad = 6;
  const cutTop = Math.max(8, targetRect.top - pad);
  const cutLeft = Math.max(8, targetRect.left - pad);
  const cutWidth = Math.min(vw - 16, targetRect.width + pad * 2);
  const cutHeight = Math.min(vh - 16, targetRect.height + pad * 2);

  const cardWidth = Math.min(320, vw - 24);
  const spaceBelow = vh - (cutTop + cutHeight);
  const placeBelow = spaceBelow >= 175 || cutTop < 175;
  const cardTop = placeBelow
    ? Math.min(vh - 180, cutTop + cutHeight + 12)
    : Math.max(12, cutTop - 170);
  const cardLeft = Math.max(12, Math.min(vw - cardWidth - 12, cutLeft + cutWidth / 2 - cardWidth / 2));

  const handleNext = () => {
    if (stepIdx + 1 >= availableSteps.length) {
      finishTour();
      return;
    }
    const nextIdx = stepIdx + 1;
    setStepIdx(nextIdx);
    if (userId) {
      writeTenantTourState(userId, { completed: false, step: nextIdx });
    }
  };

  const handleBack = () => {
    if (stepIdx <= 0) return;
    const prevIdx = stepIdx - 1;
    setStepIdx(prevIdx);
    if (userId) {
      writeTenantTourState(userId, { completed: false, step: prevIdx });
    }
  };

  return (
    <div className="fixed inset-0 z-[210] select-none" aria-live="polite">
      <div className="fixed inset-0 bg-transparent" onClick={pauseTour} aria-hidden="true" />

      <div
        className={`fixed rounded-2xl border-2 border-[var(--brand-600)] pointer-events-none ${
          reducedMotion ? '' : 'transition-all duration-200'
        }`}
        style={{
          top: cutTop,
          left: cutLeft,
          width: cutWidth,
          height: cutHeight,
          boxShadow: '0 0 0 9999px rgba(15, 23, 42, 0.62)',
        }}
      />

      <div
        ref={cardRef}
        role="dialog"
        aria-modal="true"
        aria-label={currentStep.title}
        tabIndex={-1}
        className={`fixed rounded-2xl bg-[var(--surface)] border border-[var(--border)] p-4 shadow-2xl text-[var(--text)] outline-none ${
          reducedMotion ? '' : 'transition-all duration-200'
        }`}
        style={{ top: cardTop, left: cardLeft, width: cardWidth }}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[var(--brand-accent)]">
            <Sparkles className="h-3.5 w-3.5" />
            <span>
              {stepIdx + 1} of {availableSteps.length}
            </span>
          </div>
          <button
            type="button"
            onClick={finishTour}
            aria-label="Skip tour"
            className="text-[var(--muted)] hover:text-[var(--text)] p-0.5 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <h3 className="mt-1.5 text-[15px] font-bold leading-snug">{currentStep.title}</h3>
        <p className="mt-1 text-[12.5px] text-[var(--text-2)] dark:text-[var(--muted)] leading-relaxed">
          {currentStep.description}
        </p>

        <div className="mt-4 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={finishTour}
            className="text-xs font-semibold text-[var(--muted)] hover:text-[var(--text)] cursor-pointer px-1 py-1"
          >
            Skip
          </button>

          <div className="flex items-center gap-2">
            {stepIdx > 0 && (
              <button
                type="button"
                onClick={handleBack}
                className="h-8 px-3 rounded-xl border border-[var(--tour-back-border)] bg-[var(--bg)] dark:bg-[var(--surface-2)] text-xs font-semibold text-[var(--text)] cursor-pointer"
              >
                Back
              </button>
            )}
            <button
              type="button"
              onClick={handleNext}
              className="h-8 px-3.5 rounded-xl bg-[var(--brand-600)] hover:bg-[var(--brand-700)] text-xs font-semibold text-white cursor-pointer"
            >
              {stepIdx + 1 >= availableSteps.length ? 'Done' : 'Next'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
