import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Sun, Moon, ArrowRight, Menu, X, Terminal, ExternalLink } from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';
import { useAuth } from '../../context/AuthContext';
import { useRouter } from '../../context/RouterContext';
import { BrandLogo } from '../common/BrandLogo';

export const LandingNavbar: React.FC = () => {
  const { theme, toggleTheme } = useTheme();
  const { isAuthenticated } = useAuth();
  const { navigate } = useRouter();
  const [isScrolled, setIsScrolled] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [activeSection, setActiveSection] = useState('overview');
  const isProgrammaticScrollRef = useRef<number>(0);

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
      className={`fixed top-0 left-0 right-0 z-50 transition-[background-color,border-color,padding] duration-200 ease-out ${
        isScrolled
          ? 'bg-background/90 dark:bg-[#070709]/85 backdrop-blur-xl border-b border-border/80 dark:border-white/[0.08] shadow-xs py-3'
          : 'bg-background/60 dark:bg-[#070709]/50 backdrop-blur-md border-b border-border/50 dark:border-white/[0.05] py-3.5'
      }`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between">
          {/* Brand Logo & Wordmark */}
          <a
            href="#overview"
            onClick={(e) => handleLinkClick(e, '#overview')}
            className="flex items-center gap-2.5 group focus:outline-none"
          >
            <div className="relative flex h-8 w-8 items-center justify-center rounded-lg border border-border/80 dark:border-white/10 bg-surface/80 dark:bg-white/[0.04] backdrop-blur-sm text-primary transition-colors group-hover:border-primary/40">
              <BrandLogo variant="icon" size={18} priority className="shrink-0" />
              <span className="absolute top-1 right-1 h-1.5 w-1.5 rounded-full bg-primary animate-pulse" />
            </div>
            <div className="flex items-center gap-2">
              <span className="text-sm font-bold tracking-tight text-foreground">
                Sentinel<span className="text-primary">X</span>
              </span>
              <span className="text-[10px] font-mono text-muted-foreground border-l border-border/80 dark:border-white/10 pl-2">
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
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors select-none cursor-pointer ${
                    isActive
                      ? 'text-foreground font-semibold bg-black/10 dark:bg-white/[0.08] shadow-xs'
                      : 'text-muted-foreground hover:text-foreground hover:bg-black/5 dark:hover:bg-white/[0.04]'
                  }`}
                >
                  {link.label}
                </a>
              );
            })}
          </nav>

          {/* Right Action Bar */}
          <div className="hidden sm:flex items-center gap-3">
            {/* Operational Status Pill */}
            <div className="hidden lg:flex items-center gap-2 px-2.5 py-1 rounded-md border border-border/80 dark:border-white/10 bg-surface/80 dark:bg-white/[0.03] backdrop-blur-md text-[11px] font-mono text-muted-foreground">
              <span className="h-1.5 w-1.5 rounded-full bg-primary shrink-0 animate-pulse shadow-[0_0_8px_#ff3322]" />
              <span>DEFENCE CORE • ONLINE</span>
            </div>

            {/* GitHub Repository Link */}
            <a
              href="https://github.com/priyam11073/SentinelX"
              target="_blank"
              rel="noreferrer noopener"
              className="flex h-9 w-9 min-h-[44px] min-w-[44px] items-center justify-center rounded-lg border border-border/80 dark:border-white/10 bg-surface/80 dark:bg-white/[0.03] backdrop-blur-md text-muted-foreground hover:text-foreground hover:bg-black/5 dark:hover:bg-white/[0.08] transition-colors focus:outline-none"
              title="View on GitHub"
              aria-label="View on GitHub"
            >
              <svg className="h-4 w-4 fill-current" viewBox="0 0 24 24">
                <path fillRule="evenodd" clipRule="evenodd" d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z" />
              </svg>
            </a>

            {/* Theme Toggle Button */}
            <motion.button
              whileTap={{ scale: 0.96 }}
              transition={{ duration: 0.12, ease: [0.23, 1, 0.32, 1] }}
              onClick={toggleTheme}
              className="flex h-9 w-9 min-h-[44px] min-w-[44px] items-center justify-center rounded-lg border border-border/80 dark:border-white/10 bg-surface/80 dark:bg-white/[0.03] backdrop-blur-md text-muted-foreground hover:text-foreground hover:bg-black/5 dark:hover:bg-white/[0.08] transition-colors focus:outline-none cursor-pointer"
              title={`Switch to ${theme === 'dark' ? 'Light' : 'Dark'} mode`}
              aria-label="Toggle theme"
            >
              <AnimatePresence mode="wait" initial={false}>
                {theme === 'dark' ? (
                  <motion.div
                    key="dark-sun"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.12 }}
                  >
                    <Sun className="h-3.5 w-3.5 text-muted-foreground hover:text-foreground" />
                  </motion.div>
                ) : (
                  <motion.div
                    key="light-moon"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.12 }}
                  >
                    <Moon className="h-3.5 w-3.5 text-foreground" />
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.button>

            {/* Primary Action Button */}
            {isAuthenticated ? (
              <motion.button
                whileTap={{ scale: 0.97 }}
                transition={{ duration: 0.12, ease: [0.23, 1, 0.32, 1] }}
                onClick={() => navigate('/dashboard')}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-primary text-primary-foreground hover:bg-primary/90 transition-colors shadow-sm"
              >
                <span>SOC Console</span>
                <ArrowRight className="h-3 w-3" />
              </motion.button>
            ) : (
              <motion.button
                whileTap={{ scale: 0.97 }}
                transition={{ duration: 0.12, ease: [0.23, 1, 0.32, 1] }}
                onClick={() => navigate('/login')}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-medium border border-border/80 dark:border-white/10 bg-surface/80 dark:bg-white/[0.04] backdrop-blur-md hover:bg-surface dark:hover:bg-white/[0.08] text-foreground transition-colors"
              >
                <Terminal className="h-3.5 w-3.5 text-primary" />
                <span>Analyst Sign In</span>
              </motion.button>
            )}
          </div>

          {/* Mobile Actions & Hamburger */}
          <div className="flex md:hidden items-center gap-2">
            <button
              onClick={toggleTheme}
              className="flex h-11 w-11 min-h-[44px] min-w-[44px] items-center justify-center rounded-lg border border-border/80 dark:border-white/10 bg-surface/80 dark:bg-white/[0.04] text-muted-foreground cursor-pointer focus:outline-none"
              aria-label="Toggle theme"
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
            <button
              onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
              className="flex h-11 w-11 min-h-[44px] min-w-[44px] items-center justify-center rounded-lg border border-border/80 dark:border-white/10 bg-surface/80 dark:bg-white/[0.04] text-foreground cursor-pointer focus:outline-none"
              aria-label="Toggle navigation menu"
              aria-expanded={isMobileMenuOpen}
            >
              {isMobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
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
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            className="md:hidden border-t border-border/80 dark:border-white/10 bg-background/95 dark:bg-[#08080a]/95 backdrop-blur-xl px-4 py-4 space-y-3"
          >
            <nav className="flex flex-col space-y-1">
              {navLinks.map((link) => {
                const isActive = activeSection === link.href.replace('#', '');
                return (
                  <a
                    key={link.label}
                    href={link.href}
                    onClick={(e) => handleLinkClick(e, link.href)}
                    className={`flex items-center px-3.5 h-11 min-h-[44px] text-xs font-medium rounded-lg transition-colors cursor-pointer ${
                      isActive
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
                  className="flex items-center justify-center gap-1.5 h-11 min-h-[44px] rounded-lg bg-primary text-primary-foreground text-xs font-semibold cursor-pointer"
                >
                  <span>Launch SOC Console</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              ) : (
                <button
                  onClick={() => {
                    setIsMobileMenuOpen(false);
                    navigate('/login');
                  }}
                  className="flex items-center justify-center gap-1.5 h-11 min-h-[44px] rounded-lg border border-primary/40 bg-primary/10 text-primary text-xs font-semibold cursor-pointer"
                >
                  <Terminal className="h-4 w-4" />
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
