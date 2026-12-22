import React, { useEffect } from 'react';
import { useRouter } from '../../context/RouterContext';
import { useTheme } from '../../context/ThemeContext';

type BackdropMode = 'soc' | 'login' | null;

function resolveBackdropMode(path: string): BackdropMode {
  const normalized = path.split('?')[0].trim() || '/';
  // Landing page renders its own dedicated Three.js world
  if (normalized === '/' || normalized === '') {
    return null;
  }
  if (normalized === '/login' || normalized === '/signup') {
    return 'login';
  }
  return 'soc';
}

export const SentinelXHudHost: React.FC = () => {
  const { path } = useRouter();
  const { theme } = useTheme();
  const mode = resolveBackdropMode(path);
  const isDark = theme === 'dark';

  useEffect(() => {
    window.SentinelXHUD?.destroy?.();
  }, []);

  // Sample 1 SOC shell uses an opaque matte canvas; skip hidden full-screen SVG backdrop layers in SOC mode
  if (!mode || mode === 'soc') {
    return null;
  }

  // Strict 6-colour palette: #790B13 | #FFF0DC | #0B090A | #171416 | #2B090E | #4A111A
  const baseBg = isDark ? '#0B090A' : '#FFF0DC';

  const primaryStroke = isDark ? 'rgba(255, 240, 220, 0.14)' : 'rgba(23, 20, 22, 0.16)';
  const mutedBurgundyStroke = isDark ? 'rgba(74, 17, 26, 0.72)' : 'rgba(74, 17, 26, 0.42)';
  const crimsonStroke = isDark ? 'rgba(121, 11, 19, 0.68)' : 'rgba(121, 11, 19, 0.36)';
  const darkBurgundyStroke = isDark ? 'rgba(43, 9, 14, 0.85)' : 'rgba(43, 9, 14, 0.28)';
  const gridDot = isDark ? 'rgba(255, 240, 220, 0.12)' : 'rgba(121, 11, 19, 0.16)';

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 overflow-hidden select-none"
      style={{ zIndex: -1, backgroundColor: baseBg }}
    >
      {/* 1. Ambient dark-burgundy & crimson washes using strictly the 6 official colours */}
      <div
        className="absolute -top-28 -left-24 h-[560px] w-[560px] rounded-full"
        style={{
          background: isDark
            ? 'radial-gradient(circle, rgba(74, 17, 26, 0.52) 0%, rgba(43, 9, 14, 0.36) 45%, transparent 72%)'
            : 'radial-gradient(circle, rgba(74, 17, 26, 0.14) 0%, rgba(255, 240, 220, 0.68) 48%, transparent 72%)',
        }}
      />
      <div
        className="absolute top-[16%] right-[4%] h-[520px] w-[520px] rounded-full"
        style={{
          background: isDark
            ? 'radial-gradient(circle, rgba(43, 9, 14, 0.56) 0%, rgba(23, 20, 22, 0.32) 45%, transparent 74%)'
            : 'radial-gradient(circle, rgba(23, 20, 22, 0.08) 0%, rgba(74, 17, 26, 0.08) 42%, transparent 72%)',
        }}
      />
      <div
        className="absolute bottom-[-120px] left-[22%] h-[620px] w-[620px] rounded-full"
        style={{
          background: isDark
            ? 'radial-gradient(circle, rgba(121, 11, 19, 0.42) 0%, rgba(43, 9, 14, 0.28) 45%, transparent 72%)'
            : 'radial-gradient(circle, rgba(121, 11, 19, 0.14) 0%, rgba(74, 17, 26, 0.10) 44%, transparent 72%)',
        }}
      />
      <div
        className="absolute bottom-[8%] right-[-80px] h-[480px] w-[480px] rounded-full"
        style={{
          background: isDark
            ? 'radial-gradient(circle, rgba(74, 17, 26, 0.44) 0%, rgba(43, 9, 14, 0.22) 46%, transparent 72%)'
            : 'radial-gradient(circle, rgba(74, 17, 26, 0.14) 0%, rgba(255, 240, 220, 0.40) 48%, transparent 72%)',
        }}
      />
      <div
        className="absolute top-[28%] left-[36%] h-[340px] w-[680px] -rotate-12 rounded-full"
        style={{
          background: isDark
            ? 'radial-gradient(ellipse, rgba(255, 240, 220, 0.06) 0%, rgba(74, 17, 26, 0.18) 42%, transparent 72%)'
            : 'radial-gradient(ellipse, rgba(255, 240, 220, 0.92) 0%, rgba(74, 17, 26, 0.06) 48%, transparent 74%)',
        }}
      />

      {/* 2. Architectural telemetry dot-matrix grid */}
      <div
        className="absolute inset-0"
        style={{
          backgroundImage: `radial-gradient(${gridDot} 1.2px, transparent 1.2px)`,
          backgroundSize: mode === 'login' ? '32px 32px' : '36px 36px',
          maskImage:
            mode === 'login'
              ? 'radial-gradient(ellipse 90% 85% at 50% 50%, rgba(11,9,10,0.92) 25%, transparent 100%)'
              : 'radial-gradient(ellipse 94% 90% at 58% 42%, rgba(11,9,10,0.78) 20%, transparent 100%)',
          WebkitMaskImage:
            mode === 'login'
              ? 'radial-gradient(ellipse 90% 85% at 50% 50%, rgba(11,9,10,0.92) 25%, transparent 100%)'
              : 'radial-gradient(ellipse 94% 90% at 58% 42%, rgba(11,9,10,0.78) 20%, transparent 100%)',
        }}
      />

      {/* 3. Custom Vector Security Graphics */}
      {mode === 'login' ? (
        <svg
          className="absolute inset-0 h-full w-full"
          viewBox="0 0 1440 900"
          preserveAspectRatio="xMidYMid slice"
          fill="none"
        >
          <defs>
            <linearGradient id="sx-login-arc-a" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#4A111A" stopOpacity="0" />
              <stop offset="45%" stopColor="#4A111A" stopOpacity={isDark ? '0.78' : '0.52'} />
              <stop offset="75%" stopColor="#790B13" stopOpacity={isDark ? '0.72' : '0.50'} />
              <stop offset="100%" stopColor="#790B13" stopOpacity="0" />
            </linearGradient>
            <linearGradient id="sx-login-arc-b" x1="100%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#FFF0DC" stopOpacity="0" />
              <stop offset="50%" stopColor={isDark ? '#FFF0DC' : '#4A111A'} stopOpacity={isDark ? '0.32' : '0.45'} />
              <stop offset="100%" stopColor="#4A111A" stopOpacity="0" />
            </linearGradient>
          </defs>

          <path
            d="M-120 720 C 260 610, 480 260, 960 180 C 1180 144, 1340 160, 1560 96"
            stroke="url(#sx-login-arc-a)"
            strokeWidth="2.4"
          />
          <path
            d="M-100 770 C 310 660, 520 310, 1000 230 C 1220 194, 1370 210, 1580 146"
            stroke="url(#sx-login-arc-b)"
            strokeWidth="1.4"
            strokeDasharray="6 10"
          />
          <path
            d="M-80 160 C 280 240, 560 540, 980 650 C 1210 710, 1380 730, 1540 820"
            stroke="url(#sx-login-arc-a)"
            strokeWidth="2"
          />

          <g className="sx-orbit-slow" style={{ transformOrigin: '720px 450px' }}>
            <circle cx="720" cy="450" r="395" stroke={darkBurgundyStroke} strokeWidth="1.4" strokeDasharray="4 12" />
            <circle cx="1115" cy="450" r="4.5" fill="#790B13" opacity="0.85" />
            <circle cx="325" cy="450" r="3.5" fill={isDark ? '#FFF0DC' : '#790B13'} opacity="0.7" />
          </g>

          <g className="sx-orbit-reverse" style={{ transformOrigin: '720px 450px' }}>
            <circle cx="720" cy="450" r="495" stroke={mutedBurgundyStroke} strokeWidth="1.3" strokeDasharray="24 18 4 18" />
            <circle cx="720" cy="-45" r="4.5" fill="#790B13" opacity="0.75" />
          </g>

          <circle cx="720" cy="450" r="610" stroke={primaryStroke} strokeWidth="1" />
          <circle cx="720" cy="450" r="710" stroke={crimsonStroke} strokeWidth="0.9" strokeDasharray="2 16" />

          <g opacity={isDark ? '0.62' : '0.48'}>
            <polygon
              points="148,182 214,220 214,296 148,334 82,296 82,220"
              stroke={mutedBurgundyStroke}
              strokeWidth="1.5"
            />
            <polygon
              points="148,204 196,232 196,284 148,312 100,284 100,232"
              stroke={darkBurgundyStroke}
              strokeWidth="1.1"
            />
            <circle cx="148" cy="258" r="5.5" fill="#790B13" className="sx-node-breathe" />
            <line x1="214" y1="258" x2="292" y2="258" stroke={mutedBurgundyStroke} strokeWidth="1.1" strokeDasharray="4 6" />
          </g>

          <g opacity={isDark ? '0.62' : '0.48'}>
            <polygon
              points="1296,580 1356,615 1356,685 1296,720 1236,685 1236,615"
              stroke={crimsonStroke}
              strokeWidth="1.5"
            />
            <circle cx="1296" cy="650" r="34" stroke={mutedBurgundyStroke} strokeWidth="1.2" strokeDasharray="5 7" />
            <circle cx="1296" cy="650" r="5" fill="#790B13" className="sx-node-breathe" />
            <line x1="1236" y1="650" x2="1152" y2="650" stroke={darkBurgundyStroke} strokeWidth="1" strokeDasharray="3 6" />
            <circle cx="1152" cy="650" r="3.5" fill="#4A111A" />
          </g>
        </svg>
      ) : (
        <svg
          className="absolute inset-0 h-full w-full"
          viewBox="0 0 1440 900"
          preserveAspectRatio="xMidYMid slice"
          fill="none"
        >
          <defs>
            <linearGradient id="sx-soc-wave-a" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#4A111A" stopOpacity="0" />
              <stop offset="35%" stopColor="#4A111A" stopOpacity={isDark ? '0.68' : '0.46'} />
              <stop offset="70%" stopColor="#790B13" stopOpacity={isDark ? '0.64' : '0.42'} />
              <stop offset="100%" stopColor="#790B13" stopOpacity="0" />
            </linearGradient>
            <linearGradient id="sx-soc-wave-b" x1="0%" y1="100%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#4A111A" stopOpacity="0" />
              <stop offset="50%" stopColor={isDark ? '#FFF0DC' : '#4A111A'} stopOpacity={isDark ? '0.28' : '0.42'} />
              <stop offset="100%" stopColor="#4A111A" stopOpacity="0" />
            </linearGradient>
          </defs>

          <g className="sx-orbit-slow" style={{ transformOrigin: '1260px 140px' }}>
            <circle cx="1260" cy="140" r="210" stroke={mutedBurgundyStroke} strokeWidth="1.4" strokeDasharray="10 14" />
            <circle cx="1260" cy="-70" r="4" fill="#790B13" opacity="0.8" />
          </g>
          <circle cx="1260" cy="140" r="310" stroke={darkBurgundyStroke} strokeWidth="1.2" />
          <circle cx="1260" cy="140" r="420" stroke={primaryStroke} strokeWidth="1" strokeDasharray="3 12" />

          <g className="sx-orbit-reverse" style={{ transformOrigin: '180px 820px' }}>
            <circle cx="180" cy="820" r="260" stroke={crimsonStroke} strokeWidth="1.4" strokeDasharray="18 22" />
            <circle cx="440" cy="820" r="4" fill="#790B13" opacity="0.75" />
          </g>
          <circle cx="180" cy="820" r="370" stroke={darkBurgundyStroke} strokeWidth="1" />

          <path
            d="M-60 280 C 260 210, 560 410, 920 330 C 1180 272, 1340 310, 1520 250"
            stroke="url(#sx-soc-wave-a)"
            strokeWidth="2.2"
          />
          <path
            d="M-40 610 C 300 540, 620 710, 980 620 C 1220 560, 1370 590, 1520 520"
            stroke="url(#sx-soc-wave-b)"
            strokeWidth="1.8"
            strokeDasharray="6 10"
          />

          <g opacity={isDark ? '0.72' : '0.52'}>
            <circle cx="560" cy="348" r="3.5" fill="#790B13" className="sx-node-breathe" />
            <circle cx="920" cy="330" r="4" fill={isDark ? '#FFF0DC' : '#790B13'} />
            <circle cx="1110" cy="296" r="3" fill="#4A111A" />
            <circle cx="980" cy="620" r="3.5" fill="#790B13" className="sx-node-breathe" />
            <circle cx="620" cy="642" r="3" fill={isDark ? '#FFF0DC' : '#790B13'} />
            <line x1="920" y1="330" x2="1110" y2="296" stroke={darkBurgundyStroke} strokeWidth="1" strokeDasharray="3 6" />
          </g>

          <g opacity={isDark ? '0.45' : '0.38'}>
            <polygon
              points="1352,418 1396,443 1396,493 1352,518 1308,493 1308,443"
              stroke={mutedBurgundyStroke}
              strokeWidth="1.3"
            />
            <circle cx="1352" cy="468" r="3.5" fill="#790B13" />
          </g>
        </svg>
      )}
    </div>
  );
};
