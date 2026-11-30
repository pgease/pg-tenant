import type { ResolvedTheme } from './theme';

/**
 * Status Bar, Navigation Bar & Splash Screen helper for PG Ease Capacitor apps.
 * Safely no-ops on desktop / web browsers.
 */
export function syncStatusBarForTheme(resolved: ResolvedTheme): void {
  if (typeof window === 'undefined') return;
  const isDark = resolved === 'dark';

  try {
    (window as any).PGEaseTheme?.setTheme?.(isDark);
  } catch {
    // ignore
  }

  const statusBar = (window as any).Capacitor?.Plugins?.StatusBar;
  if (!statusBar) return;

  try {
    statusBar.setOverlaysWebView?.({ overlay: false });
    if (isDark) {
      statusBar.setBackgroundColor?.({ color: '#111827' });
      statusBar.setStyle?.({ style: 'DARK' });
    } else {
      statusBar.setBackgroundColor?.({ color: '#FFFFFF' });
      statusBar.setStyle?.({ style: 'LIGHT' });
    }
  } catch (err) {
    console.debug('StatusBar sync notice:', err);
  }
}

export function setAppStatusBar(isTeal: boolean = false): void {
  if (typeof window === 'undefined') return;
  if (isTeal) {
    const statusBar = (window as any).Capacitor?.Plugins?.StatusBar;
    if (!statusBar) return;
    try {
      statusBar.setOverlaysWebView?.({ overlay: false });
      statusBar.setBackgroundColor?.({ color: '#0F766E' });
      statusBar.setStyle?.({ style: 'DARK' });
    } catch {
      // ignore
    }
    return;
  }
  const isDark = document.documentElement.classList.contains('dark');
  syncStatusBarForTheme(isDark ? 'dark' : 'light');
}

export function hideNativeSplash(): void {
  if (typeof window === 'undefined') return;

  const tryHide = (): boolean => {
    try {
      const splash = (window as any).Capacitor?.Plugins?.SplashScreen;
      if (splash?.hide) {
        void splash.hide({ fadeOutDuration: 200 });
        return true;
      }
    } catch {
      // ignore
    }
    return false;
  };

  if (!tryHide()) {
    window.setTimeout(() => {
      tryHide();
    }, 120);
  }

  // Fallback timeout (2.5s) guarantees splash never stays stuck
  window.setTimeout(() => {
    tryHide();
  }, 2500);
}
