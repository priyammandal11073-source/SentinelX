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
      '--auth-card-bg': 'rgb(17 15 16 / 0.42)',
      '--auth-card-border': 'transparent',
      '--auth-input-bg': 'rgb(17 15 16 / 0.36)',
      '--auth-text': '#FFF0DC',
      '--auth-muted': '#B8A99A',
      '--auth-accent': '#790B13',
      '--auth-accent-hover': '#A65D63',
      '--auth-glow': 'rgba(166, 93, 99, 0.42)',
    } as React.CSSProperties;
  }

  return {
    '--auth-canvas': 'transparent',
    '--auth-card-bg': 'rgb(255 248 240 / 0.42)',
    '--auth-card-border': 'transparent',
    '--auth-input-bg': 'rgb(255 240 220 / 0.38)',
    '--auth-text': '#171416',
    '--auth-muted': 'color-mix(in srgb, #171416 68%, #B8A99A)',
    '--auth-accent': '#790B13',
    '--auth-accent-hover': '#A65D63',
    '--auth-glow': 'rgba(166, 93, 99, 0.24)',
  } as React.CSSProperties;
}
