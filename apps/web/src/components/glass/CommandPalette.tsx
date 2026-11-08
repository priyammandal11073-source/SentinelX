import React, { useState, useEffect, useRef } from 'react';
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
import { GlassSurface } from './GlassSurface';
import { GlassBadge } from './GlassBadge';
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
      setTimeout(() => inputRef.current?.focus(), 50);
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

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-20 px-4 bg-black/60 backdrop-blur-xl animate-in fade-in duration-150"
      onClick={onClose}
    >
      <GlassSurface
        variant="floating"
        className="w-full max-w-xl overflow-hidden rounded-2xl border border-black/[0.1] dark:border-white/[0.15] shadow-glass-floating"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Search Input Bar */}
        <div className="relative flex items-center border-b border-black/[0.08] dark:border-white/[0.08] px-4 py-3.5 bg-black/[0.02] dark:bg-white/[0.02]">
          <Search className="h-4 w-4 text-blue-600 dark:text-blue-400 mr-3 shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setSelectedIndex(0);
            }}
            placeholder="Type a command, page, or search query..."
            className="w-full bg-transparent text-sm text-slate-900 dark:text-white font-semibold placeholder:text-slate-500 dark:placeholder:text-slate-400 focus:outline-none"
          />
          {query && (
            <button
              onClick={() => setQuery('')}
              className="p-1 text-slate-400 hover:text-slate-800 dark:hover:text-white rounded"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
          <kbd className="hidden sm:inline-block ml-2 rounded border border-black/[0.1] dark:border-white/[0.1] bg-black/[0.04] dark:bg-white/[0.06] px-1.5 py-0.5 text-[10px] font-mono font-bold text-slate-600 dark:text-slate-300">
            ESC
          </kbd>
        </div>

        {/* Results List */}
        <div className="max-h-80 overflow-y-auto p-2 space-y-1">
          {filtered.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-500 dark:text-slate-400 font-medium">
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
                    'flex items-center justify-between px-3 py-2.5 rounded-xl text-xs cursor-pointer select-none transition-all duration-100',
                    isSelected
                      ? 'bg-blue-500/15 text-slate-900 dark:text-white font-bold shadow-sm border border-blue-500/30'
                      : 'text-slate-700 dark:text-slate-300 font-semibold hover:bg-black/[0.04] dark:hover:bg-white/[0.06] hover:text-slate-950 dark:hover:text-white'
                  )}
                >
                  <div className="flex items-center gap-2.5">
                    <div
                      className={cn(
                        'flex h-7 w-7 items-center justify-center rounded-lg border transition-colors',
                        isSelected ? 'bg-blue-500/20 text-blue-600 dark:text-blue-400 border-blue-500/40' : 'bg-black/[0.04] dark:bg-white/[0.06] border-black/[0.06] dark:border-white/[0.08] text-slate-500 dark:text-slate-400'
                      )}
                    >
                      <Icon className="h-3.5 w-3.5" />
                    </div>
                    <span>{item.title}</span>
                  </div>

                  <div className="flex items-center gap-2">
                    <GlassBadge variant="default" className="text-[10px] py-0 px-2 font-bold">
                      {item.category}
                    </GlassBadge>
                    {item.shortcut && (
                      <kbd className="font-mono text-[10px] font-bold text-slate-600 dark:text-slate-300 bg-black/[0.04] dark:bg-white/[0.06] border border-black/[0.08] dark:border-white/[0.1] rounded px-1.5 py-0.5">
                        {item.shortcut}
                      </kbd>
                    )}
                    <ArrowRight
                      className={cn(
                        'h-3.5 w-3.5 transition-opacity',
                        isSelected ? 'opacity-100 text-blue-600 dark:text-blue-400' : 'opacity-0'
                      )}
                    />
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Footer Hint Bar */}
        <div className="flex items-center justify-between border-t border-black/[0.08] dark:border-white/[0.08] bg-black/[0.02] dark:bg-white/[0.02] px-4 py-2 text-[11px] text-slate-600 dark:text-slate-400 font-medium">
          <div className="flex items-center gap-3">
            <span>
              <kbd className="font-mono text-[10px] font-bold bg-black/[0.05] dark:bg-white/[0.08] border border-black/[0.1] dark:border-white/[0.1] px-1 py-0.5 rounded">↑</kbd>{' '}
              <kbd className="font-mono text-[10px] font-bold bg-black/[0.05] dark:bg-white/[0.08] border border-black/[0.1] dark:border-white/[0.1] px-1 py-0.5 rounded">↓</kbd>{' '}
              to navigate
            </span>
            <span>
              <kbd className="font-mono text-[10px] font-bold bg-black/[0.05] dark:bg-white/[0.08] border border-black/[0.1] dark:border-white/[0.1] px-1 py-0.5 rounded">↵</kbd>{' '}
              to select
            </span>
          </div>
          <span className="font-bold">SentinelX Quick Launch</span>
        </div>
      </GlassSurface>
    </div>
  );
};
