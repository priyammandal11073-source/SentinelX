import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowRight, Menu, Moon, Sun, Terminal, X } from '../../icons';
import { useTheme } from '../../../context/ThemeContext';
import { useAuth } from '../../../context/AuthContext';
import { useRouter } from '../../../context/RouterContext';
import { BrandLogo } from '../../common/BrandLogo';
import { LANDING_SCENES, SceneId } from './storyboard';

export interface LandingNavigationProps {
  activeScene: SceneId;
  onJumpToScene: (id: SceneId) => void;
}

const DEFAULT_HOME_BEAT = LANDING_SCENES[0].id;

/**
 * LandingNavigation — Frosted obsidian floating header.
 * Uses semantic --sx-landing-* tokens and connects directly to real SentinelX routes.
 */
export const LandingNavigation: React.FC<LandingNavigationProps> = ({
  activeScene,
  onJumpToScene,
}) => {
  const { theme, toggleTheme } = useTheme();
  const { isAuthenticated } = useAuth();
  const { navigate } = useRouter();
  const [isScrolled, setIsScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const isDark = theme === 'dark';

  const navItems = LANDING_SCENES.filter((s) => s.showInHeader);

  useEffect(() => {
    let raf = 0;
    const onScroll = () => {
      if (raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        setIsScrolled(window.scrollY > 36);
      });
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => {
      if (raf) cancelAnimationFrame(raf);
      window.removeEventListener('scroll', onScroll);
    };
  }, []);

  const handleNav = (id: SceneId) => {
    setMobileOpen(false);
    onJumpToScene(id);
  };

  const handleEnterSoc = () => {
    setMobileOpen(false);
    navigate(isAuthenticated ? '/dashboard' : '/login');
  };

  return (
    <header
      className={`fixed top-3 inset-x-3 sm:inset-x-6 z-50 mx-auto max-w-7xl rounded-2xl border-0 backdrop-blur-2xl transition-[background-color,padding,box-shadow] duration-200 ${
        isScrolled
          ? 'bg-[var(--sx-landing-glass-nav-scrolled)] shadow-[var(--sx-landing-shadow)] py-2'
          : 'bg-[var(--sx-landing-glass-nav)] shadow-[var(--sx-landing-shadow)] py-2.5'
      }`}
    >
      <div className="px-4 sm:px-6 flex items-center justify-between gap-4">
        {/* Official SentinelX Brand Identity */}
        <button
          type="button"
          onClick={() => handleNav(DEFAULT_HOME_BEAT)}
          className="inline-flex items-center gap-2.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--sx-landing-ivory)] rounded-lg cursor-pointer shrink-0"
          aria-label="SentinelX Home"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-lg border-0 bg-[var(--sx-landing-burgundy-dark)]/85 shadow-[inset_0_1px_0_rgba(255,240,220,0.08)]">
            <BrandLogo variant="icon" theme={isDark ? 'dark' : 'light'} size={18} priority />
          </span>
          <span className="text-sm font-semibold tracking-tight text-[var(--sx-landing-ivory)]">
            Sentinel<span className="text-[var(--sx-landing-rose-ink)]">X</span>
          </span>
        </button>

        {/* Desktop Chapter Navigation */}
        <nav
          aria-label="Landing chapters"
          className="hidden lg:flex items-center gap-1"
        >
          {navItems.map((scene) => {
            const isActive = activeScene === scene.id;
            return (
              <button
                key={scene.id}
                type="button"
                onClick={() => handleNav(scene.id)}
                className={`relative px-3 py-1.5 text-xs rounded-lg transition-colors duration-200 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--sx-landing-ivory)] ${
                  isActive
                    ? 'text-[var(--sx-landing-ivory)] font-medium'
                    : 'text-[var(--sx-landing-ivory-soft)]/78 hover:text-[var(--sx-landing-ivory)] hover:bg-[#FFF0DC]/6'
                }`}
              >
                {isActive && (
                  <motion.span
                    layoutId="sx-landing-nav-pill"
                    transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                    className={`absolute inset-0 rounded-lg border-0 ${
                      isDark ? 'bg-[var(--sx-landing-burgundy)]/72' : 'bg-[var(--sx-landing-burgundy)] text-[#FFF0DC]'
                    }`}
                    aria-hidden="true"
                  />
                )}
                <span className={`relative z-10 ${isActive ? 'text-[#FFF0DC]' : ''}`}>{scene.navLabel}</span>
              </button>
            );
          })}
        </nav>

        {/* Desktop Actions */}
        <div className="hidden lg:flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={`Switch to ${isDark ? 'light' : 'dark'} theme`}
            title={`Switch to ${isDark ? 'light' : 'dark'} mode`}
            className="flex h-9 w-9 items-center justify-center rounded-lg border-0 bg-[var(--sx-landing-surface)] hover:bg-[var(--sx-landing-surface-hover)] text-[var(--sx-landing-ivory)] transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--sx-landing-ring)]"
          >
            {isDark ? <Sun className="h-4 w-4" strokeWidth={1.75} /> : <Moon className="h-4 w-4" strokeWidth={1.75} />}
          </button>

          <button
            type="button"
            onClick={() => navigate('/login')}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 h-9 rounded-lg text-xs font-medium text-[var(--sx-landing-ivory)] border-0 bg-[var(--sx-landing-surface)] hover:bg-[var(--sx-landing-surface-hover)] transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--sx-landing-ring)]"
          >
            <Terminal
              className="h-3.5 w-3.5 text-[var(--sx-landing-rose-ink)]"
              strokeWidth={1.75}
            />
            <span>Sign in</span>
          </button>

          <button
            type="button"
            onClick={handleEnterSoc}
            className="inline-flex items-center justify-center gap-1.5 px-4 h-9 rounded-lg text-xs font-medium bg-[var(--sx-landing-burgundy)] text-[#FFF0DC] hover:bg-[var(--sx-landing-burgundy-hover)] border-0 shadow-[0_10px_24px_-10px_rgba(0,0,0,0.42)] transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--sx-landing-ring)] active:scale-[0.98]"
          >
            <span>{isAuthenticated ? 'Enter dashboard' : 'Enter the SOC'}</span>
            <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.75} />
          </button>
        </div>

        {/* Mobile Controls */}
        <div className="flex lg:hidden items-center gap-2">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={`Switch to ${isDark ? 'light' : 'dark'} theme`}
            className="flex h-10 w-10 items-center justify-center rounded-lg border-0 bg-[var(--sx-landing-surface)] text-[var(--sx-landing-ivory)] cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--sx-landing-ring)]"
          >
            {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            className="flex h-10 w-10 items-center justify-center rounded-lg border-0 bg-[var(--sx-landing-surface)] hover:bg-[var(--sx-landing-surface-hover)] text-[var(--sx-landing-ivory)] cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--sx-landing-ring)]"
            aria-label="Toggle navigation menu"
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.22, ease: [0.23, 1, 0.32, 1] }}
            className="lg:hidden overflow-hidden border-t border-[#FFF0DC]/12 mt-2"
          >
            <div className="px-4 py-4 space-y-3">
              <nav className="grid grid-cols-2 gap-1.5" aria-label="Mobile landing chapters">
                {LANDING_SCENES.map((scene) => {
                  const isActive = activeScene === scene.id;
                  return (
                    <button
                      key={scene.id}
                      type="button"
                      onClick={() => handleNav(scene.id)}
                      className={`flex items-center gap-2 px-3 py-2.5 rounded-lg text-left text-xs transition-colors cursor-pointer ${
                        isActive
                          ? 'bg-[var(--sx-landing-burgundy)]/52 text-[var(--sx-landing-ivory)] border border-[#FFF0DC]/14 font-medium'
                          : 'text-[var(--sx-landing-ivory-soft)]/82 hover:text-[var(--sx-landing-ivory)] hover:bg-[#FFF0DC]/6 border border-transparent'
                      }`}
                    >
                      <span className="font-mono text-[11px] tabular-nums text-[var(--sx-landing-taupe)]">
                        {scene.index}
                      </span>
                      <span>{scene.navLabel}</span>
                    </button>
                  );
                })}
              </nav>

              <div className="pt-3 border-t border-[#FFF0DC]/12 grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setMobileOpen(false);
                    navigate('/login');
                  }}
                  className="inline-flex items-center justify-center gap-1.5 h-10 rounded-lg border border-[#FFF0DC]/14 bg-[var(--sx-landing-charcoal)]/70 text-xs font-medium text-[var(--sx-landing-ivory)] cursor-pointer"
                >
                  <Terminal className="h-3.5 w-3.5 text-[var(--sx-landing-rose-ink)]" />
                  <span>Sign in</span>
                </button>
                <button
                  type="button"
                  onClick={handleEnterSoc}
                  className="inline-flex items-center justify-center gap-1.5 h-10 rounded-lg bg-[var(--sx-landing-burgundy)] text-[var(--sx-landing-ivory)] border border-[#FFF0DC]/14 text-xs font-medium cursor-pointer"
                >
                  <span>Enter the SOC</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
};
