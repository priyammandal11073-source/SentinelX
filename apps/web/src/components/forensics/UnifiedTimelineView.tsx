import React, { useState, useEffect, useCallback } from 'react';
import { motion } from 'motion/react';
import {
  Clock,
  Search,
  ShieldAlert,
  AlertTriangle,
  User,
  Server,
  FileCheck2,
  FileText,
  ChevronLeft,
  ChevronRight,
  ArrowUpDown,
  RefreshCw,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { getUnifiedTimeline } from '../../services/api';
import { IForensicTimelineEntry, ForensicEntryType } from '../../types/forensics';
import { cn } from '../../lib/utils';

interface UnifiedTimelineViewProps {
  incidentId: string;
}

export const UnifiedTimelineView: React.FC<UnifiedTimelineViewProps> = ({ incidentId }) => {
  const { authFetch } = useAuth();
  const [entries, setEntries] = useState<IForensicTimelineEntry[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filters
  const [selectedType, setSelectedType] = useState<string>('all');
  const [selectedSeverity, setSelectedSeverity] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalEntries, setTotalEntries] = useState(0);

  const fetchTimeline = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const res = await getUnifiedTimeline(authFetch, incidentId, {
        page,
        limit: 25,
        sort: sortOrder,
        entry_type: selectedType === 'all' ? undefined : selectedType,
        severity: selectedSeverity === 'all' ? undefined : selectedSeverity,
        search: searchQuery.trim() || undefined,
      });
      setEntries(res.entries);
      setTotalPages(res.pagination.total_pages);
      setTotalEntries(res.pagination.total);
    } catch (err: any) {
      setError(err.message || 'Failed to load unified timeline');
    } finally {
      setIsLoading(false);
    }
  }, [authFetch, incidentId, page, sortOrder, selectedType, selectedSeverity, searchQuery]);

  useEffect(() => {
    fetchTimeline();
  }, [fetchTimeline]);

  const getEntryBadge = (type: ForensicEntryType) => {
    switch (type) {
      case 'alert':
        return {
          icon: ShieldAlert,
          label: 'Alert',
          className: 'bg-rose-500/15 text-rose-600 dark:text-rose-400 border-rose-500/30',
        };
      case 'security_event':
        return {
          icon: Server,
          label: 'Security Event',
          className: 'bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30',
        };
      case 'analyst_action':
        return {
          icon: User,
          label: 'Analyst Action',
          className: 'bg-sky-500/15 text-sky-600 dark:text-sky-400 border-sky-500/30',
        };
      case 'evidence_action':
        return {
          icon: FileCheck2,
          label: 'Evidence',
          className: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30',
        };
      case 'finding':
        return {
          icon: FileText,
          label: 'Finding',
          className: 'bg-purple-500/15 text-purple-600 dark:text-purple-400 border-purple-500/30',
        };
      default:
        return {
          icon: Clock,
          label: 'Event',
          className: 'bg-zinc-500/15 text-zinc-600 dark:text-zinc-400 border-zinc-500/30',
        };
    }
  };

  const getSeverityBadgeClass = (severity?: string) => {
    switch (severity?.toUpperCase()) {
      case 'CRITICAL':
        return 'bg-red-500/20 text-red-600 dark:text-red-400 border-red-500/30';
      case 'HIGH':
        return 'bg-orange-500/20 text-orange-600 dark:text-orange-400 border-orange-500/30';
      case 'MEDIUM':
        return 'bg-amber-500/20 text-amber-600 dark:text-amber-400 border-amber-500/30';
      case 'LOW':
        return 'bg-blue-500/20 text-blue-600 dark:text-blue-400 border-blue-500/30';
      default:
        return 'bg-zinc-500/20 text-zinc-600 dark:text-zinc-400 border-zinc-500/30';
    }
  };

  return (
    <div className="space-y-4">
      {/* Controls Bar */}
      <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 bg-surface-elevated/40 backdrop-blur-md p-3.5 rounded-xl border border-glass-border">
        {/* Search */}
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <input
            type="text"
            placeholder="Search timeline events, hosts, users..."
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setPage(1);
            }}
            className="w-full pl-9 pr-4 py-1.5 text-xs rounded-lg bg-surface/70 border border-border focus:outline-none focus:ring-1 focus:ring-primary text-foreground placeholder:text-muted-foreground"
          />
        </div>

        {/* Filter Pills */}
        <div className="flex items-center gap-2 flex-wrap">
          <div className="flex items-center bg-surface/80 rounded-lg p-0.5 border border-border text-[11px]">
            {['all', 'alert', 'security_event', 'analyst_action', 'evidence_action', 'finding'].map(
              (type) => (
                <button
                  key={type}
                  onClick={() => {
                    setSelectedType(type);
                    setPage(1);
                  }}
                  className={cn(
                    'px-2.5 py-1 rounded-md font-medium transition-colors capitalize',
                    selectedType === type
                      ? 'bg-primary text-primary-foreground shadow-sm'
                      : 'text-muted-foreground hover:text-foreground'
                  )}
                >
                  {type === 'all'
                    ? 'All'
                    : type === 'security_event'
                    ? 'Events'
                    : type === 'analyst_action'
                    ? 'Actions'
                    : type === 'evidence_action'
                    ? 'Evidence'
                    : type}
                </button>
              )
            )}
          </div>

          {/* Severity selector */}
          <select
            value={selectedSeverity}
            onChange={(e) => {
              setSelectedSeverity(e.target.value);
              setPage(1);
            }}
            className="px-2 py-1 text-xs rounded-lg bg-surface/80 border border-border text-foreground focus:outline-none"
            aria-label="Filter by Severity"
          >
            <option value="all">All Severities</option>
            <option value="CRITICAL">Critical</option>
            <option value="HIGH">High</option>
            <option value="MEDIUM">Medium</option>
            <option value="LOW">Low</option>
            <option value="INFORMATIONAL">Informational</option>
          </select>

          <button
            onClick={() => setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc')}
            className="flex items-center gap-1.5 px-2.5 py-1 text-xs rounded-lg bg-surface/80 border border-border text-foreground hover:bg-surface-elevated transition-colors"
            title="Toggle Sort Order"
          >
            <ArrowUpDown className="h-3.5 w-3.5 text-muted-foreground" />
            <span className="capitalize">{sortOrder}</span>
          </button>

          <button
            onClick={fetchTimeline}
            className="p-1.5 rounded-lg bg-surface/80 border border-border text-muted-foreground hover:text-foreground transition-colors"
            title="Refresh Timeline"
          >
            <RefreshCw className={cn('h-3.5 w-3.5', isLoading && 'animate-spin')} />
          </button>
        </div>
      </div>

      {/* Error state */}
      {error && (
        <div className="p-3 text-xs bg-red-500/10 border border-red-500/30 rounded-xl text-red-600 dark:text-red-400 flex items-center gap-2">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Timeline Stream */}
      <div className="relative pl-6 space-y-4 before:absolute before:left-2.5 before:top-3 before:bottom-3 before:w-0.5 before:bg-border/60">
        {isLoading && entries.length === 0 ? (
          <div className="p-8 text-center text-xs font-mono text-muted-foreground">
            <RefreshCw className="h-5 w-5 animate-spin mx-auto mb-2 text-primary" />
            Aggregating forensic timeline records...
          </div>
        ) : entries.length === 0 ? (
          <div className="p-8 text-center text-xs text-muted-foreground bg-surface-elevated/20 rounded-xl border border-dashed border-border">
            No events match the selected timeline filters.
          </div>
        ) : (
          entries.map((entry, index) => {
            const badge = getEntryBadge(entry.entry_type);
            const Icon = badge.icon;

            return (
              <motion.div
                key={entry.id || index}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.15, delay: index * 0.02 }}
                className="relative group"
              >
                {/* Node icon dot */}
                <div
                  className={cn(
                    'absolute -left-6 top-2 h-5 w-5 -translate-x-1/2 rounded-full border flex items-center justify-center shadow-sm',
                    badge.className
                  )}
                >
                  <Icon className="h-2.5 w-2.5" />
                </div>

                {/* Entry Card */}
                <div className="bg-surface-elevated/50 hover:bg-surface-elevated/80 border border-glass-border hover:border-glass-border-highlight rounded-xl p-3.5 transition-all shadow-sm">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-[11px] text-muted-foreground mb-1.5">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span
                        className={cn(
                          'px-2 py-0.5 rounded-md font-mono text-[10px] font-semibold border',
                          badge.className
                        )}
                      >
                        {badge.label}
                      </span>

                      {entry.severity && (
                        <span
                          className={cn(
                            'px-1.5 py-0.5 rounded text-[10px] font-bold border uppercase',
                            getSeverityBadgeClass(entry.severity)
                          )}
                        >
                          {entry.severity}
                        </span>
                      )}

                      {entry.endpoint && (
                        <span className="flex items-center gap-1 font-mono text-foreground/80">
                          <Server className="h-3 w-3 text-muted-foreground" />
                          {entry.endpoint}
                        </span>
                      )}

                      {entry.user && (
                        <span className="flex items-center gap-1 font-mono text-foreground/80">
                          <User className="h-3 w-3 text-muted-foreground" />
                          {entry.user}
                        </span>
                      )}
                    </div>

                    <time className="font-mono text-[11px] text-muted-foreground shrink-0">
                      {new Date(entry.timestamp).toLocaleString()}
                    </time>
                  </div>

                  <h4 className="text-xs font-semibold text-foreground tracking-tight">
                    {entry.title}
                  </h4>
                  {entry.description && (
                    <p className="text-xs text-muted-foreground mt-1 whitespace-pre-wrap leading-relaxed">
                      {entry.description}
                    </p>
                  )}

                  {entry.metadata && Object.keys(entry.metadata).length > 0 && (
                    <div className="mt-2.5 pt-2 border-t border-border/40 flex items-center gap-3 text-[10px] font-mono text-muted-foreground flex-wrap">
                      {entry.source_id && (
                        <span>
                          Source ID:{' '}
                          <span className="text-foreground font-semibold">{entry.source_id}</span>
                        </span>
                      )}
                      {entry.metadata.status && (
                        <span>
                          Status: <span className="text-primary">{entry.metadata.status}</span>
                        </span>
                      )}
                      {entry.metadata.confidence && (
                        <span>
                          Confidence:{' '}
                          <span className="text-foreground">{entry.metadata.confidence}%</span>
                        </span>
                      )}
                    </div>
                  )}
                </div>
              </motion.div>
            );
          })
        )}
      </div>

      {/* Pagination Bar */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between pt-2 border-t border-border/40 text-xs text-muted-foreground">
          <span>
            Showing page {page} of {totalPages} ({totalEntries} entries)
          </span>
          <div className="flex items-center gap-1.5">
            <button
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page <= 1}
              className="p-1 rounded-lg border border-border bg-surface hover:bg-surface-elevated disabled:opacity-40 transition-colors"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={page >= totalPages}
              className="p-1 rounded-lg border border-border bg-surface hover:bg-surface-elevated disabled:opacity-40 transition-colors"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
