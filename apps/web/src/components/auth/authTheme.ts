import type React from 'react';

export type HandshakeStage =
  | 'idle'
  | 'verifying-keys'
  | 'establishing-session'
  | 'mfa-required'
  | 'granted'
  | 'error';

/**
 * SentinelX Strict 6-Color Brand Palette:
 *   Primary Brand:
 *     - Deep Crimson Burgundy: #790B13 (primary brand, logo, highlights, buttons)
 *     - Warm Ivory Cream:      #FFF0DC (text, light surfaces, cards, contrast elements)
 *   Supporting Dark Shades:
 *     - Deep Black:            #0B090A (main background)
 *     - Charcoal:              #171416 (dashboard surfaces)
 *     - Dark Burgundy:         #2B090E (secondary backgrounds)
 *     - Muted Burgundy:        #4A111A (borders and subtle accents)
 */
export function getAuthThemeStyle(theme: 'light' | 'dark'): React.CSSProperties {
  if (theme === 'dark') {
    return {
      '--auth-canvas': '#0B090A',
      '--auth-panel-bg': '#0B090A',
      '--auth-track-bg': 'rgba(255, 240, 220, 0.07)',
      '--auth-card-bg': 'rgba(255, 240, 220, 0.09)',
      '--auth-surface': '#4A111A',
      '--auth-surface-hover': 'rgba(255, 240, 220, 0.15)',
      '--auth-card-border': 'transparent',
      '--auth-border-strong': 'transparent',
      '--auth-divider': 'rgba(255, 240, 220, 0.14)',
      '--auth-input-bg': 'rgba(255, 240, 220, 0.09)',
      '--auth-input-focus': '#2B090E',
      '--auth-passkey-bg': '#2B090E',
      '--auth-passkey-hover': '#4A111A',
      '--auth-passkey-border': 'transparent',
      '--auth-passkey-text': '#FFF0DC',
      '--auth-pill-shadow': '0 2px 10px rgba(11, 9, 10, 0.45)',
      '--auth-panel-shadow': '0 20px 50px rgba(11, 9, 10, 0.55)',
      '--auth-text': '#FFF0DC',
      '--auth-text-secondary': 'rgba(255, 240, 220, 0.88)',
      '--auth-muted': 'rgba(255, 240, 220, 0.74)',
      '--auth-placeholder': 'rgba(255, 240, 220, 0.58)',
      '--auth-accent': '#790B13',
      '--auth-accent-hover': '#4A111A',
      '--auth-tab-active-bg': '#FFF0DC',
      '--auth-tab-active-text': '#0B090A',
      '--auth-cta-bg': '#FFF0DC',
      '--auth-cta-hover': 'rgba(255, 240, 220, 0.90)',
      '--auth-cta-text': '#0B090A',
      '--auth-checkbox-bg': '#FFF0DC',
      '--auth-checkbox-text': '#0B090A',
      '--auth-rose': '#FFF0DC',
      '--auth-sso-contrast': '#FFF0DC',
      '--auth-sso-github-bg': '#790B13',
      '--auth-panel-scrim':
        'linear-gradient(180deg, rgba(11,9,10,0.46) 0%, rgba(11,9,10,0.10) 36%, rgba(43,9,14,0.62) 68%, rgba(11,9,10,0.96) 100%)',
      '--auth-panel-text': '#FFF0DC',
      '--auth-panel-muted': 'rgba(255, 240, 220, 0.86)',
      '--auth-panel-divider': 'rgba(255, 240, 220, 0.22)',
      '--auth-panel-chip-bg': 'rgba(23, 20, 22, 0.78)',
      '--auth-panel-chip-border': 'rgba(255, 240, 220, 0.19)',
      '--auth-glass-card-bg': 'linear-gradient(158deg, rgba(23, 20, 22, 0.72) 0%, rgba(11, 9, 10, 0.64) 100%)',
      '--auth-glass-card-border': 'rgba(255, 240, 220, 0.14)',
      '--auth-glass-card-shadow':
        '0 28px 68px -18px rgba(11, 9, 10, 0.78), inset 0 1px 0 rgba(255, 240, 220, 0.18)',
      '--auth-glass-caption-bg': 'linear-gradient(155deg, rgba(23, 20, 22, 0.72) 0%, rgba(11, 9, 10, 0.62) 100%)',
      '--auth-glass-caption-border': 'rgba(255, 240, 220, 0.16)',
      '--auth-glass-caption-shadow':
        '0 20px 46px -14px rgba(11, 9, 10, 0.72), inset 0 1px 0 rgba(255, 240, 220, 0.22)',
      '--auth-ambient-glow':
        'radial-gradient(ellipse 75% 55% at 18% 12%, rgba(121, 11, 19, 0.24) 0%, transparent 65%), radial-gradient(ellipse 65% 50% at 88% 88%, rgba(74, 17, 26, 0.22) 0%, transparent 65%)',
    } as React.CSSProperties;
  }

  return {
    '--auth-canvas': '#FFF0DC',
    '--auth-panel-bg': '#FFF0DC',
    '--auth-track-bg': 'rgba(43, 9, 14, 0.08)',
    '--auth-card-bg': 'rgba(255, 240, 220, 0.72)',
    '--auth-surface': 'rgba(255, 240, 220, 0.92)',
    '--auth-surface-hover': 'rgba(255, 240, 220, 0.98)',
    '--auth-card-border': 'rgba(74, 17, 26, 0.18)',
    '--auth-border-strong': 'rgba(74, 17, 26, 0.28)',
    '--auth-divider': 'rgba(74, 17, 26, 0.18)',
    '--auth-input-bg': 'rgba(255, 250, 242, 0.85)',
    '--auth-input-focus': '#FFFFFF',
    '--auth-passkey-bg': '#171416',
    '--auth-passkey-hover': '#2B090E',
    '--auth-passkey-border': 'transparent',
    '--auth-passkey-text': '#FFF0DC',
    '--auth-pill-shadow': '0 4px 12px -2px rgba(43, 9, 14, 0.12), inset 0 1px 0 rgba(255, 240, 220, 0.92)',
    '--auth-panel-shadow': '0 22px 52px -14px rgba(43, 9, 14, 0.18)',
    '--auth-text': '#790B13',
    '--auth-text-secondary': '#2B090E',
    '--auth-muted': 'rgba(43, 9, 14, 0.72)',
    '--auth-placeholder': 'rgba(43, 9, 14, 0.56)',
    '--auth-accent': '#790B13',
    '--auth-accent-hover': '#4A111A',
    '--auth-tab-active-bg': '#790B13',
    '--auth-tab-active-text': '#FFF0DC',
    '--auth-cta-bg': '#790B13',
    '--auth-cta-hover': '#4A111A',
    '--auth-cta-text': '#FFF0DC',
    '--auth-checkbox-bg': '#790B13',
    '--auth-checkbox-text': '#FFF0DC',
    '--auth-rose': '#790B13',
    '--auth-sso-contrast': '#0B090A',
    '--auth-sso-github-bg': '#0B090A',
    '--auth-panel-scrim':
      'linear-gradient(180deg, rgba(255,240,220,0.34) 0%, rgba(255,240,220,0.00) 36%, rgba(255,240,220,0.78) 70%, rgba(255,240,220,0.97) 100%)',
    '--auth-panel-text': '#0B090A',
    '--auth-panel-muted': 'rgba(23, 20, 22, 0.84)',
    '--auth-panel-divider': 'rgba(74, 17, 26, 0.22)',
    '--auth-panel-chip-bg': 'rgba(255, 240, 220, 0.90)',
    '--auth-panel-chip-border': 'rgba(74, 17, 26, 0.16)',
    '--auth-glass-card-bg': 'linear-gradient(158deg, rgba(255, 240, 220, 0.76) 0%, rgba(255, 240, 220, 0.66) 100%)',
    '--auth-glass-card-border': 'rgba(74, 17, 26, 0.14)',
    '--auth-glass-card-shadow':
      '0 24px 56px -16px rgba(43, 9, 14, 0.16), inset 0 1px 0 rgba(255, 240, 220, 0.94)',
    '--auth-glass-caption-bg': 'linear-gradient(155deg, rgba(255, 240, 220, 0.78) 0%, rgba(255, 240, 220, 0.68) 100%)',
    '--auth-glass-caption-border': 'rgba(74, 17, 26, 0.15)',
    '--auth-glass-caption-shadow':
      '0 18px 42px -14px rgba(43, 9, 14, 0.18), inset 0 1px 0 rgba(255, 240, 220, 0.96)',
    '--auth-ambient-glow':
      'radial-gradient(ellipse 75% 55% at 15% 10%, rgba(121, 11, 19, 0.12) 0%, transparent 65%), radial-gradient(ellipse 70% 55% at 88% 90%, rgba(74, 17, 26, 0.10) 0%, transparent 65%)',
  } as React.CSSProperties;
}
