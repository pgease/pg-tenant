import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { NavLink, useNavigate } from 'react-router-dom';
import {
  X,
  LogOut,
  Search,
  Bookmark,
  Building2,
  Utensils,
  Bell,
  CreditCard,
  Receipt,
  MessageSquareWarning,
  Moon,
  Users,
  DoorOpen,
  FileText,
  User,
  HelpCircle,
  ShieldCheck,
  FileCheck,
  ChevronRight,
  LogIn,
  Phone,
  Megaphone,
  type LucideIcon,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { tenantService, type RentCollectionDetails } from '../../services/tenantService';
import { LogoutConfirmModal } from '../common/LogoutConfirmModal';
import {
  SUPPORT_PHONE_DISPLAY,
  SUPPORT_PHONE_TEL,
  supportWhatsAppUrl,
} from '../../config/links';

interface MobileDrawerProps {
  open: boolean;
  onClose: () => void;
}

type DrawerLinkItem =
  | { kind: 'route'; to: string; label: string; icon: LucideIcon; end?: boolean }
  | { kind: 'external'; href: string; label: string; icon: LucideIcon }
  | { kind: 'action'; onClick: () => void; label: string; icon: LucideIcon };

interface DrawerGroup {
  title: string;
  items: DrawerLinkItem[];
}

function formatINR(value: number): string {
  return `₹${Math.round(value).toLocaleString('en-IN')}`;
}

export const MobileDrawer: React.FC<MobileDrawerProps> = ({ open, onClose }) => {
  const { isAuthenticated, isLinkedTenant, tenant, propertyDetails, logout } = useAuth();
  const navigate = useNavigate();
  const [imgError, setImgError] = useState(false);
  const [showSupportModal, setShowSupportModal] = useState(false);
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);
  const [rentDues, setRentDues] = useState<RentCollectionDetails | null>(null);

  const rawPhoto =
    tenant?.profilePhotoUrl ||
    tenant?.photoUrl ||
    tenant?.imageUrl ||
    tenant?.selfieUrl ||
    tenant?.avatarUrl ||
    tenant?.kycInfo?.selfieUrl ||
    tenant?.kycInfo?.photoUrl ||
    tenant?.kycInfo?.verifiedDetails?.photo ||
    propertyDetails?.tenant?.profilePhotoUrl ||
    propertyDetails?.tenant?.photoUrl ||
    '';

  // Fixed Rules-of-Hooks: all hooks declared before any conditional early return
  useEffect(() => {
    setImgError(false);
  }, [rawPhoto]);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = previous;
    };
  }, [open, onClose]);

  useEffect(() => {
    if (!open || !isAuthenticated || !isLinkedTenant) return;
    let cancelled = false;
    tenantService
      .getRentDues()
      .then((res) => {
        if (!cancelled && res) setRentDues(res);
      })
      .catch(() => {
        // non-blocking; falls back to propertyDetails.roomTenant amounts
      });
    return () => {
      cancelled = true;
    };
  }, [open, isAuthenticated, isLinkedTenant]);

  if (!open) return null;

  const tenantPhoto =
    !imgError && typeof rawPhoto === 'string' && rawPhoto.trim() ? rawPhoto.trim() : '';

  const initials =
    (tenant?.name || 'GT')
      .split(' ')
      .filter(Boolean)
      .map((n: string) => n[0])
      .join('')
      .substring(0, 2)
      .toUpperCase() || 'GT';

  const tenantName = tenant?.name || (isAuthenticated ? 'PG Resident' : 'Guest Explorer');
  const tenantEmail = String(tenant?.email || propertyDetails?.tenant?.email || '').trim();

  const ownerInfo = (propertyDetails as any)?.owner || {
    phone: propertyDetails?.property?.contactNumber,
  };
  const rawOwnerPhone = String(
    ownerInfo?.phone ||
      ownerInfo?.mobileContactNumber ||
      propertyDetails?.property?.contactNumber ||
      '',
  ).trim();
  const cleanOwnerTel = rawOwnerPhone.replace(/[^\d+]/g, '');
  const ownerTelHref = cleanOwnerTel
    ? cleanOwnerTel.startsWith('+')
      ? `tel:${cleanOwnerTel}`
      : cleanOwnerTel.length === 10
        ? `tel:+91${cleanOwnerTel}`
        : `tel:${cleanOwnerTel}`
    : '';

  const rawMonthlyRent = Number(
    rentDues?.lineItems?.rent?.amount ??
      propertyDetails?.roomTenant?.rentAmount ??
      (propertyDetails?.roomTenant as any)?.monthlyRent ??
      (propertyDetails?.room as any)?.monthlyRent ??
      0,
  );
  const monthlyRent = Number.isFinite(rawMonthlyRent) && rawMonthlyRent > 0 ? rawMonthlyRent : 0;
  const rawDepositAmount = Number(
    rentDues?.lineItems?.securityDeposit?.amount ??
      propertyDetails?.roomTenant?.securityDeposit ??
      (propertyDetails?.roomTenant as any)?.depositAmount ??
      (propertyDetails?.room as any)?.securityDeposit ??
      0,
  );
  const depositAmount = Number.isFinite(rawDepositAmount) && rawDepositAmount > 0 ? rawDepositAmount : 0;
  const showStaySummary =
    isAuthenticated && isLinkedTenant && (monthlyRent > 0 || depositAmount > 0);

  const residentGroups: DrawerGroup[] = [
    {
      title: 'My stay',
      items: [
        { kind: 'route', to: '/my-pg', label: 'My PG', icon: Building2 },
        { kind: 'route', to: '/payments', label: 'Rent & Payments', icon: CreditCard },
        { kind: 'route', to: '/transactions', label: 'Transactions', icon: Receipt },
        { kind: 'route', to: '/food', label: 'Food Menu', icon: Utensils },
        { kind: 'route', to: '/announcements', label: 'Notice Board', icon: Megaphone },
      ],
    },
    {
      title: 'Requests',
      items: [
        { kind: 'route', to: '/complaints', label: 'Complaints', icon: MessageSquareWarning },
        { kind: 'route', to: '/guests', label: 'Guest Pass', icon: Users },
        { kind: 'route', to: '/night-out', label: 'Night Out', icon: Moon },
        { kind: 'route', to: '/notice', label: 'Notice Period', icon: DoorOpen },
      ],
    },
    {
      title: 'Account',
      items: [
        { kind: 'route', to: '/profile', label: 'Your Profile', icon: User },
        { kind: 'route', to: '/documents', label: 'Documents & KYC', icon: FileText },
        { kind: 'route', to: '/notifications', label: 'Notifications', icon: Bell },
      ],
    },
    {
      title: 'Help',
      items: [
        {
          kind: 'action',
          onClick: () => setShowSupportModal(true),
          label: 'Help & Support',
          icon: HelpCircle,
        },
        {
          kind: 'external',
          href: 'https://pgease.com/terms/tenants',
          label: 'Terms of Service',
          icon: FileCheck,
        },
        {
          kind: 'external',
          href: 'https://pgease.com/privacy-policy/tenants',
          label: 'Privacy Policy',
          icon: ShieldCheck,
        },
        {
          kind: 'external',
          href: 'https://pgease.com/refund-policy/tenants',
          label: 'Refund Policy',
          icon: FileText,
        },
      ],
    },
  ];

  const unlinkedOrGuestGroups: DrawerGroup[] = [
    {
      title: 'Explore',
      items: [
        { kind: 'route', to: '/search', label: 'PG Search', icon: Search },
        { kind: 'route', to: '/saved', label: 'Saved Properties', icon: Bookmark },
      ],
    },
    ...(isAuthenticated
      ? [
          {
            title: 'Account',
            items: [
              { kind: 'route', to: '/profile', label: 'Your Profile', icon: User },
              { kind: 'route', to: '/documents', label: 'Documents & KYC', icon: FileText },
              { kind: 'route', to: '/notifications', label: 'Notifications', icon: Bell },
            ] as DrawerLinkItem[],
          },
        ]
      : []),
    {
      title: 'Help',
      items: [
        {
          kind: 'action',
          onClick: () => setShowSupportModal(true),
          label: 'Help & Support',
          icon: HelpCircle,
        },
        {
          kind: 'external',
          href: 'https://pgease.com/terms/tenants',
          label: 'Terms of Service',
          icon: FileCheck,
        },
        {
          kind: 'external',
          href: 'https://pgease.com/privacy-policy/tenants',
          label: 'Privacy Policy',
          icon: ShieldCheck,
        },
        {
          kind: 'external',
          href: 'https://pgease.com/refund-policy/tenants',
          label: 'Refund Policy',
          icon: FileText,
        },
      ],
    },
  ];

  const groupsToRender = isAuthenticated && isLinkedTenant ? residentGroups : unlinkedOrGuestGroups;

  return createPortal(
    <div className="fixed inset-0 z-[100] animate-fade-in">
      {/* Dark Overlay */}
      <button
        type="button"
        className="absolute inset-0 bg-black/60 backdrop-blur-xs transition-opacity"
        aria-label="Close menu"
        onClick={onClose}
      />

      <aside
        role="dialog"
        aria-modal="true"
        aria-label="Tenant navigation menu"
        className="absolute inset-y-0 left-0 flex w-[min(85vw,328px)] flex-col bg-[var(--bg)] text-[var(--text)] shadow-2xl z-50 overflow-hidden"
      >
        {/* Teal Gradient Header with rounded bottom-right corner */}
        <div
          className="relative bg-gradient-to-br from-[var(--brand-600)] via-[var(--brand-mid)] to-[var(--brand-deep)] px-4 pb-4 text-white rounded-br-[28px] shrink-0 shadow-md"
          style={{ paddingTop: 'max(1rem, env(safe-area-inset-top))' }}
        >
          <div className="flex items-start justify-between gap-2">
            {isAuthenticated ? (
              <div className="flex items-center gap-3 min-w-0 flex-1">
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    navigate('/profile');
                  }}
                  className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border-2 border-white/35 bg-white/15 font-bold text-white text-base overflow-hidden shadow-inner"
                  aria-label="Go to profile"
                >
                  {tenantPhoto ? (
                    <img
                      src={tenantPhoto}
                      alt={tenantName}
                      className="h-full w-full object-cover"
                      onError={() => setImgError(true)}
                    />
                  ) : (
                    <span>{initials}</span>
                  )}
                </button>

                <div className="min-w-0 flex-1">
                  <h3 className="text-[15px] font-bold text-white truncate leading-tight">
                    {tenantName}
                  </h3>
                  {tenantEmail && (
                    <p className="text-[11.5px] text-white/85 truncate mt-0.5">{tenantEmail}</p>
                  )}
                  {!tenantEmail && isLinkedTenant && propertyDetails?.property?.name && (
                    <p className="text-[11.5px] text-white/85 truncate mt-0.5">
                      {propertyDetails.property.name}
                    </p>
                  )}
                </div>
              </div>
            ) : (
              <div className="flex items-center gap-3 min-w-0 flex-1">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-white/15 border border-white/25 font-bold text-white text-sm">
                  {initials}
                </div>
                <div className="min-w-0">
                  <h3 className="text-[15px] font-bold text-white truncate">Guest Explorer</h3>
                  <p className="text-[11.5px] text-white/80 truncate">Sign in to manage your stay</p>
                </div>
              </div>
            )}

            <div className="flex items-center gap-1.5 shrink-0">
              {isAuthenticated && isLinkedTenant && ownerTelHref && (
                <a
                  href={ownerTelHref}
                  className="flex h-8 w-8 items-center justify-center rounded-full bg-emerald-500 text-white hover:bg-emerald-600 shadow-sm transition-colors"
                  aria-label="Call PG owner"
                  title="Call owner"
                >
                  <Phone className="h-4 w-4" />
                </a>
              )}
              <button
                type="button"
                onClick={onClose}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-white/15 border border-white/20 text-white hover:bg-white/25 transition-colors"
                aria-label="Close menu"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Translucent Monthly Rent & Deposit panel */}
          {showStaySummary && (
            <div
              className={`mt-3.5 rounded-xl bg-white/12 border border-white/20 backdrop-blur-xs px-3 py-2 grid gap-2 ${
                monthlyRent > 0 && depositAmount > 0 ? 'grid-cols-2' : 'grid-cols-1'
              }`}
            >
              {monthlyRent > 0 && (
                <div className="min-w-0">
                  <p className="text-[10.5px] text-white/75 truncate">Monthly rent</p>
                  <p className="text-[13px] font-bold text-white tabular-nums truncate">
                    {formatINR(monthlyRent)}
                  </p>
                </div>
              )}
              {depositAmount > 0 && (
                <div className="min-w-0">
                  <p className="text-[10.5px] text-white/75 truncate">Deposit</p>
                  <p className="text-[13px] font-bold text-white tabular-nums truncate">
                    {formatINR(depositAmount)}
                  </p>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Scrollable Groups (soft rounded rows) */}
        <nav className="flex-1 overflow-y-auto px-3.5 py-4 space-y-5" aria-label="Menu sections">
          {groupsToRender.map((group) => (
            <div key={group.title} className="space-y-1.5">
              <p className="px-2 text-[11px] font-bold uppercase tracking-wider text-[var(--muted)]">
                {group.title}
              </p>
              <div className="space-y-1.5">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  if (item.kind === 'route') {
                    return (
                      <NavLink
                        key={item.to}
                        to={item.to}
                        end={item.end}
                        onClick={onClose}
                        className={({ isActive }) =>
                          `flex min-h-[46px] items-center justify-between gap-2.5 rounded-2xl border px-3 py-2 text-left transition-colors ${
                            isActive
                              ? 'bg-[var(--brand-tint)] dark:bg-teal-950/60 border-[var(--brand-600-a30)] text-[var(--brand-accent)] font-semibold'
                              : 'bg-[var(--surface)] border-[var(--border)] text-[var(--text)] hover:bg-[var(--hover-surface)]'
                          }`
                        }
                      >
                        {({ isActive }) => (
                          <>
                            <div className="flex items-center gap-3 min-w-0 flex-1">
                              <span
                                className={`h-8 w-8 rounded-xl flex items-center justify-center shrink-0 ${
                                  isActive
                                    ? 'bg-[var(--brand-600)] text-white'
                                    : 'bg-[var(--surface-2)] text-[var(--brand-accent)]'
                                }`}
                              >
                                <Icon className="h-4 w-4" strokeWidth={1.9} />
                              </span>
                              <span className="text-[13px] font-medium truncate">{item.label}</span>
                            </div>
                            <ChevronRight className="h-4 w-4 text-slate-400 shrink-0" />
                          </>
                        )}
                      </NavLink>
                    );
                  }

                  if (item.kind === 'external') {
                    return (
                      <a
                        key={item.label}
                        href={item.href}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex min-h-[46px] items-center justify-between gap-2.5 rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-[13px] font-medium text-[var(--text)] hover:bg-[var(--hover-surface)] transition-colors"
                      >
                        <div className="flex items-center gap-3 min-w-0 flex-1">
                          <span className="h-8 w-8 rounded-xl bg-[var(--surface-2)] text-[var(--brand-accent)] flex items-center justify-center shrink-0">
                            <Icon className="h-4 w-4" strokeWidth={1.9} />
                          </span>
                          <span className="truncate">{item.label}</span>
                        </div>
                        <ChevronRight className="h-4 w-4 text-slate-400 shrink-0" />
                      </a>
                    );
                  }

                  return (
                    <button
                      key={item.label}
                      type="button"
                      onClick={item.onClick}
                      className="flex w-full min-h-[46px] items-center justify-between gap-2.5 rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-left text-[13px] font-medium text-[var(--text)] hover:bg-[var(--hover-surface)] transition-colors"
                    >
                      <div className="flex items-center gap-3 min-w-0 flex-1">
                        <span className="h-8 w-8 rounded-xl bg-[var(--surface-2)] text-[var(--brand-accent)] flex items-center justify-center shrink-0">
                          <Icon className="h-4 w-4" strokeWidth={1.9} />
                        </span>
                        <span className="truncate">{item.label}</span>
                      </div>
                      <ChevronRight className="h-4 w-4 text-slate-400 shrink-0" />
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        {/* Pinned Full-Width Dark-Red Logout / Sign-In Footer */}
        <div
          className="border-t border-[var(--border)] bg-[var(--surface)] p-3.5 shrink-0"
          style={{ paddingBottom: 'max(0.875rem, env(safe-area-inset-bottom))' }}
        >
          {isAuthenticated ? (
            <button
              type="button"
              onClick={() => setShowLogoutConfirm(true)}
              className="flex w-full min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[var(--danger-solid)] hover:bg-[var(--danger-solid-hover)] py-2.5 text-[13px] font-semibold text-white transition-colors shadow-xs"
            >
              <LogOut className="h-4 w-4" />
              <span>Logout</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                onClose();
                navigate('/login');
              }}
              className="flex w-full min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[var(--brand-600)] hover:bg-[var(--brand-700)] py-2.5 text-[13px] font-bold text-white shadow-sm transition-colors"
            >
              <LogIn className="h-4 w-4" />
              <span>Sign In with OTP</span>
            </button>
          )}
        </div>
      </aside>

      {/* Quick Help & Support Modal */}
      {showSupportModal && (
        <div className="fixed inset-0 z-60 flex items-center justify-center bg-black/60 p-4 animate-fade-in">
          <div className="w-full max-w-sm rounded-2xl bg-[var(--surface)] text-[var(--text)] p-5 space-y-4 shadow-xl border border-[var(--border)]">
            <div className="flex items-center justify-between border-b border-[var(--border)] pb-2">
              <h3 className="text-sm font-bold">Help & Support</h3>
              <button
                type="button"
                onClick={() => setShowSupportModal(false)}
                className="text-[var(--muted)] hover:text-[var(--text)]"
                aria-label="Close support dialog"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="text-xs text-[var(--text-2)] leading-relaxed">
              Need assistance with finding a PG, your stay or rent payments?
            </p>
            <div className="space-y-2">
              <a
                href={supportWhatsAppUrl()}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-center gap-2 w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-sm"
              >
                <span>Chat on WhatsApp ({SUPPORT_PHONE_DISPLAY})</span>
              </a>
              <a
                href={SUPPORT_PHONE_TEL}
                className="flex items-center justify-center gap-2 w-full py-2.5 rounded-xl border border-[var(--border)] text-[var(--text)] hover:bg-[var(--hover-surface)] text-xs font-bold"
              >
                <span>Call Helpline ({SUPPORT_PHONE_DISPLAY})</span>
              </a>
            </div>
          </div>
        </div>
      )}

      <LogoutConfirmModal
        open={showLogoutConfirm}
        onCancel={() => setShowLogoutConfirm(false)}
        onConfirm={async () => {
          setShowLogoutConfirm(false);
          onClose();
          await logout();
          navigate('/login', { replace: true });
        }}
      />
    </div>,
    document.body,
  );
};
