import type { ResolvedTheme } from './theme';

/**
 * Status Bar, Navigation Bar & Splash Screen helper for PG Ease Capacitor apps.
 * Safely no-ops on desktop / web browsers.
 */
export function syncStatusBarForTheme(resolved: ResolvedTheme): void {
  if (typeof window === 'undefined') return;
  const statusBar = (window as any).Capacitor?.Plugins?.StatusBar;
  if (!statusBar) return;

  try {
    statusBar.setOverlaysWebView?.({ overlay: false });
    if (resolved === 'dark') {
      // Dark header (#111827) -> DARK style gives light/white status bar icons
      statusBar.setBackgroundColor?.({ color: '#111827' });
      statusBar.setStyle?.({ style: 'DARK' });
    } else {
      // Light header (#FFFFFF) -> LIGHT style gives dark status bar icons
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
  try {
    const splash = (window as any).Capacitor?.Plugins?.SplashScreen;
    splash?.hide?.({ fadeOutDuration: 200 });
  } catch {
    // ignore
  }
}
