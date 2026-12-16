import React, { useState, useEffect, useRef } from 'react';
import { Outlet, useNavigate, useLocation, NavLink } from 'react-router-dom';
import { BottomTabBar } from './BottomTabBar';
import { MobileDrawer } from './MobileDrawer';
import { LogoutConfirmModal } from '../common/LogoutConfirmModal';
import { SplashScreen } from '../common/SplashScreen';
import { OnboardingCarousel } from '../common/OnboardingCarousel';
import { OfflineScreen } from '../common/OfflineScreen';
import { GuidedTour } from '../common/GuidedTour';
import { useNetworkStatus } from '../../hooks/useNetworkStatus';
import { isAppMode, initAppBridge } from '../../utils/appBridge';
import { useAuth } from '../../context/AuthContext';
import { tenantService } from '../../services/tenantService';
import { desktopNavItems, rootTabPaths } from '../../navigation/appMenu';
import { ArrowLeft, Bell, LogOut } from 'lucide-react';
import { Toaster } from '../ui/toaster';
import { setAppStatusBar, hideNativeSplash } from '../../utils/statusBar';
import { hydrateTheme, subscribeSystemTheme } from '../../utils/theme';

export const AppLayout: React.FC = () => {
  const { isOnline, checkConnection } = useNetworkStatus();
  const { isAuthenticated, tenant, propertyDetails, isLoading, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [inAppMode, setInAppMode] = useState<boolean>(false);
  const [showSplash, setShowSplash] = useState<boolean>(() => {
    if (typeof window === 'undefined' || !isAppMode()) return false;
    try {
      if (window.sessionStorage.getItem('pgease_tenant_splash_done') === '1') return false;
    } catch {
      return false;
    }
    const p = window.location.pathname;
    if (p.startsWith('/pay') || p.startsWith('/payments/result') || p.startsWith('/wa')) {
      return false;
    }
    return true;
  });

  useEffect(() => {
    if (!showSplash) return;
    try {
      window.sessionStorage.setItem('pgease_tenant_splash_done', '1');
    } catch {
      // ignore storage errors
    }
  }, [showSplash]);
  const [showOnboarding, setShowOnboarding] = useState<boolean>(() => {
    try {
      return localStorage.getItem('pgease_onboarding_carousel_seen') !== '1';
    } catch {
      return false;
    }
  });
  const [hasUnread, setHasUnread] = useState<boolean>(false);
  const [drawerOpen, setDrawerOpen] = useState<boolean>(false);
  const [logoutModalOpen, setLogoutModalOpen] = useState<boolean>(false);
  const [isScrolled, setIsScrolled] = useState<boolean>(false);
  const [headerAvatarError, setHeaderAvatarError] = useState<boolean>(false);
  const mainRef = useRef<HTMLElement | null>(null);

  const headerRawPhoto =
    tenant?.profilePhotoUrl ||
    tenant?.photoUrl ||
    tenant?.imageUrl ||
    tenant?.selfieUrl ||
    tenant?.avatarUrl ||
    tenant?.kycInfo?.selfieUrl ||
    tenant?.kycInfo?.photoUrl ||
    propertyDetails?.tenant?.profilePhotoUrl ||
    propertyDetails?.tenant?.photoUrl ||
    '';

  useEffect(() => {
    setHeaderAvatarError(false);
  }, [headerRawPhoto]);

  const headerPhotoUrl =
    !headerAvatarError && typeof headerRawPhoto === 'string' && headerRawPhoto.trim()
      ? headerRawPhoto.trim()
      : '';
  const headerInitials =
    (tenant?.name || 'GT')
      .split(' ')
      .filter(Boolean)
      .map((n: string) => n[0])
      .join('')
      .substring(0, 2)
      .toUpperCase() || 'GT';

  useEffect(() => {
    void hydrateTheme().then(() => {
      setAppStatusBar(true);
    });
    hideNativeSplash();
    const unsubTheme = subscribeSystemTheme(() => {
      setAppStatusBar(true);
    });
    const onScroll = () => {
      const y = window.scrollY || mainRef.current?.scrollTop || 0;
      setIsScrolled(y > 6);
    };
    const isNative = Boolean((window as any).Capacitor?.isNativePlatform?.());
    const onViewportResize = () => {
      if (isNative) return;
      const vv = window.visualViewport;
      const kbOpen = vv ? vv.height < window.innerHeight * 0.82 : false;
      document.body.classList.toggle('keyboard-open', kbOpen);
    };
    const kb = (window as any).Capacitor?.Plugins?.Keyboard;
    let showSub: any;
    let hideSub: any;
    if (kb?.addListener) {
      Promise.resolve(kb.addListener('keyboardWillShow', () => document.body.classList.add('keyboard-open'))).then((s) => {
        showSub = s;
      }).catch(() => {});
      Promise.resolve(kb.addListener('keyboardWillHide', () => document.body.classList.remove('keyboard-open'))).then((s) => {
        hideSub = s;
      }).catch(() => {});
    }
    window.addEventListener('scroll', onScroll, { passive: true });
    if (!isNative) {
      window.visualViewport?.addEventListener('resize', onViewportResize);
    }
    return () => {
      unsubTheme();
      window.removeEventListener('scroll', onScroll);
      window.visualViewport?.removeEventListener('resize', onViewportResize);
      try { showSub?.remove?.(); } catch {}
      try { hideSub?.remove?.(); } catch {}
      document.body.classList.remove('keyboard-open');
    };
  }, []);

  useEffect(() => {
    const refreshUnread = () => {
      if (!isAuthenticated) {
        setHasUnread(false);
        return;
      }
      tenantService
        .getNotificationsUnreadCount()
        .then((count) => setHasUnread(count > 0))
        .catch(() => {
          tenantService
            .getNotices()
            .then((data) => setHasUnread(Array.isArray(data) && data.length > 0))
            .catch(() => setHasUnread(false));
        });
    };
    refreshUnread();
    window.addEventListener('pgease:notifications-updated', refreshUnread);
    return () => window.removeEventListener('pgease:notifications-updated', refreshUnread);
  }, [isAuthenticated, location.pathname]);

  useEffect(() => {
    setDrawerOpen(false);
    mainRef.current?.scrollTo(0, 0);
    window.scrollTo(0, 0);
  }, [location.pathname]);

  useEffect(() => {
    const appModeActive = isAppMode();
    setInAppMode(appModeActive);

    // Initialize bridge back navigation
    const cleanupBridge = initAppBridge(() => {
      if (window.history.length > 1) {
        navigate(-1);
        return true;
      }
      return false;
    });

    return () => cleanupBridge();
  }, [navigate, isAuthenticated]);

  // Determine header title from path
  const getHeaderTitle = () => {
    const path = location.pathname;
    if (path === '/' || path === '/home') return 'PG Ease';
    if (path.startsWith('/search')) return 'Find PG';
    if (path.startsWith('/payments/history') || path.startsWith('/transactions')) return 'Transactions';
    if (path.startsWith('/payments')) return 'Payments';
    if (path.startsWith('/complaints')) return 'Complaints';
    if (path.startsWith('/night-out')) return 'Night Out';
    if (path.startsWith('/guests') || path.startsWith('/guest-entry')) return 'Guest Pass';
    if (path.startsWith('/food') || path.startsWith('/dining')) return 'Food & Dining';
    if (path.startsWith('/saved')) return 'Saved Properties';
    if (path.startsWith('/wifi')) return 'WiFi Credentials';
    if (path.startsWith('/announcements') || path.startsWith('/notices')) return 'Notice Board';
    if (path.startsWith('/notice-period') || path.startsWith('/notice')) return 'Notice Period';
    if (path.startsWith('/documents')) return 'Documents & KYC';
    if (path.startsWith('/notifications')) return 'Notifications';
    if (path.startsWith('/profile') || path.startsWith('/menu')) return 'Menu';
    if (path.startsWith('/my-pg')) return 'My PG';
    if (path.startsWith('/pg')) return 'PG Details';
    return 'PG Ease';
  };

  const hideTabBar = location.pathname.startsWith('/login') || location.pathname.startsWith('/auth');
  const isHome = location.pathname === '/' || location.pathname === '/home';
  const isDetail = location.pathname.startsWith('/pg/');
  const showAppBar = !location.pathname.startsWith('/login') && !isDetail;
  const showBack = showAppBar && !isHome && !rootTabPaths.has(location.pathname);

  const maskedPhone = tenant?.phone
    ? `${tenant.phone.slice(0, 2)}XXXXX${tenant.phone.slice(-3)}`
    : '';

  // Guests only see Dashboard, Explore PGs, and Saved Properties in the desktop sidebar
  const displayedNavItems = isAuthenticated
    ? desktopNavItems
    : desktopNavItems.filter((item) => item.group === 'home' || item.group === 'explore');

  return (
    <div className="min-h-dvh w-full bg-[#F8FAFC] dark:bg-[#0B1220] text-[#0F172A] dark:text-[#F1F5F9] flex flex-col lg:flex-row selection:bg-[#0F766E] selection:text-white">
      {/* Offline Screen Overlay */}
      {!isOnline && <OfflineScreen onRetry={checkConnection} />}

      {/* Splash Screen */}
      {showSplash && (
        <SplashScreen
          appName="PG Ease"
          tagline="Your Home Away From Home"
          hydrated={!isLoading}
          onComplete={() => setShowSplash(false)}
        />
      )}

      {/* App Mode Onboarding Carousel (waits until animated splash finishes) */}
      {!showSplash && showOnboarding && (
        <div data-onboarding-carousel>
          <OnboardingCarousel onComplete={() => setShowOnboarding(false)} />
        </div>
      )}

      {/* Desktop Left Sidebar Navigation */}
      {!hideTabBar && (
        <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 lg:border-r lg:border-[#E2E8F0] dark:lg:border-[#273244] lg:bg-white dark:lg:bg-[#111827] p-5 min-h-dvh justify-between overflow-hidden">
            <div className="space-y-6 flex-1 min-h-0 overflow-y-auto">
              {/* Brand Logo */}
              <div
                onClick={() => navigate('/')}
                className="cursor-pointer flex items-center gap-2 px-1"
              >
                <img
                  src="/assets/pgease-full-brand-logo.png"
                  alt="PG Ease"
                  className="h-8 w-auto object-contain"
                />
              </div>

              {/* Resident Profile Snapshot or Guest Card */}
              {isAuthenticated ? (
                <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-3.5 shadow-2xs space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold text-teal-700 uppercase tracking-wider">Resident</span>
                    {propertyDetails?.room?.roomNumber && (
                      <span className="text-[10px] font-bold text-[var(--muted)] bg-gray-100 dark:bg-[#1E293B] px-2 py-0.5 rounded-full">
                        Room {propertyDetails.room.roomNumber}
                      </span>
                    )}
                  </div>
                  <p className="text-sm font-bold text-[var(--text)] truncate">
                    {tenant?.name || 'Active Resident'}
                  </p>
                  {maskedPhone && (
                    <p className="phone-nowrap text-[11px] text-[var(--muted)] font-mono">
                      {maskedPhone}
                    </p>
                  )}
                </div>
              ) : (
                <div className="rounded-2xl border border-teal-100 bg-teal-50 dark:bg-teal-950/50 p-3.5 space-y-2.5">
                  <div className="flex items-center gap-2.5">
                    <div className="h-8 w-8 rounded-full bg-[#008080] text-white flex items-center justify-center font-bold text-xs shadow-xs">
                      G
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-[var(--text)] truncate">Guest Explorer</p>
                      <p className="text-[10px] text-[var(--muted)] truncate">Browse verified PGs</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => navigate('/login')}
                    className="w-full py-1.5 px-3 rounded-xl bg-[#008080] text-white text-xs font-semibold hover:bg-[#006b6b] transition-colors shadow-xs"
                  >
                    Sign In with OTP
                  </button>
                </div>
              )}

              {/* Nav Items List */}
              <nav className="space-y-1">
                {displayedNavItems.map((item) => {
                  const Icon = item.icon;
                  const desktopTourMap: Record<string, string> = {
                    '/': 'tenant-dues-card',
                    '/payments': 'tenant-record-payment',
                    '/complaints': 'tenant-complaints',
                    '/food': 'tenant-food-menu',
                    '/profile': 'tenant-profile-notices',
                  };
                  return (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      end={item.end}
                      data-tour={desktopTourMap[item.to]}
                      className={({ isActive }) =>
                        `flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-all ${
                          isActive
                            ? 'bg-[#008080] text-white shadow-sm'
                            : 'text-[var(--text-2)] hover:bg-white hover:text-gray-900'
                        }`
                      }
                    >
                      <Icon className="h-4 w-4 shrink-0" strokeWidth={2} />
                      <span>{item.label}</span>
                    </NavLink>
                  );
                })}
              </nav>
            </div>

            {/* Bottom Actions */}
            {isAuthenticated ? (
              <div className="pt-4 border-t border-gray-100 dark:border-[#273244]">
                <button
                  type="button"
                  onClick={() => setLogoutModalOpen(true)}
                  className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors"
                >
                  <LogOut className="h-4 w-4 shrink-0" />
                  <span>Log Out ({maskedPhone || 'Resident'})</span>
                </button>
              </div>
            ) : (
              <div className="pt-4 border-t border-[var(--border)]">
                <button
                  type="button"
                  onClick={() => navigate('/login')}
                  className="w-full flex items-center justify-center rounded-xl bg-[#008080] py-2.5 text-xs font-bold text-white shadow-sm hover:bg-[#006b6b] transition-colors"
                >
                  Sign In with OTP
                </button>
              </div>
            )}
          </aside>
        )}

        <MobileDrawer open={drawerOpen} onClose={() => setDrawerOpen(false)} />
        <GuidedTour />
        <LogoutConfirmModal
          open={logoutModalOpen}
          onCancel={() => setLogoutModalOpen(false)}
          onConfirm={async () => {
            setLogoutModalOpen(false);
            await logout();
            navigate('/login', { replace: true });
          }}
        />

        {/* Content Container */}
        <div className="flex-1 min-w-0 flex flex-col min-h-dvh bg-[#F8FAFC] dark:bg-[#0B1220] text-[#0F172A] dark:text-[#F1F5F9]">
          {showAppBar && (
            <header
              className={`sticky top-0 z-30 items-center gap-2 border-b border-[#E2E8F0] dark:border-[#273244] bg-white dark:bg-[#111827] text-[#0F172A] dark:text-[#F1F5F9] px-3 pt-safe min-h-[56px] transition-shadow ${
                isScrolled ? 'shadow-sm dark:shadow-[0_2px_10px_rgba(0,0,0,0.4)]' : ''
              } ${isHome ? 'flex lg:hidden' : 'flex'}`}
            >
              {showBack ? (
                <button
                  type="button"
                  onClick={() => {
                    if (window.history.length > 1) navigate(-1);
                    else navigate('/');
                  }}
                  className="flex min-h-[44px] min-w-[44px] shrink-0 items-center gap-1 rounded-xl px-2 text-sm font-semibold text-[#0F172A] dark:text-[#F1F5F9] hover:bg-slate-100 dark:hover:bg-[#1F2937]"
                  aria-label="Back"
                >
                  <ArrowLeft className="h-5 w-5" />
                  <span>Back</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setDrawerOpen(true)}
                  className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl hover:bg-slate-100 dark:hover:bg-[#1F2937] lg:hidden"
                  aria-label="Open menu"
                >
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#008080] text-white text-xs font-bold overflow-hidden border border-[#008080]/20">
                    {headerPhotoUrl ? (
                      <img
                        src={headerPhotoUrl}
                        alt={tenant?.name || 'Profile'}
                        onError={() => setHeaderAvatarError(true)}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <span>{headerInitials}</span>
                    )}
                  </span>
                </button>
              )}

              <div className="flex min-w-0 flex-1 items-center gap-2">
                {isHome ? (
                  <button
                    type="button"
                    onClick={() => navigate('/')}
                    className="flex min-h-[44px] min-w-0 items-center gap-2"
                    aria-label="PG Ease"
                  >
                    <img
                      src="/assets/pgease-full-brand-logo.png"
                      alt="PG Ease"
                      className="h-6 w-auto shrink-0 object-contain"
                    />
                    {isAuthenticated && propertyDetails?.property?.name && (
                      <span className="truncate text-xs font-semibold text-[#64748B] dark:text-[#94A3B8] border-l border-[#E2E8F0] dark:border-[#273244] pl-2">
                        {propertyDetails.property.name}
                      </span>
                    )}
                  </button>
                ) : (
                  <div className="flex min-w-0 items-center gap-2">
                    <button
                      type="button"
                      onClick={() => navigate('/')}
                      className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg overflow-hidden lg:hidden"
                      aria-label="Home"
                    >
                      <img
                        src="/assets/pgease-logo-icon.png"
                        alt="PG Ease"
                        className="h-6 w-6 object-contain rounded-md"
                      />
                    </button>
                    <h1 className="min-w-0 truncate text-[20px] font-semibold leading-tight text-[#0F172A] dark:text-[#F1F5F9]">
                      {getHeaderTitle()}
                    </h1>
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={() => navigate('/notifications')}
                className="relative flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl text-[#0F172A] dark:text-[#F1F5F9] hover:bg-slate-100 dark:hover:bg-[#1F2937]"
                title="Notifications"
                aria-label="Notifications"
              >
                <Bell className="h-5 w-5" strokeWidth={1.9} />
                {hasUnread && (
                  <span className="absolute top-2.5 right-2.5 h-2 w-2 rounded-full bg-red-500 ring-2 ring-white dark:ring-[#111827]" />
                )}
              </button>
            </header>
          )}

          <main
            ref={mainRef}
            className={`flex-1 overflow-x-clip overflow-y-visible max-w-6xl w-full mx-auto ${
              !location.pathname.startsWith('/login') ? 'px-4 py-4 sm:px-6' : ''
            } ${!hideTabBar ? 'pb-tabbar lg:pb-8' : 'pb-safe'}`}
          >
            <Outlet context={{ inAppMode }} />
          </main>
        </div>

        {!hideTabBar && <BottomTabBar />}
        <Toaster />
      </div>
  );
};
