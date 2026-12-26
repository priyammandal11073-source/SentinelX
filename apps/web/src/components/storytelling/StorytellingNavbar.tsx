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
    ? 'text-[#FFF0DC]/85 hover:text-[#FFF0DC] hover:bg-[#FFF0DC]/[0.06]'
    : 'text-[#790B13]/85 hover:text-[#4A111A] hover:bg-[#790B13]/[0.06]';
  const linkActive = isDark ? 'text-[#FFF0DC] font-semibold' : 'text-[#790B13] font-semibold';
  const iconButtonTone = isDark
    ? 'bg-[#FFF0DC]/[0.10] text-[#FFF0DC] hover:bg-[#FFF0DC]/[0.18]'
    : 'bg-[#FFF0DC]/95 text-[#790B13] hover:bg-[#FFF0DC] hover:text-[#4A111A]';
  const activePillTone = isDark ? 'bg-[#FFF0DC]/[0.12]' : 'bg-[#790B13]/[0.12]';
  const drawerLinkMuted = isDark
    ? 'text-[#FFF0DC] hover:text-[#FFF0DC] hover:bg-[#FFF0DC]/10'
    : 'text-[#790B13] hover:text-[#4A111A] hover:bg-[#790B13]/10';
  const drawerLinkActive = isDark ? 'text-[#FFF0DC] bg-[#FFF0DC]/[0.10]' : 'text-[#790B13] bg-[#790B13]/[0.10]';

  return (
    <header className="sx-glass-nav fixed inset-x-0 top-0 z-50 pointer-events-none">
      {/* Seamless top-down atmospheric veil at page top; dissolves when floating capsule activates */}
      <div
        aria-hidden="true"
        className={`sx-nav-veil ${scrolled ? 'opacity-0' : 'opacity-100'}`}
      />

      <div
        className={`mx-auto max-w-7xl transition-[padding] duration-300 ease-out ${
          scrolled ? 'px-3 pt-2.5 sm:px-5' : 'px-4 pt-1 sm:px-6'
        }`}
      >
        <div
          className={`sx-nav-bar pointer-events-auto relative overflow-hidden flex h-14 items-center justify-between rounded-2xl transition-[background-color,box-shadow,padding] duration-300 ease-out ${
            scrolled
              ? isDark
                ? 'sx-nav-bar-scrolled px-4 sm:px-5 bg-[#0B090A]/80 backdrop-blur-md'
                : 'sx-nav-bar-scrolled px-4 sm:px-5 bg-[#FFF0DC]/88 backdrop-blur-md'
              : 'px-1 sm:px-2'
          }`}
        >
          {/* Brand Lockup — Official Horizontal Lockup (Alabaster ink over transparent artwork, Midnight Slate on Light scrolled capsule) */}
          <button
            type="button"
            onClick={() => handleLinkClick('hero')}
            className="sx-pressable flex items-center rounded-[8px] py-1 pr-2 text-left"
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

          {/* Center Navigation Links with segmented theme icons and borderless spring indicator */}
          <nav
            className="hidden items-center gap-1 text-sm font-medium lg:flex"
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
                  className={`group sx-pressable relative rounded-[8px] px-3 py-1.5 whitespace-nowrap transition-colors ${
                    active ? linkActive : linkMuted
                  } ${openTextShadow}`}
                >
                  {active && (
                    <motion.span
                      layoutId="sx-nav-active-pill"
                      transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                      aria-hidden="true"
                      className={`absolute inset-0 rounded-[8px] ${activePillTone}`}
                    />
                  )}
                  <span className="relative z-10 flex items-center gap-2">
                    <Icon
                      className={`h-[16px] w-[16px] shrink-0 transition-transform duration-150 group-hover:scale-[1.06] ${
                        active ? 'opacity-100' : 'opacity-85 group-hover:opacity-100'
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
              className={`sx-pressable flex h-9 w-9 items-center justify-center rounded-[8px] ${iconButtonTone}`}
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
                    <SunSquircleIcon className="h-[18px] w-[18px]" />
                  ) : (
                    <MoonSquircleIcon className="h-[18px] w-[18px]" />
                  )}
                </motion.span>
              </AnimatePresence>
            </button>

            <button
              type="button"
              onClick={() => onNavigate(isAuthenticated ? '/dashboard' : '/login')}
              className="sx-pressable-primary hidden h-9 items-center gap-1.5 rounded-[8px] px-4 text-sm font-medium sm:inline-flex"
            >
              {isAuthenticated ? 'Open SOC' : 'Sign in'}
              <ArrowRight className="h-4 w-4" strokeWidth={1.5} />
            </button>

            <button
              type="button"
              onClick={() => setMobileOpen((prev) => !prev)}
              aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileOpen}
              className={`sx-pressable flex h-9 w-9 items-center justify-center rounded-[8px] lg:hidden ${iconButtonTone}`}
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
