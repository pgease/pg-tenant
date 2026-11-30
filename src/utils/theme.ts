import { syncStatusBarForTheme } from './statusBar';

export type ThemePreference = 'system' | 'light' | 'dark';
export type ResolvedTheme = 'light' | 'dark';

const STORAGE_KEY = 'pgease_theme';

export function getThemePreference(): ThemePreference {
  if (typeof window === 'undefined') return 'system';
  try {
    const val = localStorage.getItem(STORAGE_KEY) || localStorage.getItem('theme');
    if (val === 'light' || val === 'dark' || val === 'system') return val;
  } catch {
    // ignore
  }
  return 'system';
}

export function resolveTheme(pref: ThemePreference): ResolvedTheme {
  if (pref === 'light' || pref === 'dark') return pref;
  if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: dark)').matches) {
    return 'dark';
  }
  return 'light';
}

export function applyTheme(pref: ThemePreference): ResolvedTheme {
  const resolved = resolveTheme(pref);
  if (typeof document !== 'undefined') {
    const isDark = resolved === 'dark';
    const root = document.documentElement;
    root.classList.toggle('dark', isDark);
    root.setAttribute('data-theme', resolved);
    root.style.colorScheme = resolved;
    root.style.backgroundColor = isDark ? '#0B1220' : '#F8FAFC';
    const themeMeta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    if (themeMeta) {
      themeMeta.content = isDark ? '#111827' : '#FFFFFF';
    }
  }
  try {
    localStorage.setItem(STORAGE_KEY, pref);
    localStorage.setItem('theme', pref);
    const prefs = (window as any).Capacitor?.Plugins?.Preferences;
    if (prefs?.set) {
      void prefs.set({ key: STORAGE_KEY, value: pref });
    }
  } catch {
    // ignore storage errors
  }
  syncStatusBarForTheme(resolved);
  return resolved;
}

export async function hydrateTheme(): Promise<void> {
  if (typeof window === 'undefined') return;
  try {
    const prefs = (window as any).Capacitor?.Plugins?.Preferences;
    if (prefs?.get) {
      const res = await prefs.get({ key: STORAGE_KEY });
      if (res?.value === 'dark' || res?.value === 'light' || res?.value === 'system') {
        applyTheme(res.value);
        return;
      }
    }
    applyTheme(getThemePreference());
  } catch {
    applyTheme(getThemePreference());
  }
}

export function subscribeSystemTheme(onChange: (resolved: ResolvedTheme) => void): () => void {
  if (typeof window === 'undefined' || !window.matchMedia) return () => {};
  const mq = window.matchMedia('(prefers-color-scheme: dark)');
  const handler = () => {
    if (getThemePreference() === 'system') {
      onChange(applyTheme('system'));
    }
  };
  mq.addEventListener('change', handler);
  return () => mq.removeEventListener('change', handler);
}
