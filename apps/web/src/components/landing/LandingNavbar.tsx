import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Shield, Sun, Moon, ArrowRight, Menu, X, Terminal } from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';
import { useAuth } from '../../context/AuthContext';
import { useRouter } from '../../context/RouterContext';

export const LandingNavbar: React.FC = () => {
  const { theme, toggleTheme } = useTheme();
  const { isAuthenticated } = useAuth();
  const { navigate } = useRouter();
  const [isScrolled, setIsScrolled] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 20);
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const navLinks = [
    { label: 'Overview', href: '#overview' },
    { label: 'Capabilities', href: '#capabilities' },
    { label: 'Architecture', href: '#architecture' },
    { label: 'Showcase', href: '#showcase' },
    { label: 'Offline-First', href: '#offline-first' },
  ];

  const handleLinkClick = (e: React.MouseEvent<HTMLAnchorElement>, href: string) => {
    e.preventDefault();
    setIsMobileMenuOpen(false);
    navigate(href);
  };

  return (
    <header
      className={`fixed top-0 left-0 right-0 z-50 transition-[background-color,border-color,padding] duration-200 ease-out ${
        isScrolled
          ? 'bg-background/80 dark:bg-black/50 backdrop-blur-xl border-b border-white/10 dark:border-white/10 shadow-xs py-3'
          : 'bg-background/40 dark:bg-black/25 backdrop-blur-md border-b border-white/10 dark:border-white/10 py-3.5'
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
            <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-white/[0.04] dark:bg-white/[0.03] backdrop-blur-sm text-primary">
              <Shield className="h-4 w-4" />
            </div>
            <div className="flex items-center gap-2">
              <span className="text-sm font-semibold tracking-tight text-foreground">
                SentinelX
              </span>
              <span className="text-[10px] font-mono text-muted-foreground border-l border-white/10 pl-2">
                v1.0
              </span>
            </div>
          </a>

          {/* Desktop Navigation Links */}
          <nav className="hidden md:flex items-center gap-1">
            {navLinks.map((link) => (
              <a
                key={link.label}
                href={link.href}
                onClick={(e) => handleLinkClick(e, link.href)}
                className="px-3 py-1.5 text-xs font-medium text-muted-foreground hover:text-foreground rounded-md hover:bg-white/[0.06] transition-colors select-none"
              >
                {link.label}
              </a>
            ))}
          </nav>

          {/* Right Action Bar */}
          <div className="hidden sm:flex items-center gap-3">
            {/* Signature Detail: Calm Operational Perimeter Status */}
            <div className="hidden lg:flex items-center gap-2 px-2.5 py-1 rounded-md border border-white/10 bg-white/[0.04] dark:bg-white/[0.03] backdrop-blur-md text-[11px] font-mono text-muted-foreground">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 shrink-0" />
              <span>Sovereign Perimeter • Air-Gap OK</span>
            </div>

            {/* Theme Toggle Button */}
            <motion.button
              whileTap={{ scale: 0.96 }}
              transition={{ duration: 0.12, ease: [0.23, 1, 0.32, 1] }}
              onClick={toggleTheme}
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-white/[0.04] dark:bg-white/[0.03] backdrop-blur-md text-muted-foreground hover:text-foreground hover:bg-white/[0.08] transition-colors focus:outline-none"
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
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-medium bg-primary text-primary-foreground hover:bg-primary/90 transition-colors"
              >
                <span>SOC Console</span>
                <ArrowRight className="h-3 w-3" />
              </motion.button>
            ) : (
              <motion.button
                whileTap={{ scale: 0.97 }}
                transition={{ duration: 0.12, ease: [0.23, 1, 0.32, 1] }}
                onClick={() => navigate('/login')}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-medium border border-white/10 bg-white/[0.04] dark:bg-white/[0.03] backdrop-blur-md hover:bg-white/[0.08] text-foreground transition-colors"
              >
                <Terminal className="h-3.5 w-3.5 text-primary" />
                <span>Analyst Sign In</span>
              </motion.button>
            )}
          </div>

          {/* Mobile Hamburger Button */}
          <div className="flex sm:hidden items-center gap-2">
            <button
              onClick={toggleTheme}
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-white/[0.04] dark:bg-white/[0.03] text-muted-foreground"
              aria-label="Toggle theme"
            >
              {theme === 'dark' ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
            </button>
            <button
              onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-white/[0.04] dark:bg-white/[0.03] text-foreground"
              aria-label="Toggle navigation menu"
            >
              {isMobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {/* Mobile Dropdown Drawer */}
        <AnimatePresence>
          {isMobileMenuOpen && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.18 }}
              className="md:hidden mt-3 border-t border-white/10 pt-4 pb-2 space-y-2 overflow-hidden"
            >
              <nav className="flex flex-col space-y-1">
                {navLinks.map((link) => (
                  <a
                    key={link.label}
                    href={link.href}
                    onClick={(e) => handleLinkClick(e, link.href)}
                    className="px-3 py-2 text-xs font-medium text-muted-foreground hover:text-foreground hover:bg-white/[0.06] rounded-md transition-colors"
                  >
                    {link.label}
                  </a>
                ))}
              </nav>

              <div className="pt-2 border-t border-white/10 flex flex-col gap-2">
                <div className="flex items-center justify-between px-3 py-1.5 text-[11px] font-mono text-muted-foreground">
                  <span>Engine: 100% Offline</span>
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                </div>
                <button
                  onClick={() => {
                    setIsMobileMenuOpen(false);
                    navigate(isAuthenticated ? '/dashboard' : '/login');
                  }}
                  className="w-full flex items-center justify-center gap-2 px-4 py-2 rounded-lg text-xs font-medium bg-primary text-primary-foreground active:scale-[0.98] transition-all"
                >
                  <span>{isAuthenticated ? 'Open SOC Console' : 'Analyst Sign In'}</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </header>
  );
};
