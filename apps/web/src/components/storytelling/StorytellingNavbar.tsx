import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArchitectureSquircleIcon,
  ArrowRight,
  DashboardSquircleIcon,
  HomeSquircleIcon,
  InfoSquircleIcon,
  MenuSquircleIcon,
  MoonSquircleIcon,
  PlatformSquircleIcon,
  SunSquircleIcon,
  X,
  type SentinelIcon,
} from '../icons';
import { BrandLogo } from '../common/BrandLogo';
import { useAuth } from '../../context/AuthContext';

interface StorytellingNavbarProps {
  isDark: boolean;
  activeSceneId?: string;
  onToggleTheme: () => void;
  onNavigate: (path: string) => void;
  onScrollTo: (id: string) => void;
}

const NAV_LINKS: Array<{ label: string; target: string; icon: SentinelIcon }> = [
  { label: 'Home', target: 'hero', icon: HomeSquircleIcon },
  { label: 'Platform', target: 'platform-intro', icon: PlatformSquircleIcon },
  { label: 'SOC Modules', target: 'scene-dashboard', icon: DashboardSquircleIcon },
  { label: 'Architecture', target: 'scene-log-sources', icon: ArchitectureSquircleIcon },
  { label: 'About', target: 'final-cta', icon: InfoSquircleIcon },
];

const ARCH_SCENES = new Set([
  'scene-log-sources',
  'scene-threat-intel',
  'scene-detection-rules',
  'scene-mitre-attack',
  'scene-playbooks',
  'scene-reports',
  'scene-admin',
  'scene-ui-audit',
  'scene-settings',
]);

