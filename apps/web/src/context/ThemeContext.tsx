import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import type { SentinelXTheme } from '../types/sentinelx-hud';

type Theme = SentinelXTheme;

interface ThemeContextType {
  theme: Theme;
  chosenTheme: Theme;
  getChosenTheme: () => Theme;
  toggleTheme: () => void;
  setTheme: (theme: Theme) => void;
}

const STORAGE_KEY = 'sentinelx_theme';
const THEME_WAVE_DELAY_MS = 800;

function readInitialTheme(): Theme {
  if (typeof window !== 'undefined') {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved === 'light' || saved === 'dark') {
        return saved;
      }
    } catch {
      // Ignore storage access errors
    }
    if (document.documentElement.getAttribute('data-theme') === 'light') {
      return 'light';
    }
  }
  return 'dark';
}

function applyDomTheme(nextTheme: Theme): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.classList.toggle('dark', nextTheme === 'dark');
  root.setAttribute('data-theme', nextTheme);
}

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const initialTheme = useMemo<Theme>(() => readInitialTheme(), []);
  const [theme, setThemeState] = useState<Theme>(initialTheme);
  const [chosenTheme, setChosenThemeState] = useState<Theme>(initialTheme);

  const chosenThemeRef = useRef<Theme>(initialTheme);
  const uiTimerRef = useRef<number | null>(null);

  // Apply saved theme immediately on first load before paint
  useLayoutEffect(() => {
    applyDomTheme(initialTheme);
  }, [initialTheme]);

  useEffect(() => {
    return () => {
      if (uiTimerRef.current !== null) {
        window.clearTimeout(uiTimerRef.current);
        uiTimerRef.current = null;
      }
    };
  }, []);

  const getChosenTheme = useCallback(() => chosenThemeRef.current, []);

  const setTheme = useCallback((newTheme: Theme) => {
    if (uiTimerRef.current !== null) {
      window.clearTimeout(uiTimerRef.current);
      uiTimerRef.current = null;
    }

    chosenThemeRef.current = newTheme;
    setChosenThemeState(newTheme);

    try {
      localStorage.setItem(STORAGE_KEY, newTheme);
    } catch {
      // Ignore storage access errors
    }

    if (typeof window !== 'undefined' && window.SentinelXHUD) {
      window.SentinelXHUD.setTheme(newTheme);
    }

    const isLandingThreeWorld =
      typeof window !== 'undefined' &&
      (window.location.pathname === '/' || window.location.pathname === '');

    if (prefersReducedMotion() || isLandingThreeWorld) {
      applyDomTheme(newTheme);
      setThemeState(newTheme);
      return;
    }

    uiTimerRef.current = window.setTimeout(() => {
      uiTimerRef.current = null;
      applyDomTheme(newTheme);
      setThemeState(newTheme);
    }, THEME_WAVE_DELAY_MS);
  }, []);

  const toggleTheme = useCallback(() => {
    const nextTheme: Theme = chosenThemeRef.current === 'dark' ? 'light' : 'dark';
    setTheme(nextTheme);
  }, [setTheme]);

  const value = useMemo(
    () => ({
      theme,
      chosenTheme,
      getChosenTheme,
      toggleTheme,
      setTheme,
    }),
    [theme, chosenTheme, getChosenTheme, toggleTheme, setTheme]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
};

export const useTheme = () => {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return context;
};
