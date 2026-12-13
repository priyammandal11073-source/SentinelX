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
      '--auth-card-bg': 'rgba(41, 33, 36, 0.88)',
      '--auth-card-border': '#443438',
      '--auth-input-bg': 'rgba(33, 28, 30, 0.90)',
      '--auth-text': '#FFF0DC',
      '--auth-muted': '#B8A99A',
      '--auth-accent': '#790B13',
      '--auth-accent-hover': '#951B26',
      '--auth-glow': 'rgba(121, 11, 19, 0.30)',
    } as React.CSSProperties;
  }

  return {
    '--auth-canvas': 'transparent',
    '--auth-card-bg': 'rgba(255, 252, 247, 0.92)',
    '--auth-card-border': '#E5D9CC',
    '--auth-input-bg': '#FFFCF7',
    '--auth-text': '#251C1D',
    '--auth-muted': '#716665',
    '--auth-accent': '#790B13',
    '--auth-accent-hover': '#951B26',
    '--auth-glow': 'rgba(121, 11, 19, 0.16)',
  } as React.CSSProperties;
}
