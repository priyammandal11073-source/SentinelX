import React, { useState, useEffect, useRef } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Search,
  LayoutDashboard,
  Activity,
  Server,
  Cpu,
  AlertTriangle,
  ShieldAlert,
  Globe,
  Layers,
  FileText,
  Users,
  Settings,
  ArrowRight,
  Sun,
  Moon,
  RefreshCw,
  X,
} from 'lucide-react';
import {
  modalBackdropVariants,
  commandPaletteVariants,
  useReducedMotionPreference,
  getAccessibleVariants,
} from '../../lib/motion';
import { cn } from '../../lib/utils';

export interface CommandItem {
  id: string;
  title: string;
  category: 'Navigation' | 'Actions' | 'Tools';
  icon: React.ComponentType<{ className?: string }>;
  shortcut?: string;
  onSelect: () => void;
}

interface CommandPaletteProps {
  isOpen: boolean;
  onClose: () => void;
  onNavigate: (moduleId: string) => void;
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
}

export const CommandPalette: React.FC<CommandPaletteProps> = ({
  isOpen,
  onClose,
  onNavigate,
  theme,
  onToggleTheme,
}) => {
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const commands: CommandItem[] = [
    {
      id: 'nav-dashboard',
      title: 'Go to Dashboard',
      category: 'Navigation',
      icon: LayoutDashboard,
      shortcut: 'G D',
      onSelect: () => {
        onNavigate('dashboard');
        onClose();
      },
    },
    {
      id: 'nav-alerts',
      title: 'Go to Alerts',
      category: 'Navigation',
      icon: AlertTriangle,
      shortcut: 'G A',
      onSelect: () => {
        onNavigate('alerts');
        onClose();
      },
    },
    {
      id: 'nav-incidents',
      title: 'Go to Incidents',
      category: 'Navigation',
      icon: ShieldAlert,
      shortcut: 'G I',
      onSelect: () => {
        onNavigate('incidents');
        onClose();
      },
    },
    {
      id: 'nav-endpoints',
      title: 'Go to Endpoints',
      category: 'Navigation',
      icon: Server,
      shortcut: 'G E',
      onSelect: () => {
        onNavigate('endpoints');
        onClose();
      },
    },
    {
      id: 'nav-events',
      title: 'Go to Security Events',
      category: 'Navigation',
      icon: Activity,
      onSelect: () => {
        onNavigate('events');
        onClose();
      },
    },
    {
      id: 'nav-rules',
      title: 'Go to Detection Rules',
      category: 'Navigation',
      icon: Cpu,
      onSelect: () => {
        onNavigate('detection-rules');
        onClose();
      },
    },
    {
      id: 'nav-threat-intel',
      title: 'Go to Threat Intelligence',
      category: 'Navigation',
      icon: Globe,
      onSelect: () => {
        onNavigate('threat-intel');
        onClose();
      },
    },
    {
      id: 'nav-mitre',
      title: 'Go to MITRE ATT&CK Matrix',
      category: 'Navigation',
      icon: Layers,
      onSelect: () => {
        onNavigate('mitre-attack');
        onClose();
      },
    },
    {
      id: 'nav-reports',
      title: 'Go to Reports',
      category: 'Navigation',
      icon: FileText,
      onSelect: () => {
        onNavigate('reports');
        onClose();
      },
    },
    {
      id: 'nav-admin',
      title: 'Go to Administration',
      category: 'Navigation',
      icon: Users,
      onSelect: () => {
        onNavigate('admin');
        onClose();
      },
    },
    {
      id: 'nav-settings',
      title: 'Go to Platform Settings',
      category: 'Navigation',
      icon: Settings,
      onSelect: () => {
        onNavigate('settings');
        onClose();
      },
    },
    {
      id: 'action-theme',
      title: `Toggle Theme (Current: ${theme})`,
      category: 'Actions',
      icon: theme === 'dark' ? Sun : Moon,
      shortcut: 'Ctrl+T',
      onSelect: () => {
        onToggleTheme();
        onClose();
      },
    },
    {
      id: 'action-refresh',
      title: 'Reload Telemetry & Active Pipeline',
      category: 'Actions',
      icon: RefreshCw,
      onSelect: () => {
        window.location.reload();
      },
    },
  ];

  const filtered = commands.filter((c) =>
    c.title.toLowerCase().includes(query.toLowerCase()) ||
    c.category.toLowerCase().includes(query.toLowerCase())
  );

  useEffect(() => {
    if (isOpen) {
      setQuery('');
      setSelectedIndex(0);
      // Emil Kowalski Raycast rule: immediate focus with preventScroll, zero latency for typists
      requestAnimationFrame(() => {
        inputRef.current?.focus({ preventScroll: true });
      });
    }
  }, [isOpen]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!isOpen) return;

      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSelectedIndex((prev) => (prev + 1) % (filtered.length || 1));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSelectedIndex((prev) => (prev - 1 + filtered.length) % (filtered.length || 1));
      } else if (e.key === 'Enter') {
        e.preventDefault();
        if (filtered[selectedIndex]) {
          filtered[selectedIndex].onSelect();
        }
      } else if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, filtered, selectedIndex, onClose]);

  const isReduced = useReducedMotionPreference();
  const accessibleBackdrop = getAccessibleVariants(modalBackdropVariants, isReduced);
  const accessibleDialog = getAccessibleVariants(commandPaletteVariants, isReduced);

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="command-palette-backdrop"
          variants={accessibleBackdrop}
          initial="initial"
          animate="animate"
          exit="exit"
          className="fixed inset-0 z-50 flex items-start justify-center pt-20 px-4 backdrop-blur-md bg-slate-900/40 dark:bg-black/75 select-none"
          onClick={onClose}
        >
          <motion.div
            key="command-palette-dialog"
            variants={accessibleDialog}
            initial="initial"
            animate="animate"
            exit="exit"
            className="w-full max-w-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-full overflow-hidden rounded-xl border border-glass-border-highlight glass-prominent shadow-2xl glass-specular">
              {/* Search Input Bar */}
              <div className="relative flex items-center border-b border-border px-4 py-3 bg-transparent">
                <Search className="h-4 w-4 text-muted-foreground mr-3 shrink-0" />
                <input
                  ref={inputRef}
                  type="text"
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    setSelectedIndex(0);
                  }}
                  placeholder="Search commands, alerts, or jump to page..."
                  className="w-full bg-transparent text-sm text-foreground font-normal placeholder:text-muted-foreground focus:outline-none"
                />
                {query && (
                  <button
                    onClick={() => setQuery('')}
                    className="p-1 text-muted-foreground hover:text-foreground rounded"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
                <kbd className="hidden sm:inline-flex ml-2">
                  ESC
                </kbd>
              </div>

              {/* Results List */}
              <div className="max-h-80 overflow-y-auto p-1.5 space-y-0.5">
                {filtered.length === 0 ? (
                  <div className="py-8 text-center text-xs text-muted-foreground font-normal">
                    No matching commands or pages found.
                  </div>
                ) : (
                  filtered.map((item, idx) => {
                    const Icon = item.icon;
                    const isSelected = idx === selectedIndex;

                    return (
                      <div
                        key={item.id}
                        onClick={item.onSelect}
                        onMouseEnter={() => setSelectedIndex(idx)}
                        className={cn(
                          'flex items-center justify-between px-3 py-2 rounded-lg text-xs cursor-pointer select-none transition-colors active:scale-[0.99]',
                          isSelected
                            ? 'bg-surface-elevated text-foreground font-medium border border-border'
                            : 'text-muted-foreground hover:bg-surface-elevated hover:text-foreground border border-transparent'
                        )}
                      >
                        <div className="flex items-center gap-2.5">
                          <div
                            className={cn(
                              'flex h-6 w-6 items-center justify-center rounded-md border transition-colors',
                              isSelected ? 'bg-surface border-border text-foreground' : 'bg-surface-elevated border-border text-muted-foreground'
                            )}
                          >
                            <Icon className="h-3.5 w-3.5" />
                          </div>
                          <span>{item.title}</span>
                        </div>

                        <div className="flex items-center gap-2">
                          <span className="text-[10px] text-muted-foreground">
                            {item.category}
                          </span>
                          {item.shortcut && (
                            <kbd>
                              {item.shortcut}
                            </kbd>
                          )}
                          <ArrowRight
                            className={cn(
                              'h-3.5 w-3.5 transition-opacity',
                              isSelected ? 'opacity-100 text-primary' : 'opacity-0'
                            )}
                          />
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              {/* Footer Hint Bar */}
              <div className="flex items-center justify-between border-t border-border bg-surface px-4 py-2 text-[11px] text-muted-foreground">
                <div className="flex items-center gap-3">
                  <span>
                    <kbd>↑</kbd>{' '}
                    <kbd>↓</kbd>{' '}
                    to navigate
                  </span>
                  <span>
                    <kbd>↵</kbd>{' '}
                    to select
                  </span>
                </div>
                <span>SentinelX Quick Launch</span>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
