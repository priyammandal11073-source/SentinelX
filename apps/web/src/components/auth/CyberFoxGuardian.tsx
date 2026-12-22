import React, { useEffect, useRef, useState } from 'react';
import { ShieldCheck } from '../icons';
import { cn } from '../../lib/utils';
import { useReducedMotionPreference } from '../../lib/motion';
import type { HandshakeStage } from './authTheme';

interface CyberFoxGuardianProps {
  mode: 'signin' | 'signup';
  handshakeStage: HandshakeStage;
  onToggleMode: () => void;
  disabled?: boolean;
}

/**
 * Geometric SentinelX Cyber Fox Guardian inside the curved obsidian overlay panel.
 * Features cursor-tracking cyan eyes (#4A111A), pulsing Crimson 'X' forehead mark (#790B13),
 * concentric radar rings, and dynamic TLS 1.3 telemetry feedback.
 * Honors prefers-reduced-motion by disabling parallax, pulse, and ring rotation.
 */
export const CyberFoxGuardian: React.FC<CyberFoxGuardianProps> = ({
  mode,
  handshakeStage,
  onToggleMode,
  disabled = false,
}) => {
  const isReduced = useReducedMotionPreference();
  const stageRef = useRef<HTMLDivElement | null>(null);
  const [parallax, setParallax] = useState({ headX: 0, headY: 0, pupilX: 0, pupilY: 0 });

  useEffect(() => {
    if (isReduced) {
      setParallax({ headX: 0, headY: 0, pupilX: 0, pupilY: 0 });
      return;
    }

    let rafId = 0;
    const handlePointerMove = (e: PointerEvent) => {
      if (rafId) window.cancelAnimationFrame(rafId);
      rafId = window.requestAnimationFrame(() => {
        const vw = window.innerWidth || 1280;
        const vh = window.innerHeight || 720;
        const nx = Math.max(-1, Math.min(1, (e.clientX / vw) * 2 - 1));
        const ny = Math.max(-1, Math.min(1, (e.clientY / vh) * 2 - 1));
        setParallax({
          headX: Number((nx * 8).toFixed(2)),
          headY: Number((ny * 6).toFixed(2)),
          pupilX: Number((nx * 3.5).toFixed(2)),
          pupilY: Number((ny * 3.5).toFixed(2)),
        });
      });
    };

    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [isReduced]);

  const isGrantState = handshakeStage === 'granted';
  const isVerifying =
    handshakeStage === 'verifying-keys' || handshakeStage === 'establishing-session';
  const isMfaScan = handshakeStage === 'mfa-required';
  const isErrorState = handshakeStage === 'error';

  const [errorShakeOffset, setErrorShakeOffset] = useState(0);
  useEffect(() => {
    if (!isErrorState || isReduced) {
      setErrorShakeOffset(0);
      return;
    }
    const steps = [-4, 4, -2.5, 2.5, 0];
    const timers: number[] = [];
    steps.forEach((offset, idx) => {
      timers.push(
        window.setTimeout(() => setErrorShakeOffset(offset), idx * 55)
      );
    });
    return () => timers.forEach((t) => window.clearTimeout(t));
  }, [isErrorState, isReduced]);

  const eyeFill = isGrantState
    ? '#4A111A'
    : isErrorState
      ? 'url(#fox-eye-warning)'
      : isVerifying
        ? 'url(#fox-eye-auth-red)'
        : 'url(#fox-eye-glow)';

  const headTransform = isReduced
    ? undefined
    : `translate3d(${parallax.headX + errorShakeOffset}px, ${parallax.headY}px, 0) scale(${isGrantState ? 1.03 : 1})`;

  return (
    <div
      ref={stageRef}
      className="relative h-full w-full flex flex-col items-center justify-center gap-3 px-7 py-6 text-center text-[#FFF0DC] select-none overflow-hidden"
    >
      {/* Warm Radial Depth Highlight inside Crimson Wing */}
      <div
        aria-hidden="true"
        className={cn(
          'pointer-events-none absolute inset-0 transition-opacity duration-300',
          isGrantState ? 'opacity-90' : 'opacity-75'
        )}
        style={{
          background: isGrantState
            ? 'radial-gradient(circle at 50% 42%, rgba(74, 17, 26, 0.30), transparent 64%)'
            : isErrorState
              ? 'radial-gradient(circle at 50% 42%, rgba(121, 11, 19, 0.24), transparent 64%)'
              : isVerifying
                ? 'radial-gradient(circle at 50% 42%, rgba(121, 11, 19, 0.42), transparent 64%)'
                : isMfaScan
                  ? 'radial-gradient(circle at 50% 42%, rgba(74, 17, 26, 0.20), transparent 64%)'
                  : 'radial-gradient(circle at 50% 38%, rgba(255, 240, 220, 0.14), rgba(121, 11, 19, 0.18) 38%, transparent 66%)',
        }}
      />

      {/* Central Radar Theater + Layered Geometric Cyber Fox */}
      <div className="relative z-10 flex items-center justify-center w-[176px] h-[176px] sm:w-[196px] sm:h-[196px]">
        {/* MFA Verification Subtle Radar Scan Beam (confined inside radar circle) */}
        {isMfaScan && !isReduced && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-3 rounded-full overflow-hidden z-20"
          >
            <div
              className="w-full h-[2px] bg-gradient-to-r from-transparent via-[#4A111A]/80 to-transparent shadow-[0_0_10px_rgba(74,17,26,0.85)]"
              style={{
                animation: 'sx-fox-mfa-scan 2.2s ease-in-out infinite',
              }}
            />
            <style>{`@keyframes sx-fox-mfa-scan { 0% { transform: translateY(10px); opacity: 0.2; } 50% { transform: translateY(145px); opacity: 0.9; } 100% { transform: translateY(10px); opacity: 0.2; } }`}</style>
          </div>
        )}

        {/* Outer Clockwise Radar Ring (48s cycle, disabled under reduced motion) */}
        <svg
          aria-hidden="true"
          viewBox="0 0 240 240"
          className={cn(
            'absolute inset-0 h-full w-full pointer-events-none',
            !isReduced && 'animate-spin'
          )}
          style={!isReduced ? { animationDuration: isVerifying ? '24s' : '48s' } : undefined}
        >
          <circle
            cx="120"
            cy="120"
            r="110"
            fill="none"
            stroke={
              isErrorState
                ? 'rgba(255, 240, 220, 0.42)'
                : isMfaScan
                  ? 'rgba(255, 240, 220, 0.42)'
                  : 'rgba(255, 240, 220, 0.22)'
            }
            strokeWidth="1"
            strokeDasharray="4 6"
          />
          <circle cx="120" cy="10" r="2.6" fill="#FFF0DC" opacity="0.8" />
          <circle cx="230" cy="120" r="2" fill="#FFF0DC" opacity="0.6" />
          <circle cx="120" cy="230" r="2.6" fill="#FFF0DC" opacity="0.8" />
          <circle cx="10" cy="120" r="2" fill="#FFF0DC" opacity="0.6" />
        </svg>

        {/* Inner Counter-Clockwise Hexagon Ring (64s cycle) */}
        <svg
          aria-hidden="true"
          viewBox="0 0 240 240"
          className={cn(
            'absolute inset-3 h-[calc(100%-24px)] w-[calc(100%-24px)] pointer-events-none',
            !isReduced && 'animate-spin'
          )}
          style={
            !isReduced
              ? { animationDuration: '64s', animationDirection: 'reverse' }
              : undefined
          }
        >
          <polygon
            points="120,16 210,68 210,172 120,224 30,172 30,68"
            fill="none"
            stroke={
              isGrantState
                ? 'rgba(74, 17, 26, 0.55)'
                : isErrorState
                  ? 'rgba(255, 240, 220, 0.5)'
                  : isMfaScan
                    ? 'rgba(255, 240, 220, 0.48)'
                    : 'rgba(255, 240, 220, 0.24)'
            }
            strokeWidth="1"
            strokeDasharray="6 4"
          />
        </svg>

        {/* Vector Cyber Fox Head (Cursor Parallax translate3d) */}
        <div
          className="relative z-10 w-[136px] h-[136px] sm:w-[148px] sm:h-[148px] flex items-center justify-center transition-transform duration-150 ease-[cubic-bezier(0.23,1,0.32,1)]"
          style={{
            transform: headTransform,
          }}
        >
          <svg
            viewBox="0 0 220 220"
            className="w-full h-full drop-shadow-[0_14px_26px_rgba(11,9,10,0.55)]"
            role="img"
            aria-label="SentinelX Cyber Fox Guardian"
          >
            <defs>
              <linearGradient id="fox-orange-left" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#790B13" />
                <stop offset="100%" stopColor="#790B13" />
              </linearGradient>
              <linearGradient id="fox-orange-right" x1="1" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#790B13" />
                <stop offset="100%" stopColor="#790B13" />
              </linearGradient>
              <linearGradient id="fox-obsidian" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#4A111A" />
                <stop offset="100%" stopColor="#171416" />
              </linearGradient>
              <linearGradient id="fox-cheek" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#FFF0DC" />
                <stop offset="100%" stopColor="#FFF0DC" />
              </linearGradient>
              <radialGradient id="fox-eye-glow" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#FFF0DC" />
                <stop offset="65%" stopColor="#4A111A" />
                <stop offset="100%" stopColor="#4A111A" />
              </radialGradient>
              <radialGradient id="fox-eye-auth-red" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#FFF0DC" />
                <stop offset="60%" stopColor="#790B13" />
                <stop offset="100%" stopColor="#790B13" />
              </radialGradient>
              <radialGradient id="fox-eye-warning" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#FFF0DC" />
                <stop offset="60%" stopColor="#790B13" />
                <stop offset="100%" stopColor="#790B13" />
              </radialGradient>
            </defs>

            {/* Left Ear Outer + Charcoal Tip + Inner Circuit */}
            <polygon points="44,86 30,22 86,58" fill="url(#fox-orange-left)" />
            <polygon points="30,22 50,36 42,60" fill="url(#fox-obsidian)" />
            <polygon points="48,74 39,38 75,58" fill="#171416" opacity="0.72" />

            {/* Right Ear Outer + Charcoal Tip + Inner Circuit */}
            <polygon points="176,86 190,22 134,58" fill="url(#fox-orange-right)" />
            <polygon points="190,22 170,36 178,60" fill="url(#fox-obsidian)" />
            <polygon points="172,74 181,38 145,58" fill="#171416" opacity="0.72" />

            {/* Crown & Temples (Layered Charcoal + Amber Facets) */}
            <polygon points="86,58 110,48 134,58 110,104" fill="url(#fox-obsidian)" />
            <polygon points="44,86 86,58 110,104 62,118" fill="url(#fox-orange-left)" />
            <polygon points="176,86 134,58 110,104 158,118" fill="url(#fox-orange-right)" />

            {/* Cheek Ruffles (Left & Right Geometric White/Cream Facets) */}
            <polygon points="44,86 62,118 32,126" fill="url(#fox-cheek)" />
            <polygon points="176,86 158,118 188,126" fill="url(#fox-cheek)" />
            <polygon points="62,118 110,164 46,144 32,126" fill="url(#fox-cheek)" />
            <polygon points="158,118 110,164 174,144 188,126" fill="url(#fox-cheek)" />

            {/* Muzzle Bridge */}
            <polygon points="62,118 110,104 110,164 90,148" fill="#790B13" />
            <polygon points="158,118 110,104 110,164 130,148" fill="#790B13" />

            {/* Chin & Obsidian Nose */}
            <polygon points="90,148 110,164 130,148 110,186" fill="#4A111A" />
            <polygon points="100,162 120,162 110,176" fill="#0B090A" />

            {/* Left Eye Socket & Cursor-Tracking Pupil */}
            <polygon points="65,112 96,118 88,131 66,125" fill="#0B090A" />
            <g
              style={{
                transform: isReduced
                  ? undefined
                  : `translate3d(${parallax.pupilX}px, ${parallax.pupilY}px, 0)`,
              }}
            >
              <circle
                cx="81"
                cy="121"
                r="5.6"
                fill={eyeFill}
              />
              <circle cx="82.5" cy="119.5" r="1.8" fill="#FFF0DC" opacity="0.9" />
            </g>

            {/* Right Eye Socket & Cursor-Tracking Pupil */}
            <polygon points="155,112 124,118 132,131 154,125" fill="#0B090A" />
            <g
              style={{
                transform: isReduced
                  ? undefined
                  : `translate3d(${parallax.pupilX}px, ${parallax.pupilY}px, 0)`,
              }}
            >
              <circle
                cx="139"
                cy="121"
                r="5.6"
                fill={eyeFill}
              />
              <circle cx="140.5" cy="119.5" r="1.8" fill="#FFF0DC" opacity="0.9" />
            </g>

            {/* Crimson 'X' Forehead Emblem (#790B13 — subtle pulse when motion enabled) */}
            <g className={cn(!isReduced && 'animate-pulse')}>
              <path
                d="M102 68 L118 84 M118 68 L102 84"
                stroke={
                  isGrantState
                    ? '#4A111A'
                    : isErrorState
                      ? '#790B13'
                      : '#790B13'
                }
                strokeWidth="3.8"
                strokeLinecap="round"
              />
            </g>
          </svg>
        </div>
      </div>

      {/* SentinelX SOC Guard Pill + Mode Switch Prompt & Toggle CTA */}
      <div className="relative z-10 max-w-[300px] flex flex-col items-center space-y-3">
        <div className="inline-flex items-center gap-1.5 rounded-full border border-[#FFF0DC]/15 bg-[#0B090A]/40 px-3.5 py-1 text-[10px] font-mono font-semibold uppercase tracking-[0.14em] text-[#FFF0DC]/95 shadow-xs">
          <ShieldCheck
            className={cn(
              'h-3 w-3 shrink-0',
              isGrantState
                ? 'text-[#4A111A]'
                : isErrorState
                  ? 'text-[#4A111A]'
                  : isMfaScan
                    ? 'text-[#4A111A]'
                    : 'text-[#4A111A]'
            )}
            strokeWidth={2}
          />
          <span>
            {isGrantState
              ? 'Access Granted'
              : isVerifying
                ? 'Verifying Keys'
                : isMfaScan
                  ? 'MFA Challenge'
                  : isErrorState
                    ? 'Auth Rejected'
                    : 'SentinelX SOC Guard'}
          </span>
        </div>

        <div className="space-y-1.5">
          <h2 className="text-2xl sm:text-[26px] font-semibold tracking-[-0.025em] text-[#FFF0DC]">
            {mode === 'signin' ? 'New Operator' : 'Operator Sign In'}
          </h2>
          <p className="text-xs sm:text-[13px] text-[#FFF0DC]/90 leading-relaxed">
            {mode === 'signin'
              ? 'Request SOC operator credentials to access host telemetry, detection rules, and incident response.'
              : 'Sign in with your provisioned SentinelX operator credentials to enter the SOC console.'}
          </p>
        </div>

        <button
          type="button"
          disabled={disabled}
          onClick={onToggleMode}
          className="h-10 px-6 rounded-lg border border-[#FFF0DC]/25 bg-[#FFF0DC]/10 hover:bg-[#FFF0DC]/15 hover:border-[#FFF0DC]/50 active:scale-[0.98] text-xs font-mono font-semibold uppercase tracking-[0.12em] text-[#FFF0DC] inline-flex items-center justify-center gap-2 cursor-pointer transition-[background-color,border-color,transform] duration-150 disabled:opacity-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FFF0DC] focus-visible:ring-offset-2 focus-visible:ring-offset-neutral-950"
        >
          <span>{mode === 'signin' ? 'Request Access' : 'Sign In'}</span>
        </button>

        <div className="pt-3 border-t border-[#FFF0DC]/10 w-full flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[10px] font-mono text-[#FFF0DC]/70">
          <span>TLS 1.3</span>
          <span>·</span>
          <span>Memory-Only Token</span>
          <span>·</span>
          <span>MFA &amp; FIDO2</span>
        </div>
      </div>
    </div>
  );
};
