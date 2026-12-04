import type React from 'react';

export type HandshakeStage =
  | 'idle'
  | 'verifying-keys'
  | 'establishing-session'
  | 'mfa-required'
  | 'granted'
  | 'error';

export function getAuthThemeStyle(theme: 'light' | 'dark'): React.CSSProperties {
  if (theme === 'dark') {
    return {
      '--auth-canvas': 'transparent',
      '--auth-card-bg': 'rgba(11, 14, 22, 0.38)',
      '--auth-card-border': 'rgba(255, 255, 255, 0.16)',
      '--auth-input-bg': 'rgba(10, 12, 18, 0.66)',
      '--auth-text': '#F8FAFC',
      '--auth-muted': '#CBD5E1',
      '--auth-accent': '#DC2626',
      '--auth-accent-hover': '#B91C1C',
      '--auth-glow': 'rgba(220, 38, 38, 0.38)',
    } as React.CSSProperties;
  }

  return {
    '--auth-canvas': 'transparent',
    '--auth-card-bg': 'rgba(255, 255, 255, 0.56)',
    '--auth-card-border': 'rgba(15, 23, 42, 0.14)',
    '--auth-input-bg': 'rgba(255, 255, 255, 0.78)',
    '--auth-text': '#0F172A',
    '--auth-muted': '#334155',
    '--auth-accent': '#E11D48',
    '--auth-accent-hover': '#BE123C',
    '--auth-glow': 'rgba(225, 29, 72, 0.28)',
  } as React.CSSProperties;
}
