import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  SunSquircleIcon,
  MoonSquircleIcon,
  ArrowRight,
  MenuSquircleIcon,
  X,
  TerminalSquircleIcon,
} from '../icons';
import { useTheme } from '../../context/ThemeContext';
import { useAuth } from '../../context/AuthContext';
import { useRouter } from '../../context/RouterContext';
import { BrandLogo } from '../common/BrandLogo';
import { useLiquidGlassRef } from '../glass/LiquidGlassProvider';
import { ScrollProgressController } from './3d/ScrollProgressController';

export const LandingNavbar: React.FC = () => {
  const { theme, toggleTheme } = useTheme();
  const { isAuthenticated } = useAuth();
  const { navigate } = useRouter();
  const [isScrolled, setIsScrolled] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [activeId, setActiveId] = useState('overview');
  const headerRef = useLiquidGlassRef<HTMLElement>('chrome');

  const navLinks = [
    { label: 'Overview', href: '#overview', id: 'overview' },
    { label: 'Capabilities', href: '#capabilities', id: 'capabilities' },
    { label: 'Detection', href: '#detection', id: 'detection' },
    { label: 'Response', href: '#response', id: 'response' },
    { label: 'Visibility', href: '#visibility', id: 'visibility' },
    { label: 'Architecture', href: '#architecture', id: 'architecture' },
  ];

  useEffect(() => {
    let rafId = 0;
    const syncActive = () => {
      rafId = 0;
      setIsScrolled(window.scrollY > 24);
      const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      const p = Math.max(0, Math.min(1, window.scrollY / maxScroll));

      const checkpoints = ScrollProgressController.CHECKPOINTS;
      let next = checkpoints[0].id;
      for (let i = 0; i < checkpoints.length; i++) {
        const [start, end] = checkpoints[i].range;
        if (p >= start && p <= end) {
          next = checkpoints[i].id;
          break;
        }
      }
      setActiveId((prev) => (prev === next ? prev : next));
    };

    const onScroll = () => {
      if (!rafId) rafId = requestAnimationFrame(syncActive);
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    syncActive();
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', onScroll);
    };
  }, []);

  const handleLinkClick = (e: React.MouseEvent<HTMLAnchorElement>, href: string, id: string) => {
    e.preventDefault();
    setIsMobileMenuOpen(false);
    setActiveId(id);
    navigate(href);
  };

  return (
    <header
      ref={headerRef}
      data-lg-adaptive="true"
      className={`fixed top-3 inset-x-3 sm:inset-x-6 z-50 mx-auto max-w-7xl rounded-2xl glass-topbar border border-[#4A111A]/10 dark:border-[var(--line)] shadow-[0_10px_30px_-10px_rgba(23,20,22,0.12)] dark:shadow-none transition-[border-color,padding] duration-200 ease-out ${
        isScrolled ? 'py-2.5 border-[#4A111A]/15 dark:border-[var(--line-strong)]' : 'py-3'
      }`}
    >
      <div className="px-3.5 sm:px-6">
        <div className="flex items-center justify-between">
          {/* Official Brand Logo & Wordmark */}
          <a
            href="#overview"
            onClick={(e) => handleLinkClick(e, '#overview', 'overview')}
            className="flex items-center gap-2.5 group focus:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-lg"
          >
            <div className="relative flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--line)] bg-[var(--card-subtle)]">
              <BrandLogo variant="icon" size={18} priority className="shrink-0" />
            </div>
            <span className="text-sm font-semibold tracking-tight text-foreground">
              Sentinel<span className="text-[var(--red)]">X</span>
            </span>
          </a>

          {/* Desktop 6-Scene Navigation Links */}
          <nav className="hidden lg:flex items-center gap-1" aria-label="3D Environment Sections">
            {navLinks.map((link) => {
              const isActive = activeId === link.id;
              return (
                <a
                  key={link.id}
                  href={link.href}
                  onClick={(e) => handleLinkClick(e, link.href, link.id)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors select-none cursor-pointer ${
                    isActive
                      ? 'text-foreground font-semibold bg-[var(--card-subtle)]'
                      : 'text-muted-foreground hover:text-foreground hover:bg-[var(--card-elevated)]'
                  }`}
                >
                  {link.label}
                </a>
              );
            })}
          </nav>

          {/* Right Action Bar */}
          <div className="hidden lg:flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={toggleTheme}
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--line)] bg-[var(--card-elevated)] text-foreground hover:bg-[var(--card-subtle)] hover:border-[var(--line-strong)] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer select-none"
              title={`Switch to ${theme === 'dark' ? 'Light' : 'Dark'} mode`}
              aria-label="Toggle theme"
            >
              {theme === 'dark' ? (
                <SunSquircleIcon className="h-[18px] w-[18px] shrink-0" />
              ) : (
                <MoonSquircleIcon className="h-[18px] w-[18px] shrink-0" />
              )}
            </button>

            <button
              type="button"
              onClick={() => navigate('/login')}
              className="inline-flex items-center justify-center gap-1.5 px-3.5 h-9 rounded-lg text-xs font-medium border border-[var(--line)] bg-[var(--card-elevated)] text-foreground hover:bg-[var(--card-subtle)] transition-colors cursor-pointer select-none focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <TerminalSquircleIcon className="h-[16px] w-[16px] shrink-0" />
              <span>Sign In</span>
            </button>

            <button
              type="button"
              onClick={() => navigate('/dashboard')}
              className="inline-flex items-center justify-center gap-1.5 px-4 h-9 rounded-lg text-xs font-medium bg-primary text-primary-foreground hover:bg-primary/90 border border-transparent transition-colors cursor-pointer select-none focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <span>{isAuthenticated ? 'Enter Dashboard' : 'Access Dashboard'}</span>
              <ArrowRight className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} />
            </button>
          </div>

          {/* Mobile / Tablet Controls */}
          <div className="flex lg:hidden items-center gap-2">
            <button
              type="button"
              onClick={toggleTheme}
              className="flex h-10 w-10 items-center justify-center rounded-lg border border-[var(--line)] bg-[var(--card-elevated)] text-foreground cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              aria-label="Toggle theme"
            >
              {theme === 'dark' ? (
                <SunSquircleIcon className="h-[18px] w-[18px] shrink-0" />
              ) : (
                <MoonSquircleIcon className="h-[18px] w-[18px] shrink-0" />
              )}
            </button>
            <button
              type="button"
              onClick={() => setIsMobileMenuOpen((v) => !v)}
              className="flex h-10 w-10 items-center justify-center rounded-lg border border-[var(--line)] bg-[var(--card-elevated)] text-foreground cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              aria-label="Toggle navigation menu"
              aria-expanded={isMobileMenuOpen}
            >
              {isMobileMenuOpen ? (
                <X className="h-5 w-5 shrink-0" strokeWidth={1.75} />
              ) : (
                <MenuSquircleIcon className="h-[20px] w-[20px] shrink-0" />
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Menu Drawer */}
      <AnimatePresence>
        {isMobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            className="lg:hidden border-t border-[var(--line)] bg-[var(--card)] px-4 py-4 space-y-3 rounded-b-2xl"
          >
            <nav className="flex flex-col space-y-1">
              {navLinks.map((link) => {
                const isActive = activeId === link.id;
                return (
                  <a
                    key={link.id}
                    href={link.href}
                    onClick={(e) => handleLinkClick(e, link.href, link.id)}
                    className={`flex items-center px-3.5 h-10 text-xs font-medium rounded-lg transition-colors cursor-pointer ${
                      isActive
                        ? 'text-foreground font-semibold bg-[var(--card-subtle)]'
                        : 'text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    {link.label}
                  </a>
                );
              })}
            </nav>

            <div className="pt-2 border-t border-[var(--line)] grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  setIsMobileMenuOpen(false);
                  navigate('/login');
                }}
                className="flex items-center justify-center gap-1.5 h-10 rounded-lg border border-[var(--line)] bg-[var(--card-elevated)] text-xs font-semibold text-foreground cursor-pointer"
              >
                <TerminalSquircleIcon className="h-[16px] w-[16px] shrink-0" />
                <span>Sign In</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsMobileMenuOpen(false);
                  navigate('/dashboard');
                }}
                className="flex items-center justify-center gap-1.5 h-10 rounded-lg bg-primary text-primary-foreground text-xs font-semibold cursor-pointer"
              >
                <span>Enter Dashboard</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
};

export default LandingNavbar;
