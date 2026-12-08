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
      '--auth-card-bg': 'rgba(18, 20, 26, 0.78)',
      '--auth-card-border': 'rgba(230, 232, 235, 0.12)',
      '--auth-input-bg': 'rgba(12, 14, 18, 0.82)',
      '--auth-text': '#E6E8EB',
      '--auth-muted': '#9CA3AF',
      '--auth-accent': '#DC2626',
      '--auth-accent-hover': '#B91C1C',
      '--auth-glow': 'rgba(220, 38, 38, 0.28)',
    } as React.CSSProperties;
  }

  return {
    '--auth-canvas': 'transparent',
    '--auth-card-bg': 'rgba(255, 255, 255, 0.84)',
    '--auth-card-border': 'rgba(15, 23, 42, 0.12)',
    '--auth-input-bg': 'rgba(248, 250, 252, 0.90)',
    '--auth-text': '#0F172A',
    '--auth-muted': '#475569',
    '--auth-accent': '#B91C1C',
    '--auth-accent-hover': '#991B1B',
    '--auth-glow': 'rgba(185, 28, 28, 0.22)',
  } as React.CSSProperties;
}
