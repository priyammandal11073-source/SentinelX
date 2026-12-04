import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { useAuth } from './AuthContext';
import { setAppReducedMotionOverride } from '../lib/motion';

export interface AnalystPreferences {
  density: 'comfortable' | 'compact';
  sidebarState: 'expanded' | 'collapsed';
  motionPreference: 'standard' | 'reduced';
  tableStriping: boolean;
  soundEnabled: boolean;
}

export const DEFAULT_ANALYST_PREFERENCES: AnalystPreferences = {
  density: 'comfortable',
  sidebarState: 'expanded',
  motionPreference: 'standard',
  tableStriping: true,
  soundEnabled: false,
};

function readStoredPreferences(storageKey: string): AnalystPreferences {
  if (typeof window === 'undefined') return DEFAULT_ANALYST_PREFERENCES;
  try {
    const raw = localStorage.getItem(storageKey);
    if (!raw) return DEFAULT_ANALYST_PREFERENCES;
    return { ...DEFAULT_ANALYST_PREFERENCES, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_ANALYST_PREFERENCES;
  }
}

interface PreferencesContextType {
  preferences: AnalystPreferences;
  updatePreferences: (patch: Partial<AnalystPreferences>) => void;
  resetPreferences: () => void;
}

const PreferencesContext = createContext<PreferencesContextType | undefined>(undefined);

export const PreferencesProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user } = useAuth();
  const storageKey = `sentinelx_prefs_${user?.id || 'guest'}`;

  const [preferences, setPreferences] = useState<AnalystPreferences>(() =>
    readStoredPreferences(storageKey),
  );

  // Reload user-scoped preferences when authenticated user changes
  useEffect(() => {
    setPreferences(readStoredPreferences(storageKey));
  }, [storageKey]);

  // Apply DOM attributes & motion override synchronously whenever preferences change
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const root = document.documentElement;
    root.dataset.density = preferences.density;
    root.dataset.motion = preferences.motionPreference;
    root.dataset.tableStriping = preferences.tableStriping ? 'true' : 'false';
    setAppReducedMotionOverride(preferences.motionPreference === 'reduced');
  }, [preferences.density, preferences.motionPreference, preferences.tableStriping]);

  const updatePreferences = useCallback(
    (patch: Partial<AnalystPreferences>) => {
      setPreferences((prev) => {
        const next: AnalystPreferences = { ...prev, ...patch };
        try {
          localStorage.setItem(storageKey, JSON.stringify(next));
        } catch {
          // Ignore quota errors
        }
        return next;
      });
    },
    [storageKey],
  );

  const resetPreferences = useCallback(() => {
    setPreferences(DEFAULT_ANALYST_PREFERENCES);
    try {
      localStorage.setItem(storageKey, JSON.stringify(DEFAULT_ANALYST_PREFERENCES));
    } catch {
      // Ignore quota errors
    }
  }, [storageKey]);

  return (
    <PreferencesContext.Provider value={{ preferences, updatePreferences, resetPreferences }}>
      {children}
    </PreferencesContext.Provider>
  );
};

export const usePreferences = (): PreferencesContextType => {
  const ctx = useContext(PreferencesContext);
  if (!ctx) {
    throw new Error('usePreferences must be used within a PreferencesProvider');
  }
  return ctx;
};
