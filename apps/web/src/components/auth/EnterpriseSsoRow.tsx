import React, { useEffect, useState } from 'react';
import { getApiBaseUrl } from '../../config/runtimeConfig';
import { Key, Loader2 } from '../icons';
import { cn } from '../../lib/utils';

export type SsoProviderId = 'google' | 'github' | 'entra' | 'fido2';

interface EnterpriseSsoRowProps {
  disabled?: boolean;
  loadingProvider: SsoProviderId | null;
  onSelectProvider: (provider: SsoProviderId) => void;
}

/**
 * Borderless flat 2D vector SentinelX-themed 4-logo SSO row:
 * Passkey, Google, GitHub, and Microsoft.
 * Pure solid fills (zero strokes, zero outlines, zero background boxes),
 * theme-adapted via --auth-sso-contrast and --auth-sso-github-bg strictly
 * within the SentinelX 6-color brand palette.
 */
export const EnterpriseSsoRow: React.FC<EnterpriseSsoRowProps> = ({
  disabled = false,
  loadingProvider,
  onSelectProvider,
}) => {
  const [configured, setConfigured] = useState<Record<string, boolean>>({
    google: true,
    github: true,
    entra: false,
  });

  useEffect(() => {
    let active = true;
    const apiBase = getApiBaseUrl();
    fetch(`${apiBase}/api/v1/auth/oauth/providers`, { credentials: 'include' })
      .then((res) => (res.ok ? res.json() : null))
      .then((body) => {
        if (!active || !body?.data) return;
        const d = body.data;
        setConfigured({
          google: Boolean(d.google?.configured),
          github: Boolean(d.github?.configured),
          entra: Boolean(d.entra?.configured || d.microsoft?.configured),
        });
      })
      .catch(() => {
        // Keep buttons enabled if check fails so server error handler can report
      });
    return () => {
      active = false;
    };
  }, []);

  const iconBtnClass = cn(
    'h-11 w-11 p-0 rounded-xl',
    'border border-[var(--auth-divider)] bg-[var(--auth-input-bg)] hover:bg-[var(--auth-surface-hover)]',
    'inline-flex items-center justify-center cursor-pointer select-none shadow-xs',
    'text-[var(--auth-text)]',
    'transition-[transform,background-color,border-color] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)]',
    '[@media(hover:hover)_and_(pointer:fine)]:hover:scale-105',
    'active:scale-95 disabled:opacity-45 disabled:pointer-events-none',
    'focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--auth-accent)]'
  );

  return (
    <div
      className="flex items-center justify-center gap-3.5 w-full py-1"
      role="group"
      aria-label="Passkey and enterprise SSO providers"
    >
      {/* 1. Passkey / FIDO2 — Borderless flat 2D round-head key */}
      <button
        type="button"
        disabled={disabled}
        onClick={() => onSelectProvider('fido2')}
        className={iconBtnClass}
        title="Continue with Passkey"
        aria-label="Continue with Passkey"
      >
        {loadingProvider === 'fido2' ? (
          <Loader2 className="h-5 w-5 animate-spin opacity-80" strokeWidth={1.75} />
        ) : (
          <Key className="h-6 w-6 shrink-0" />
        )}
      </button>

      {/* 2. Google — Borderless flat 2D 4-segment G */}
      <button
        type="button"
        disabled={disabled || !configured.google}
        onClick={() => onSelectProvider('google')}
        className={iconBtnClass}
        title={configured.google ? 'Continue with Google' : 'Google SSO is not configured on this server'}
        aria-label={configured.google ? 'Continue with Google' : 'Google SSO not configured'}
      >
        {loadingProvider === 'google' ? (
          <Loader2 className="h-5 w-5 animate-spin opacity-80" strokeWidth={1.75} />
        ) : (
          <svg
            className="h-8 w-8 shrink-0"
            viewBox="0 0 32 32"
            fill="none"
            aria-hidden="true"
          >
            {/* Top arc — Sample 1 tonal plane A */}
            <path
              d="M16 5.8c2.68 0 5.1.96 7 2.56l-3.26 3.26A5.88 5.88 0 0 0 16 10.35c-2.55 0-4.7 1.66-5.46 3.96L6.46 11.15A10.2 10.2 0 0 1 16 5.8Z"
              fill="var(--sx-sq-plane-a)"
            />
            {/* Left segment — high-contrast key */}
            <path
              d="M10.54 14.31a6 6 0 0 0 0 3.38l-4.08 3.16a10.22 10.22 0 0 1 0-9.7l4.08 3.16Z"
              fill="var(--sx-sq-key)"
            />
            {/* Bottom arc — Sample 1 tonal plane B (WCAG AAA in Dark & Light) */}
            <path
              d="M16 26.2a10.2 10.2 0 0 1-9.54-5.35l4.08-3.16a5.88 5.88 0 0 0 5.46 3.96c1.58 0 2.98-.48 4.05-1.39l3.32 3.16C21.44 25.18 18.92 26.2 16 26.2Z"
              fill="var(--sx-sq-plane-b)"
            />
            {/* Right bar & lower-right curve — high-contrast key */}
            <path
              d="M25.95 16.2c0-.72-.07-1.4-.2-2.05H16v3.96h5.52a4.72 4.72 0 0 1-2.06 3.15l3.32 3.16c1.95-1.8 3.17-4.5 3.17-8.22Z"
              fill="var(--sx-sq-key)"
            />
          </svg>
        )}
      </button>

      {/* 3. GitHub — Borderless flat 2D circular mark with Warm Ivory octocat cutout */}
      <button
        type="button"
        disabled={disabled || !configured.github}
        onClick={() => onSelectProvider('github')}
        className={iconBtnClass}
        title={configured.github ? 'Continue with GitHub' : 'GitHub SSO is not configured on this server'}
        aria-label={configured.github ? 'Continue with GitHub' : 'GitHub SSO not configured'}
      >
        {loadingProvider === 'github' ? (
          <Loader2 className="h-5 w-5 animate-spin opacity-80" strokeWidth={1.75} />
        ) : (
          <svg
            className="h-8 w-8 shrink-0"
            viewBox="0 0 32 32"
            fill="none"
            aria-hidden="true"
          >
            {/* Inner cutout backing — contrasts cleanly with outer circular mark */}
            <circle cx="16" cy="16" r="10.2" fill="var(--sx-sq-detail)" />
            {/* Circular mark — high-contrast key */}
            <path
              fillRule="evenodd"
              clipRule="evenodd"
              d="M16 5C9.92 5 5 9.92 5 16c0 4.86 3.15 8.98 7.52 10.43.55.1.75-.24.75-.53 0-.26-.01-.95-.01-1.87-3.06.66-3.71-1.47-3.71-1.47-.5-1.27-1.22-1.61-1.22-1.61-.99-.68.08-.67.08-.67 1.1.08 1.68 1.13 1.68 1.13.98 1.68 2.57 1.19 3.2.91.1-.71.38-1.19.7-1.47-2.44-.28-5.01-1.22-5.01-5.43 0-1.2.43-2.18 1.13-2.95-.11-.28-.49-1.4.11-2.91 0 0 .92-.3 3.02 1.13a10.5 10.5 0 0 1 5.5 0c2.1-1.43 3.02-1.13 3.02-1.13.6 1.51.22 2.63.11 2.91.7.77 1.13 1.75 1.13 2.95 0 4.22-2.57 5.15-5.02 5.42.39.34.74 1.01.74 2.04 0 1.47-.01 2.66-.01 3.02 0 .29.2.64.76.53A11 11 0 0 0 27 16c0-6.08-4.92-11-11-11Z"
              fill="var(--sx-sq-key)"
            />
          </svg>
        )}
      </button>

      {/* 4. Microsoft — Shown automatically once MICROSOFT_CLIENT_ID/SECRET are configured */}
      {configured.entra && (
        <button
          type="button"
          disabled={disabled}
          onClick={() => onSelectProvider('entra')}
          className={iconBtnClass}
          title="Continue with Microsoft"
          aria-label="Continue with Microsoft"
        >
          {loadingProvider === 'entra' ? (
            <Loader2 className="h-5 w-5 animate-spin opacity-80" strokeWidth={1.75} />
          ) : (
            <svg
              className="h-7 w-7 shrink-0"
              viewBox="0 0 24 24"
              fill="none"
              aria-hidden="true"
            >
              {/* Top-left — Sample 1 tonal plane A */}
              <path
                d="M5 2.5H11.1V11.1H2.5V5A2.5 2.5 0 0 1 5 2.5Z"
                fill="var(--sx-sq-plane-a)"
              />
              {/* Top-right — high-contrast key */}
              <path
                d="M12.9 2.5H19A2.5 2.5 0 0 1 21.5 5V11.1H12.9V2.5Z"
                fill="var(--sx-sq-key)"
              />
              {/* Bottom-left — Sample 1 tonal plane B (WCAG AAA in Dark & Light) */}
              <path
                d="M2.5 12.9H11.1V21.5H5A2.5 2.5 0 0 1 2.5 19V12.9Z"
                fill="var(--sx-sq-plane-b)"
              />
              {/* Bottom-right — Sample 1 tonal plane A */}
              <path
                d="M12.9 12.9H21.5V19A2.5 2.5 0 0 1 19 21.5H12.9V12.9Z"
                fill="var(--sx-sq-plane-a)"
              />
            </svg>
          )}
        </button>
      )}
    </div>
  );
};
