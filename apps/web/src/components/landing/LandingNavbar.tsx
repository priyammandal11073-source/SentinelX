import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Sun, Moon, ArrowRight, Menu, X, Terminal, ExternalLink } from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';
import { useAuth } from '../../context/AuthContext';
import { useRouter } from '../../context/RouterContext';
import { BrandLogo } from '../common/BrandLogo';
import { useLiquidGlassRef } from '../glass/LiquidGlassProvider';

export const LandingNavbar: React.FC = () => {
  const { theme, toggleTheme } = useTheme();
  const { isAuthenticated } = useAuth();
  const { navigate } = useRouter();
  const [isScrolled, setIsScrolled] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [activeSection, setActiveSection] = useState('overview');
  const isProgrammaticScrollRef = useRef<number>(0);
  const headerRef = useLiquidGlassRef<HTMLElement>('chrome');

  const navLinks = [
    { label: 'Overview', href: '#overview' },
    { label: 'Observe', href: '#observe' },
    { label: 'Detect', href: '#detect' },
    { label: 'Investigate', href: '#investigate' },
    { label: 'Respond', href: '#respond' },
    { label: 'Platform', href: '#platform' },
  ];

  useEffect(() => {
    const sectionTargets = [
      { id: 'overview', targets: ['overview', 'hero'] },
      { id: 'observe', targets: ['threat-investigation', 'observe', 'autonomy'] },
      { id: 'detect', targets: ['detection-core', 'detect', 'engine'] },
      { id: 'investigate', targets: ['capabilities', 'investigate'] },
      { id: 'respond', targets: ['architecture', 'respond', 'architecture-flow'] },
      { id: 'platform', targets: ['showcase', 'platform', 'product-showcase', 'offline-first'] },
    ];

    const handleScroll = () => {
      setIsScrolled(window.scrollY > 20);

      // Do not fight active section while smooth programmatic scroll is animating
      if (Date.now() < isProgrammaticScrollRef.current) return;

      const probeY = window.scrollY + 140;
      for (let i = sectionTargets.length - 1; i >= 0; i--) {
        const item = sectionTargets[i];
        for (const t of item.targets) {
          const el = document.getElementById(t);
          if (el) {
            const top = el.getBoundingClientRect().top + window.scrollY;
            if (probeY >= top) {
              setActiveSection(item.id);
              return;
            }
          }
        }
      }
      setActiveSection('overview');
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    handleScroll();
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const handleLinkClick = (e: React.MouseEvent<HTMLAnchorElement>, href: string) => {
    e.preventDefault();
    setIsMobileMenuOpen(false);
    const targetKey = href.replace('#', '');
    isProgrammaticScrollRef.current = Date.now() + 850;
    setActiveSection(targetKey);
    navigate(href);
  };

  return (
    <header
      ref={headerRef}
      data-lg-adaptive="true"
      className={`fixed top-3 inset-x-3 sm:inset-x-6 z-50 mx-auto max-w-7xl rounded-2xl glass-topbar transition-[border-color,padding] duration-200 ease-out ${isScrolled
        ? 'py-2.5 border-[var(--line-strong)]'
        : 'py-3'
        }`}
    >
      <div className="px-3.5 sm:px-6">
        <div className="flex items-center justify-between">
          {/* Brand Logo & Wordmark */}
          <a
            href="#overview"
            onClick={(e) => handleLinkClick(e, '#overview')}
            className="flex items-center gap-2.5 group focus:outline-none"
          >
            <div className="relative flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--line)] bg-[var(--card-subtle)]">
              <BrandLogo variant="icon" size={18} priority className="shrink-0" />
            </div>
            <div className="flex items-center gap-2">
              <span className="text-sm font-semibold tracking-tight text-foreground">
                Sentinel<span className="text-[var(--red)]">X</span>
              </span>
              <span className="text-[11px] font-mono text-muted-foreground border-l border-[var(--line)] pl-2">
                v1.0
              </span>
            </div>
          </a>

          {/* Desktop Navigation Links */}
          <nav className="hidden md:flex items-center gap-1">
            {navLinks.map((link) => {
              const isActive = activeSection === link.href.replace('#', '');
              return (
                <a
                  key={link.label}
                  href={link.href}
                  onClick={(e) => handleLinkClick(e, link.href)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors select-none cursor-pointer ${isActive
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
          <div className="hidden sm:flex items-center gap-2.5">
            {/* Operational Status */}
            <div className="hidden lg:flex items-center gap-2 px-2.5 py-1.5 rounded-lg border border-[var(--line)] bg-[var(--card-elevated)] text-[11px] font-mono text-muted-foreground">
              <span className="h-1.5 w-1.5 rounded-full bg-status-online shrink-0" />
              <span>Defense core • Online</span>
            </div>

            {/* GitHub Repository Link */}
            <a
              href="https://github.com/priyam11073/SentinelX"
              target="_blank"
              rel="noreferrer noopener"
              className="flex h-10 w-10 items-center justify-center rounded-lg border border-[var(--line)] bg-[var(--card-elevated)] text-muted-foreground hover:text-foreground hover:bg-[var(--card-subtle)] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              title="View on GitHub"
              aria-label="View on GitHub"
            >
              <svg className="h-4 w-4 fill-current" viewBox="0 0 24 24">
                <path fillRule="evenodd" clipRule="evenodd" d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z" />
              </svg>
            </a>

            {/* Theme Toggle Button */}
            <button
              type="button"
              onClick={toggleTheme}
              className="flex h-10 w-10 items-center justify-center rounded-lg border border-[var(--line)] bg-[var(--card-elevated)] text-foreground hover:bg-[var(--card-subtle)] hover:border-[var(--line-strong)] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer select-none"
              title={`Switch to ${theme === 'dark' ? 'Light' : 'Dark'} mode`}
              aria-label="Toggle theme"
            >
              {theme === 'dark' ? (
                <Sun className="h-4 w-4 shrink-0" strokeWidth={1.75} />
              ) : (
                <Moon className="h-4 w-4 shrink-0" strokeWidth={1.75} />
              )}
            </button>

            {/* Primary Action Button */}
            {isAuthenticated ? (
              <button
                type="button"
                onClick={() => navigate('/dashboard')}
                className="inline-flex items-center justify-center gap-2 px-4 h-10 rounded-lg text-xs font-medium bg-primary text-primary-foreground hover:bg-primary/90 border border-transparent transition-colors cursor-pointer select-none focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <span>SOC Console</span>
                <ArrowRight className="h-4 w-4 shrink-0" strokeWidth={1.75} />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => navigate('/login')}
                className="inline-flex items-center justify-center gap-2 px-4 h-10 rounded-lg text-xs font-medium bg-primary text-primary-foreground hover:bg-primary/90 border border-transparent transition-colors cursor-pointer select-none focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <Terminal className="h-4 w-4 shrink-0" strokeWidth={1.75} />
                <span>Analyst Sign In</span>
              </button>
            )}
          </div>

          {/* Mobile Actions & Hamburger */}
          <div className="flex md:hidden items-center gap-2">
            <button
              onClick={toggleTheme}
              className="flex h-11 w-11 min-h-[44px] min-w-[44px] items-center justify-center rounded-lg border border-[var(--line)] bg-[var(--card-elevated)] text-foreground hover:bg-[var(--card-subtle)] cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-ring active:scale-95 transition-colors"
              aria-label="Toggle theme"
            >
              {theme === 'dark' ? <Sun className="h-[18px] w-[18px] shrink-0" strokeWidth={1.75} /> : <Moon className="h-[18px] w-[18px] shrink-0" strokeWidth={1.75} />}
            </button>
            <button
              onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
              className="flex h-11 w-11 min-h-[44px] min-w-[44px] items-center justify-center rounded-lg border border-[var(--line)] bg-[var(--card-elevated)] text-foreground hover:bg-[var(--card-subtle)] cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-ring active:scale-95 transition-colors"
              aria-label="Toggle navigation menu"
              aria-expanded={isMobileMenuOpen}
            >
              {isMobileMenuOpen ? <X className="h-5 w-5 shrink-0" strokeWidth={1.75} /> : <Menu className="h-5 w-5 shrink-0" strokeWidth={1.75} />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Drawer Navigation */}
      <AnimatePresence>
        {isMobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            className="md:hidden border-t border-[var(--line)] bg-[var(--card)] px-4 py-4 space-y-3 rounded-b-2xl"
          >
            <nav className="flex flex-col space-y-1">
              {navLinks.map((link) => {
                const isActive = activeSection === link.href.replace('#', '');
                return (
                  <a
                    key={link.label}
                    href={link.href}
                    onClick={(e) => handleLinkClick(e, link.href)}
                    className={`flex items-center px-3.5 h-11 min-h-[44px] text-xs font-medium rounded-lg transition-colors cursor-pointer ${isActive
                      ? 'text-foreground font-semibold bg-black/10 dark:bg-white/[0.08]'
                      : 'text-muted-foreground hover:text-foreground hover:bg-black/5 dark:hover:bg-white/[0.06]'
                      }`}
                  >
                    {link.label}
                  </a>
                );
              })}
            </nav>

            <div className="pt-2 border-t border-border/80 dark:border-white/10 flex flex-col gap-2.5">
              <a
                href="https://github.com/priyam11073/SentinelX"
                target="_blank"
                rel="noreferrer noopener"
                className="flex items-center justify-center gap-2 h-11 min-h-[44px] rounded-lg border border-border/80 dark:border-white/10 bg-surface/80 dark:bg-white/[0.04] text-xs font-medium text-foreground cursor-pointer"
              >
                <span>View GitHub Repository</span>
                <ExternalLink className="h-3.5 w-3.5 text-muted-foreground" />
              </a>

              {isAuthenticated ? (
                <button
                  onClick={() => {
                    setIsMobileMenuOpen(false);
                    navigate('/dashboard');
                  }}
                  className="flex items-center justify-center gap-1.5 h-11 min-h-[44px] rounded-lg bg-primary text-primary-foreground text-[13px] font-semibold cursor-pointer active:scale-[0.98] transition-transform focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--fg)] leading-none select-none"
                >
                  <span>Launch SOC Console</span>
                  <ArrowRight className="h-3.5 w-3.5 shrink-0" />
                </button>
              ) : (
                <button
                  onClick={() => {
                    setIsMobileMenuOpen(false);
                    navigate('/login');
                  }}
                  className="flex items-center justify-center gap-1.5 h-11 min-h-[44px] rounded-lg border border-[var(--line)] bg-[var(--card)] hover:bg-[var(--card-subtle)] text-[var(--fg)] text-[13px] font-semibold cursor-pointer active:scale-[0.98] transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--fg)] leading-none select-none"
                >
                  <Terminal className="h-4 w-4 shrink-0 text-[var(--red)]" />
                  <span>Analyst Sign In</span>
                </button>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
};

export default LandingNavbar;
