import React, { useState, useEffect, useRef, useMemo } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Search,
  LayoutDashboard,
  Activity,
  Server,
  Database,
  Cpu,
  AlertTriangle,
  ShieldAlert,
  Globe,
  Layers,
  Workflow,
  FileText,
  Users,
  ShieldCheck,
  Settings,
  ArrowRight,
  Sun,
  Moon,
  RefreshCw,
  HelpCircle,
  X,
} from '../icons';
import { cn } from '../../lib/utils';
import { useLiquidGlassRef } from './LiquidGlassProvider';
import { useAuth } from '../../context/AuthContext';

export interface CommandItem {
  id: string;
  title: string;
  category: 'Navigation' | 'Actions' | 'Tools' | 'Search';
  icon: React.ComponentType<{ className?: string; strokeWidth?: number | string }>;
  shortcut?: string;
  onSelect: () => void;
}

interface CommandPaletteProps {
  isOpen: boolean;
  onClose: () => void;
  onNavigate: (moduleId: string) => void;
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
  onOpenHelp?: () => void;
}

export const CommandPalette: React.FC<CommandPaletteProps> = ({
  isOpen,
  onClose,
  onNavigate,
  theme,
  onToggleTheme,
  onOpenHelp,
}) => {
  const { role } = useAuth();
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const optionRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const dialogRef = useLiquidGlassRef<HTMLDivElement>('menu', isOpen);

  const commands = useMemo<CommandItem[]>(() => {
    const items: CommandItem[] = [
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
        id: 'nav-log-sources',
        title: 'Go to Log Sources',
        category: 'Navigation',
        icon: Database,
        onSelect: () => {
          onNavigate('log-sources');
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
        id: 'nav-playbooks',
        title: 'Go to Playbooks',
        category: 'Navigation',
        icon: Workflow,
        onSelect: () => {
          onNavigate('playbooks');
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
    ];

    if (role === 'ADMIN') {
      items.push({
        id: 'nav-admin',
        title: 'Go to Administration',
        category: 'Navigation',
        icon: Users,
        onSelect: () => {
          onNavigate('admin');
          onClose();
        },
      });
    }

    if (role === 'ADMIN' || role === 'SOC_MANAGER') {
      items.push({
        id: 'nav-ui-audit',
        title: 'Go to UI Audit & Repair',
        category: 'Navigation',
        icon: ShieldCheck,
        onSelect: () => {
          onNavigate('ui-audit');
          onClose();
        },
      });
    }

    items.push(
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
      }
    );

    if (onOpenHelp) {
      items.push({
        id: 'tools-help',
        title: 'Keyboard Shortcuts & SOC Glossary',
        category: 'Tools',
        icon: HelpCircle,
        shortcut: '?',
        onSelect: () => {
          onClose();
          onOpenHelp();
        },
      });
    }

    return items;
  }, [role, theme, onNavigate, onClose, onToggleTheme, onOpenHelp]);

  const filtered = useMemo(() => {
    const q = query.trim();
    const base = commands.filter(
      (c) =>
        c.title.toLowerCase().includes(q.toLowerCase()) ||
        c.category.toLowerCase().includes(q.toLowerCase())
    );

    if (q.length >= 2) {
      const encoded = encodeURIComponent(q);
      base.push(
        {
          id: 'search-alerts',
          title: `Search alerts for "${q}"`,
          category: 'Search',
          icon: AlertTriangle,
          onSelect: () => {
            onNavigate(`alerts?search=${encoded}`);
            onClose();
          },
        },
        {
          id: 'search-endpoints',
          title: `Search endpoints for "${q}"`,
          category: 'Search',
          icon: Server,
          onSelect: () => {
            onNavigate(`endpoints?search=${encoded}`);
            onClose();
          },
        }
      );
    }

    return base;
  }, [commands, query, onNavigate, onClose]);

  useEffect(() => {
    if (!isOpen) return;
    const prevFocus = document.activeElement as HTMLElement | null;
    setQuery('');
    setSelectedIndex(0);
    requestAnimationFrame(() => {
      inputRef.current?.focus({ preventScroll: true });
    });
    return () => {
      if (prevFocus && typeof prevFocus.focus === 'function' && document.contains(prevFocus)) {
        prevFocus.focus({ preventScroll: true });
      }
    };
  }, [isOpen]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!isOpen) return;

      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSelectedIndex((prev) => {
          const next = (prev + 1) % (filtered.length || 1);
          optionRefs.current[next]?.scrollIntoView({ block: 'nearest' });
          return next;
        });
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSelectedIndex((prev) => {
          const next = (prev - 1 + filtered.length) % (filtered.length || 1);
          optionRefs.current[next]?.scrollIntoView({ block: 'nearest' });
          return next;
        });
      } else if (e.key === 'Enter') {
        e.preventDefault();
        if (filtered[selectedIndex]) {
          filtered[selectedIndex].onSelect();
        }
      } else if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [isOpen, filtered, selectedIndex, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-[76px] px-4 bg-[#0B090A]/55 dark:bg-[#0B090A]/75 select-none"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div
          ref={dialogRef}
          role="dialog"
          aria-modal="true"
          aria-label="Command palette"
          className="w-full overflow-hidden rounded-2xl border border-[#4A111A]/18 dark:border-[#FFF0DC]/14 bg-[#FFF0DC] dark:bg-[#171416] shadow-[0_24px_60px_-12px_rgba(11,9,10,0.32)] dark:shadow-[0_28px_68px_-12px_rgba(11,9,10,0.78)]"
        >
          {/* Search Input Bar */}
          <div className="relative flex items-center border-b border-[#4A111A]/10 dark:border-[#FFF0DC]/[0.08] px-4 py-3">
            <Search className="h-4 w-4 text-[#4A111A]/65 dark:text-[#FFF0DC]/50 mr-3 shrink-0" strokeWidth={1.75} />
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setSelectedIndex(0);
              }}
              placeholder="Search commands, alerts, hosts, or pages..."
              aria-label="Search commands, alerts, hosts, or pages"
              className="w-full bg-transparent text-[13.5px] text-foreground font-normal placeholder:text-[#4A111A]/50 dark:placeholder:text-[#FFF0DC]/40 focus:outline-none"
            />
            <AnimatePresence initial={false}>
              {query && (
                <motion.button
                  key="cmd-clear"
                  type="button"
                  initial={{ opacity: 0, scale: 0.88 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.88 }}
                  transition={{ duration: 0.1, ease: [0.23, 1, 0.32, 1] }}
                  onClick={() => {
                    setQuery('');
                    inputRef.current?.focus();
                  }}
                  className="p-1 text-[#4A111A]/65 dark:text-[#FFF0DC]/55 hover:text-foreground rounded-[6px] cursor-pointer"
                  aria-label="Clear search"
                >
                  <X className="h-4 w-4" strokeWidth={1.75} />
                </motion.button>
              )}
            </AnimatePresence>
            <kbd className="hidden sm:inline-flex items-center h-5 px-1.5 ml-2 rounded-[5px] border border-[#4A111A]/18 dark:border-[#FFF0DC]/14 bg-[#FFF0DC]/70 dark:bg-[#171416] text-[10px] font-mono font-semibold text-[#4A111A]/80 dark:text-[#FFF0DC]/75 shadow-[0_1px_0_rgba(74,17,26,0.12)] dark:shadow-[0_1px_0_rgba(11,9,10,0.65)]">
              ESC
            </kbd>
          </div>

          {/* Results List */}
          <div className="max-h-80 overflow-y-auto p-2 space-y-0.5" role="listbox" aria-label="Command results">
            {filtered.length === 0 ? (
              <div className="py-8 text-center text-xs text-[#4A111A]/65 dark:text-[#FFF0DC]/50 font-normal">
                No matching commands or pages found.
              </div>
            ) : (
              filtered.map((item, idx) => {
                const Icon = item.icon;
                const isSelected = idx === selectedIndex;

                return (
                  <button
                    type="button"
                    key={item.id}
                    ref={(el) => {
                      optionRefs.current[idx] = el;
                    }}
                    role="option"
                    aria-selected={isSelected}
                    onClick={item.onSelect}
                    onMouseEnter={() => setSelectedIndex(idx)}
                    className={cn(
                      'w-full flex items-center justify-between px-3 py-2 rounded-[10px] text-[12.5px] cursor-pointer select-none transition-colors duration-100 text-left',
                      isSelected
                        ? 'bg-[#790B13] text-[#FFF0DC] dark:bg-[#FFF0DC] dark:text-[#0B090A] font-medium'
                        : 'text-[#4A111A]/85 dark:text-[#FFF0DC]/75 hover:bg-[#4A111A]/[0.05] dark:hover:bg-[#FFF0DC]/[0.05]'
                    )}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Icon
                        className={cn(
                          'h-4 w-4 shrink-0',
                          isSelected
                            ? 'text-[#FFF0DC] dark:text-[#0B090A]'
                            : 'text-[#4A111A]/60 dark:text-[#FFF0DC]/50'
                        )}
                        strokeWidth={1.75}
                      />
                      <span className="truncate">{item.title}</span>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <span
                        className={cn(
                          'text-[11px]',
                          isSelected
                            ? 'text-[#FFF0DC]/75 dark:text-[#0B090A]/65'
                            : 'text-[#4A111A]/55 dark:text-[#FFF0DC]/45'
                        )}
                      >
                        {item.category}
                      </span>
                      {item.shortcut && (
                        <kbd
                          className={cn(
                            'inline-flex items-center h-5 px-1.5 rounded-[5px] border font-mono text-[10px] font-semibold',
                            isSelected
                              ? 'border-[#FFF0DC]/25 bg-[#FFF0DC]/15 text-[#FFF0DC] dark:border-[#0B090A]/20 dark:bg-[#0B090A]/10 dark:text-[#0B090A]'
                              : 'border-[#4A111A]/15 dark:border-[#FFF0DC]/12 bg-[#FFF0DC]/60 dark:bg-[#0B090A] text-[#4A111A]/75 dark:text-[#FFF0DC]/70'
                          )}
                        >
                          {item.shortcut}
                        </kbd>
                      )}
                      <ArrowRight
                        className={cn(
                          'h-3.5 w-3.5 transition-[opacity,transform] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)]',
                          isSelected
                            ? 'opacity-100 translate-x-0 text-[#FFF0DC] dark:text-[#0B090A]'
                            : 'opacity-0 -translate-x-1'
                        )}
                        strokeWidth={1.75}
                      />
                    </div>
                  </button>
                );
              })
            )}
          </div>

          {/* Footer Hint Bar */}
          <div className="flex items-center justify-between border-t border-[#4A111A]/10 dark:border-[#FFF0DC]/[0.08] bg-[#FFF0DC]/45 dark:bg-[#0B090A]/80 px-4 py-2 text-[11px] text-[#4A111A]/65 dark:text-[#FFF0DC]/50">
            <div className="flex items-center gap-3">
              <span className="inline-flex items-center gap-1">
                <kbd className="inline-flex items-center justify-center h-4 min-w-[16px] px-1 rounded-[4px] border border-[#4A111A]/18 dark:border-[#FFF0DC]/14 bg-[#FFF0DC] dark:bg-[#171416] font-mono text-[10px]">↑</kbd>
                <kbd className="inline-flex items-center justify-center h-4 min-w-[16px] px-1 rounded-[4px] border border-[#4A111A]/18 dark:border-[#FFF0DC]/14 bg-[#FFF0DC] dark:bg-[#171416] font-mono text-[10px]">↓</kbd>
                <span className="ml-0.5">navigate</span>
              </span>
              <span className="inline-flex items-center gap-1">
                <kbd className="inline-flex items-center justify-center h-4 min-w-[16px] px-1 rounded-[4px] border border-[#4A111A]/18 dark:border-[#FFF0DC]/14 bg-[#FFF0DC] dark:bg-[#171416] font-mono text-[10px]">↵</kbd>
                <span className="ml-0.5">select</span>
              </span>
            </div>
            <span className="font-mono text-[10px] uppercase tracking-[0.08em]">SentinelX Quick Launch</span>
          </div>
        </div>
      </div>
    </div>
  );
};
