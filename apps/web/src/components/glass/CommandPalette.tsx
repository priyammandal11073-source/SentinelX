import React, { useState, useEffect, useRef, useMemo } from 'react';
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
} from 'lucide-react';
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
      className="fixed inset-0 z-50 flex items-start justify-center pt-20 px-4 bg-black/45 dark:bg-black/65 select-none"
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
          data-lg-adaptive="true"
          className="lg w-full overflow-hidden rounded-2xl border border-[var(--line-strong)] bg-[var(--card)] shadow-[var(--glass-shadow-prominent)]"
        >
          {/* Search Input Bar */}
          <div className="relative flex items-center border-b border-[var(--line)] px-4 py-3">
            <Search className="h-4 w-4 text-muted-foreground mr-3 shrink-0" strokeWidth={1.75} />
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
              className="w-full bg-transparent text-sm text-foreground font-normal placeholder:text-muted-foreground focus:outline-none"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                className="p-1 text-muted-foreground hover:text-foreground rounded-md cursor-pointer"
                aria-label="Clear search"
              >
                <X className="h-4 w-4" strokeWidth={1.75} />
              </button>
            )}
            <kbd className="hidden sm:inline-flex ml-2">ESC</kbd>
          </div>

          {/* Results List */}
          <div className="max-h-80 overflow-y-auto p-2 space-y-0.5" role="listbox" aria-label="Command results">
            {filtered.length === 0 ? (
              <div className="py-8 text-center text-xs text-muted-foreground font-normal">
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
                    role="option"
                    aria-selected={isSelected}
                    onClick={item.onSelect}
                    onMouseEnter={() => setSelectedIndex(idx)}
                    className={cn(
                      'w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs cursor-pointer select-none transition-colors duration-150 text-left',
                      isSelected
                        ? 'bg-[var(--card-subtle)] text-foreground font-medium'
                        : 'text-muted-foreground hover:bg-[var(--card-elevated)] hover:text-foreground'
                    )}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Icon
                        className={cn(
                          'h-4 w-4 shrink-0',
                          isSelected ? 'text-foreground' : 'text-muted-foreground'
                        )}
                        strokeWidth={1.75}
                      />
                      <span className="truncate">{item.title}</span>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-[11px] text-muted-foreground">
                        {item.category}
                      </span>
                      {item.shortcut && <kbd>{item.shortcut}</kbd>}
                      <ArrowRight
                        className={cn(
                          'h-4 w-4 transition-opacity',
                          isSelected ? 'opacity-100 text-foreground' : 'opacity-0'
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
          <div className="flex items-center justify-between border-t border-[var(--line)] bg-[var(--card-elevated)] px-4 py-2 text-[11px] text-muted-foreground">
            <div className="flex items-center gap-3">
              <span>
                <kbd>↑</kbd> <kbd>↓</kbd> navigate
              </span>
              <span>
                <kbd>↵</kbd> select
              </span>
            </div>
            <span>Quick Launch</span>
          </div>
        </div>
      </div>
    </div>
  );
};