export const StorytellingNavbar: React.FC<StorytellingNavbarProps> = ({
  isDark,
  activeSceneId,
  onToggleTheme,
  onNavigate,
  onScrollTo,
}) => {
  const { isAuthenticated } = useAuth();
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const progressRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let rafId = 0;
    const updateScroll = () => {
      rafId = 0;
      const y = window.scrollY;
      setScrolled(y > 32);
      if (progressRef.current) {
        const max = document.documentElement.scrollHeight - window.innerHeight;
        const ratio = max > 0 ? Math.min(1, Math.max(0, y / max)) : 0;
        progressRef.current.style.transform = `scaleX(${ratio.toFixed(4)})`;
      }
    };

    const onScroll = () => {
      if (!rafId) rafId = window.requestAnimationFrame(updateScroll);
    };

    updateScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, []);

  useEffect(() => {
    if (!mobileOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileOpen]);

  const isNavActive = (target: string): boolean => {
    if (!scrolled || activeSceneId === 'hero') return target === 'hero';
    if (activeSceneId === 'platform-intro') return target === 'platform-intro';
    if (activeSceneId === 'final-cta') return target === 'final-cta';
    if (!activeSceneId) return false;
    if (target === 'scene-log-sources') return ARCH_SCENES.has(activeSceneId);
    if (target === 'scene-dashboard') return !ARCH_SCENES.has(activeSceneId);
    return false;
  };

  const handleLinkClick = (target: string) => {
    setMobileOpen(false);
    onScrollTo(target);
  };

  const openTextShadow = !scrolled ? 'sx-open-text-shadow' : '';
  const linkMuted = isDark
    ? 'text-[#FFF0DC]/76 hover:text-[#FFF0DC] hover:bg-[#FFF0DC]/[0.06]'
    : 'text-[#4A111A]/82 hover:text-[#790B13] hover:bg-[#790B13]/[0.06]';
  const linkActive = isDark ? 'text-[#FFF0DC] font-semibold' : 'text-[#790B13] font-semibold';
  const iconButtonTone = isDark
    ? 'border border-[#FFF0DC]/14 bg-[#FFF0DC]/[0.07] text-[#FFF0DC] hover:bg-[#FFF0DC]/[0.14] hover:border-[#FFF0DC]/24'
    : 'border border-[#790B13]/15 bg-[#FFF0DC]/90 text-[#790B13] hover:bg-[#FFF0DC] hover:border-[#790B13]/28 hover:text-[#4A111A]';
  const activePillTone = isDark
    ? 'bg-[#FFF0DC]/[0.14] shadow-[inset_0_1px_0_rgba(255,240,220,0.18)]'
    : 'bg-[#790B13]/[0.11] shadow-[inset_0_1px_0_rgba(255,255,255,0.75)]';
  const navDockTone = isDark
    ? scrolled
      ? 'border-transparent bg-transparent'
      : 'border-[#FFF0DC]/12 bg-[#0B090A]/48 backdrop-blur-md shadow-[inset_0_1px_0_rgba(255,240,220,0.12),0_8px_24px_-8px_rgba(11,9,10,0.55)]'
    : scrolled
      ? 'border-transparent bg-transparent'
      : 'border-[#790B13]/14 bg-[#FFF0DC]/78 backdrop-blur-md shadow-[inset_0_1px_0_rgba(255,255,255,0.72),0_8px_24px_-8px_rgba(43,9,14,0.14)]';
  const drawerLinkMuted = isDark
    ? 'text-[#FFF0DC]/85 hover:text-[#FFF0DC] hover:bg-[#FFF0DC]/10'
    : 'text-[#790B13]/85 hover:text-[#4A111A] hover:bg-[#790B13]/10';
  const drawerLinkActive = isDark ? 'text-[#FFF0DC] bg-[#FFF0DC]/[0.12]' : 'text-[#790B13] bg-[#790B13]/[0.10]';

  return (
    <header className="sx-glass-nav fixed inset-x-0 top-0 z-50 pointer-events-none">
      {/* Seamless top-down atmospheric veil at page top; dissolves when floating capsule activates */}
      <div
        aria-hidden="true"
        className={`sx-nav-veil ${scrolled ? 'opacity-0' : 'opacity-100'}`}
      />

      <div
        className={`mx-auto max-w-7xl transition-[padding] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] ${
          scrolled ? 'px-3 pt-2.5 sm:px-5' : 'px-4 pt-2.5 sm:px-6'
        }`}
      >
        <div
          className={`sx-nav-bar pointer-events-auto relative overflow-hidden flex h-[60px] items-center justify-between rounded-2xl transition-[background-color,box-shadow,border-color,padding] duration-250 ease-[cubic-bezier(0.23,1,0.32,1)] ${
            scrolled
              ? isDark
                ? 'sx-nav-bar-scrolled px-4 sm:px-5'
                : 'sx-nav-bar-scrolled px-4 sm:px-5'
              : 'px-1.5 sm:px-2'
          }`}
        >
          {/* Brand Lockup */}
          <button
            type="button"
            onClick={() => handleLinkClick('hero')}
            className="sx-pressable flex items-center rounded-[10px] py-1 pr-2 text-left transition-transform duration-100 ease-[cubic-bezier(0.23,1,0.32,1)] active:scale-[0.97] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--sx-accent)]"
            aria-label="SentinelX Home"
          >
            <BrandLogo
              variant="horizontal"
              theme={isDark ? 'dark' : 'light'}
              size="md"
              priority
              className="h-9 sm:h-10"
            />
          </button>

          {/* Center Segmented Pill Navigation Dock */}
          <nav
            className={`hidden items-center gap-0.5 rounded-full border p-1 text-[13.5px] font-medium tracking-[-0.01em] transition-[background-color,border-color,box-shadow] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] lg:flex ${navDockTone}`}
            aria-label="Primary"
          >
            {NAV_LINKS.map((item) => {
              const active = isNavActive(item.target);
              const Icon = item.icon;
              return (
                <button
                  key={item.label}
                  type="button"
                  onClick={() => handleLinkClick(item.target)}
                  aria-current={active ? 'page' : undefined}
                  className={`group sx-pressable relative rounded-full px-3.5 py-1.5 whitespace-nowrap transition-[color,background-color,transform] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] active:scale-[0.97] ${
                    active ? linkActive : linkMuted
                  } ${scrolled ? '' : openTextShadow}`}
                >
                  {active && (
                    <motion.span
                      layoutId="sx-nav-active-pill"
                      transition={{ type: 'spring', bounce: 0, duration: 0.32 }}
                      aria-hidden="true"
                      className={`absolute inset-0 rounded-full ${activePillTone}`}
                    />
                  )}
                  <span className="relative z-10 flex items-center gap-1.5">
                    <Icon
                      className={`h-[15px] w-[15px] shrink-0 transition-transform duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] group-hover:scale-[1.06] ${
                        active ? 'opacity-100' : 'opacity-80 group-hover:opacity-100'
                      }`}
                    />
                    <span>{item.label}</span>
                  </span>
                </button>
              );
            })}
          </nav>

          {/* Right Action Controls */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={`Switch to ${isDark ? 'light' : 'dark'} mode`}
              title={`Switch to ${isDark ? 'light' : 'dark'} mode`}
              className={`sx-pressable flex h-9 w-9 items-center justify-center rounded-full transition-[color,background-color,border-color,transform] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] active:scale-[0.96] ${iconButtonTone}`}
            >
              <AnimatePresence mode="wait" initial={false}>
                <motion.span
                  key={isDark ? 'sun' : 'moon'}
                  initial={{ opacity: 0, rotate: -35, scale: 0.85 }}
                  animate={{ opacity: 1, rotate: 0, scale: 1 }}
                  exit={{ opacity: 0, rotate: 35, scale: 0.85 }}
                  transition={{ duration: 0.16, ease: [0.23, 1, 0.32, 1] }}
                  className="inline-flex items-center justify-center"
                >
                  {isDark ? (
                    <SunSquircleIcon className="h-[17px] w-[17px]" />
                  ) : (
                    <MoonSquircleIcon className="h-[17px] w-[17px]" />
                  )}
                </motion.span>
              </AnimatePresence>
            </button>

            <button
              type="button"
              onClick={() => onNavigate(isAuthenticated ? '/dashboard' : '/login')}
              className="group sx-pressable-primary hidden h-9 items-center gap-1.5 rounded-full px-5 text-[13px] font-semibold tracking-[-0.01em] transition-transform duration-100 ease-[cubic-bezier(0.23,1,0.32,1)] active:scale-[0.97] sm:inline-flex"
            >
              <span>{isAuthenticated ? 'Open SOC' : 'Sign in'}</span>
              <ArrowRight className="h-3.5 w-3.5 transition-transform duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] group-hover:translate-x-0.5" strokeWidth={1.75} />
            </button>

            <button
              type="button"
              onClick={() => setMobileOpen((prev) => !prev)}
              aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileOpen}
              className={`sx-pressable flex h-9 w-9 items-center justify-center rounded-full transition-[color,background-color,border-color,transform] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] active:scale-[0.96] lg:hidden ${iconButtonTone}`}
            >
              {mobileOpen ? (
                <X className="h-4 w-4" strokeWidth={1.5} />
              ) : (
                <MenuSquircleIcon className="h-[18px] w-[18px]" />
              )}
            </button>
          </div>

          {/* GPU-composited reading progress hairline integrated inside floating capsule */}
          <div
            ref={progressRef}
            aria-hidden="true"
            className={`sx-scroll-progress transition-opacity duration-200 ${
              scrolled ? 'opacity-100' : 'opacity-0'
            }`}
          />
        </div>

        {/* Mobile Drawer Backdrop Scrim + Near-Opaque Surface (prevents Hero h1 bleed-through) */}
        <AnimatePresence>
          {mobileOpen && (
            <>
              <motion.div
                key="sx-mobile-scrim"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.16 }}
                aria-hidden="true"
                onClick={() => setMobileOpen(false)}
                className="pointer-events-auto fixed inset-0 -z-10 bg-[#0B090A]/65 backdrop-blur-xs lg:hidden"
              />
              <motion.div
                key="sx-mobile-drawer"
                initial={{ opacity: 0, y: -8, scale: 0.985 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -6, scale: 0.985 }}
                transition={{ duration: 0.2, ease: [0.23, 1, 0.32, 1] }}
                style={{ transformOrigin: 'top center' }}
                className={`pointer-events-auto mt-2 rounded-2xl border px-4 pb-4 pt-3 shadow-2xl lg:hidden ${
                  isDark
                    ? 'border-[#FFF0DC]/16 bg-[#171416]/[0.97] text-[#FFF0DC]'
                    : 'border-[#790B13]/18 bg-[#FFF0DC]/[0.98] text-[#790B13]'
                }`}
              >
              <div className="flex flex-col gap-1">
                {NAV_LINKS.map((item) => {
                  const active = isNavActive(item.target);
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.label}
                      type="button"
                      onClick={() => handleLinkClick(item.target)}
                      aria-current={active ? 'page' : undefined}
                      className={`group sx-pressable flex items-center gap-2.5 rounded-[8px] px-3 py-2.5 text-left text-sm ${
                        active ? `${drawerLinkActive} font-semibold` : `${drawerLinkMuted} font-medium`
                      }`}
                    >
                      <Icon
                        className={`h-[18px] w-[18px] shrink-0 transition-transform duration-150 group-hover:scale-[1.06] ${
                          active ? 'opacity-100' : 'opacity-85 group-hover:opacity-100'
                        }`}
                      />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </div>
              <div className="mt-3 flex flex-col gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setMobileOpen(false);
                    onNavigate(isAuthenticated ? '/dashboard' : '/login');
                  }}
                  className="sx-pressable-primary inline-flex h-10 items-center justify-center gap-1.5 rounded-[8px] text-sm font-medium"
                >
                  {isAuthenticated ? 'Open SOC' : 'Sign in'}
                  <ArrowRight className="h-4 w-4" strokeWidth={1.5} />
                </button>
              </div>
              </motion.div>
            </>
          )}
        </AnimatePresence>
      </div>
    </header>
  );
};
