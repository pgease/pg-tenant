import React from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { Building2, LayoutGrid, Menu, Search } from 'lucide-react';

const FIGMA_TABS = [
  { to: '/', label: 'Dashboard', icon: LayoutGrid, end: true },
  { to: '/search', label: 'PG Search', icon: Search },
  { to: '/my-pg', label: 'My PG', icon: Building2 },
  { to: '/profile', label: 'Menu', icon: Menu, tourId: 'tenant-profile-notices' },
];

function triggerLightHaptic() {
  try {
    const haptics = (window as any).Capacitor?.Plugins?.Haptics;
    if (haptics?.impact) void haptics.impact({ style: 'LIGHT' });
  } catch {
    // ignore
  }
}

export const BottomTabBar: React.FC = () => {
  const location = useLocation();
  if (location.pathname.startsWith('/pg/')) return null;

  return (
    <nav
      aria-label="Bottom Navigation"
      className="ts-bottom-nav fixed bottom-[calc(env(safe-area-inset-bottom,0px)+12px)] left-3 right-3 z-30 mx-auto max-w-lg rounded-2xl border border-[#E2E8F0] dark:border-[#273244] bg-white/95 dark:bg-[#111827]/95 backdrop-blur-md shadow-[0_8px_24px_rgba(15,23,42,0.14)] dark:shadow-[0_8px_24px_rgba(0,0,0,0.45)] lg:hidden"
    >
      <div className="flex h-16 items-center justify-around px-2">
        {FIGMA_TABS.map((tab) => {
          const Icon = tab.icon;
          return (
            <NavLink
              key={tab.to}
              to={tab.to}
              end={tab.end}
              data-tour={tab.tourId}
              onClick={triggerLightHaptic}
              className={({ isActive }) =>
                `flex min-h-[44px] min-w-[44px] flex-1 flex-col items-center justify-center px-1 py-1 transition-colors ${
                  isActive
                    ? 'text-[#0F766E] dark:text-[#2DD4BF] font-semibold'
                    : 'text-[#64748B] dark:text-[#94A3B8] font-medium'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <span
                    className={`flex h-7 w-11 items-center justify-center rounded-full transition-colors ${
                      isActive ? 'bg-[#F0FDFA] dark:bg-[#2DD4BF]/15' : ''
                    }`}
                  >
                    <Icon className="h-5 w-5" strokeWidth={isActive ? 2.4 : 1.9} />
                  </span>
                  <span className="mt-0.5 w-full truncate text-center text-[11px] leading-tight tracking-tight">
                    {tab.label}
                  </span>
                </>
              )}
            </NavLink>
          );
        })}
      </div>
    </nav>
  );
};
