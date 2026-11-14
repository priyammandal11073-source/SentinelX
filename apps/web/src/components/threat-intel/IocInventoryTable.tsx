import React, { useState } from 'react';
import { motion } from 'motion/react';
import {
  Search,
  ChevronLeft,
  ChevronRight,
  Trash2,
  Copy,
  Check,
  Eye,
  RefreshCw,
  Plus,
} from 'lucide-react';
import {
  IThreatIndicator,
  ThreatIntelFilterParams,
} from '../../types/threatIntel';
import {
  getTypeIcon,
  getSeverityBadge,
  getStatusBadge,
  getClassificationColor,
} from './ThreatIntelUtils';
import { AnimatedSelect } from '../common/AnimatedSelect';
import { AnimatedCounter } from '../common';
import { useReducedMotionPreference } from '../../lib/motion';

interface IocInventoryTableProps {
  indicators: IThreatIndicator[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  isLoading: boolean;
  filters: ThreatIntelFilterParams;
  onFilterChange: (newFilters: Partial<ThreatIntelFilterParams>) => void;
  onPageChange: (newPage: number) => void;
  onSelectIndicator: (indicator: IThreatIndicator) => void;
  onDeleteIndicator: (id: string, value: string) => void;
  onOpenAddModal: () => void;
}

export const IocInventoryTable: React.FC<IocInventoryTableProps> = ({
  indicators,
  total,
  page,
  limit,
  totalPages,
  isLoading,
  filters,
  onFilterChange,
  onPageChange,
  onSelectIndicator,
  onDeleteIndicator,
  onOpenAddModal,
}) => {
  const isReduced = useReducedMotionPreference();
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const indicatorList = Array.isArray(indicators) ? indicators : [];

  const handleCopy = (e: React.MouseEvent, text: string, id: string) => {
    e.stopPropagation();
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const typeOptions = [
    { value: '', label: 'All Types' },
    { value: 'ipv4', label: 'IPv4' },
    { value: 'ipv6', label: 'IPv6' },
    { value: 'domain', label: 'Domain' },
    { value: 'url', label: 'URL' },
    { value: 'sha256', label: 'SHA-256' },
    { value: 'md5', label: 'MD5' },
    { value: 'sha1', label: 'SHA-1' },
    { value: 'filename', label: 'Filename' },
  ];

  const severityOptions = [
    { value: '', label: 'All Severities' },
    { value: 'critical', label: 'Critical' },
    { value: 'high', label: 'High' },
    { value: 'medium', label: 'Medium' },
    { value: 'low', label: 'Low' },
    { value: 'info', label: 'Info' },
  ];

  const statusOptions = [
    { value: '', label: 'All Statuses' },
    { value: 'active', label: 'Active' },
    { value: 'expired', label: 'Expired' },
    { value: 'revoked', label: 'Revoked' },
    { value: 'false_positive', label: 'False Positive' },
  ];

  const limitOptions = [
    { value: '10', label: '10 per page' },
    { value: '20', label: '20 per page' },
    { value: '50', label: '50 per page' },
    { value: '100', label: '100 per page' },
  ];

  return (
    <div className="space-y-4">
      {/* Search and Filters Toolbar */}
      <div className="flex flex-col lg:flex-row gap-3 items-stretch lg:items-center justify-between">
        <div className="flex flex-1 flex-wrap sm:flex-nowrap items-center gap-2">
          {/* Search Bar */}
          <div className="relative flex-1 min-w-[200px]">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
            <input
              type="text"
              value={filters.search || ''}
              onChange={(e) => onFilterChange({ search: e.target.value, page: 1 })}
              placeholder="Filter by indicator, tag, or note..."
              className="w-full h-9 rounded-xl border border-border/80 bg-background/80 pl-8 pr-3 text-xs font-mono text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary shadow-inner"
            />
          </div>

          {/* Type Filter */}
          <AnimatedSelect
            value={filters.type || ''}
            onChange={(val) => onFilterChange({ type: val || undefined, page: 1 })}
            options={typeOptions}
            placeholder="All Types"
            aria-label="Filter by indicator type"
          />

          {/* Severity Filter */}
          <AnimatedSelect
            value={filters.severity || ''}
            onChange={(val) => onFilterChange({ severity: val || undefined, page: 1 })}
            options={severityOptions}
            placeholder="All Severities"
            aria-label="Filter by severity"
          />

          {/* Status Filter */}
          <AnimatedSelect
            value={filters.status || ''}
            onChange={(val) => onFilterChange({ status: val || undefined, page: 1 })}
            options={statusOptions}
            placeholder="All Statuses"
            aria-label="Filter by status"
          />
        </div>

        <div className="flex items-center gap-2 self-end lg:self-center">
          <motion.button
            whileHover={isReduced ? {} : { scale: 1.03 }}
            whileTap={isReduced ? {} : { scale: 0.97 }}
            onClick={onOpenAddModal}
            className="h-9 px-3.5 rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-bold flex items-center gap-1.5 transition-colors shadow-sm cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Add IOC</span>
          </motion.button>
        </div>
      </div>

      {/* Main Content: Desktop Table + Mobile Card View in SOC Glass Card */}
      <div className="soc-card rounded-xl overflow-hidden border border-[#E4E2DC] dark:border-white/10 shadow-xs">
        {/* Loading Spinner */}
        {isLoading ? (
          <div className="p-12 text-center text-muted-foreground flex flex-col items-center justify-center gap-2">
            <RefreshCw className="h-5 w-5 animate-spin text-primary" />
            <span className="text-xs font-mono">Loading threat indicators...</span>
          </div>
        ) : indicatorList.length === 0 ? (
          <div className="p-12 text-center text-muted-foreground space-y-2">
            <div className="text-sm font-semibold text-foreground">No Threat Indicators Found</div>
            <p className="text-xs max-w-sm mx-auto">
              No IOCs match your current search criteria. Try modifying your filters or add a new indicator.
            </p>
            <motion.button
              whileHover={isReduced ? {} : { scale: 1.03 }}
              whileTap={isReduced ? {} : { scale: 0.97 }}
              onClick={onOpenAddModal}
              className="mt-3 inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-primary/15 text-primary border border-primary/30 text-xs font-semibold hover:bg-primary/25 transition-colors cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Create First Indicator</span>
            </motion.button>
          </div>
        ) : (
          <>
            {/* Desktop Table View (Hidden on mobile) */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="border-b border-[#E4E2DC] dark:border-white/[0.06] bg-black/[0.02] dark:bg-white/[0.02] text-[11px] font-semibold text-[#4A5160] dark:text-[#A6AFBF] uppercase tracking-wider font-mono">
                  <tr>
                    <th className="py-3 px-4">Indicator</th>
                    <th className="py-3 px-3">Type</th>
                    <th className="py-3 px-3">Classification</th>
                    <th className="py-3 px-3">Severity</th>
                    <th className="py-3 px-3">Confidence</th>
                    <th className="py-3 px-3">Source</th>
                    <th className="py-3 px-3 text-center">Matches</th>
                    <th className="py-3 px-3">Status</th>
                    <th className="py-3 px-3">Last Seen</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E4E2DC]/60 dark:divide-white/[0.04] font-mono">
                  {indicatorList.map((ioc) => (
                    <motion.tr
                      key={ioc._id}
                      layout="position"
                      initial={{ opacity: 0, y: 3 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                      onClick={() => onSelectIndicator(ioc)}
                      className="hover:bg-[#E52D20]/[0.02] dark:hover:bg-white/[0.03] cursor-pointer transition-colors group"
                    >
                      <td className="py-3 px-4 font-semibold text-foreground max-w-[240px]">
                        <div className="flex items-center gap-2">
                          <span className="truncate group-hover:text-primary transition-colors" title={ioc.value}>
                            {ioc.value}
                          </span>
                          <button
                            onClick={(e) => handleCopy(e, ioc.value, ioc._id)}
                            className="opacity-0 group-hover:opacity-100 text-muted-foreground hover:text-foreground transition-opacity p-0.5 cursor-pointer"
                            title="Copy observable"
                          >
                            {copiedId === ioc._id ? (
                              <Check className="h-3 w-3 text-emerald-400" />
                            ) : (
                              <Copy className="h-3 w-3" />
                            )}
                          </button>
                        </div>
                      </td>

                      <td className="py-3 px-3">
                        <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                          {getTypeIcon(ioc.type)}
                          <span className="uppercase">{ioc.type}</span>
                        </span>
                      </td>

                      <td className="py-3 px-3">
                        <span
                          className={`inline-block px-2 py-0.5 rounded text-[11px] font-semibold uppercase border ${getClassificationColor(
                            ioc.classification
                          )}`}
                        >
                          {ioc.classification}
                        </span>
                      </td>

                      <td className="py-3 px-3">{getSeverityBadge(ioc.severity)}</td>

                      <td className="py-3 px-3">
                        <div className="flex items-center gap-2">
                          <div className="w-12 h-1.5 rounded-full bg-muted overflow-hidden">
                            <div
                              className="h-full bg-primary"
                              style={{ width: `${ioc.confidence}%` }}
                            />
                          </div>
                          <span className="text-[11px] text-muted-foreground">
                            {ioc.confidence}%
                          </span>
                        </div>
                      </td>

                      <td className="py-3 px-3 text-muted-foreground max-w-[120px] truncate" title={ioc.source}>
                        {ioc.source}
                      </td>

                      <td className="py-3 px-3 text-center">
                        <span
                          className={`inline-block px-2 py-0.5 rounded-full text-[11px] font-bold ${
                            ioc.matchCount > 0
                              ? 'bg-red-500/15 text-red-400 border border-red-500/30'
                              : 'bg-muted text-muted-foreground'
                          }`}
                        >
                          {ioc.matchCount}
                        </span>
                      </td>

                      <td className="py-3 px-3">{getStatusBadge(ioc.status)}</td>

                      <td className="py-3 px-3 text-muted-foreground text-[11px] whitespace-nowrap">
                        {ioc.lastSeen ? new Date(ioc.lastSeen).toLocaleDateString() : 'Never'}
                      </td>

                      <td className="py-3 px-4 text-right">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              onSelectIndicator(ioc);
                            }}
                            className="p-1 rounded-md hover:bg-muted text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
                            title="View Dossier"
                          >
                            <Eye className="h-3.5 w-3.5" />
                          </button>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              onDeleteIndicator(ioc._id, ioc.value);
                            }}
                            className="p-1 rounded-md hover:bg-red-500/15 text-muted-foreground hover:text-red-400 transition-colors cursor-pointer"
                            title="Delete IOC"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </motion.tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile Card List View (Strict zero horizontal overflow) */}
            <div className="block md:hidden divide-y divide-border/60">
              {indicatorList.map((ioc) => (
                <motion.div
                  key={ioc._id}
                  whileHover={isReduced ? {} : { y: -2 }}
                  onClick={() => onSelectIndicator(ioc)}
                  className="p-3.5 space-y-2.5 active:bg-muted/40 transition-colors cursor-pointer"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-1.5 min-w-0">
                      {getTypeIcon(ioc.type, 'h-3.5 w-3.5 text-primary shrink-0')}
                      <span className="font-mono text-xs font-bold text-foreground truncate">
                        {ioc.value}
                      </span>
                    </div>
                    {getStatusBadge(ioc.status)}
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    {getSeverityBadge(ioc.severity)}
                    <span
                      className={`text-[10px] font-semibold uppercase px-1.5 py-0.5 rounded border ${getClassificationColor(
                        ioc.classification
                      )}`}
                    >
                      {ioc.classification}
                    </span>
                    <span className="text-[10px] font-mono text-muted-foreground bg-muted/60 px-1.5 py-0.5 rounded">
                      Conf: {ioc.confidence}%
                    </span>
                    {ioc.matchCount > 0 && (
                      <span className="text-[10px] font-mono text-red-400 bg-red-500/15 border border-red-500/30 px-1.5 py-0.5 rounded">
                        {ioc.matchCount} Matches
                      </span>
                    )}
                  </div>

                  <div className="flex items-center justify-between text-[11px] text-muted-foreground font-mono pt-1 border-t border-border/40">
                    <span className="truncate max-w-[150px]">Src: {ioc.source}</span>
                    <span>
                      {ioc.lastSeen ? new Date(ioc.lastSeen).toLocaleDateString() : 'Never'}
                    </span>
                  </div>
                </motion.div>
              ))}
            </div>
          </>
        )}

        {/* Pagination Bar */}
        <div className="p-3.5 border-t border-[#E4E2DC] dark:border-white/[0.06] flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-muted-foreground font-mono">
          <div className="flex items-center gap-3">
            <div>
              Showing <strong className="text-foreground">{indicatorList.length}</strong> of{' '}
              <strong className="text-foreground"><AnimatedCounter value={total} /></strong> total indicators
            </div>
            <div className="hidden sm:block">
              <AnimatedSelect
                value={String(limit)}
                onChange={(val) => onFilterChange({ limit: Number(val), page: 1 })}
                options={limitOptions}
                menuClassName="min-w-[110px]"
                aria-label="Rows per page"
              />
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <motion.button
              whileHover={isReduced ? {} : { scale: 1.05 }}
              whileTap={isReduced ? {} : { scale: 0.95 }}
              onClick={() => onPageChange(page - 1)}
              disabled={page <= 1}
              className="h-8 px-2.5 rounded-lg border border-border bg-background hover:bg-muted disabled:opacity-40 text-foreground transition-colors flex items-center gap-1 cursor-pointer"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
              <span>Prev</span>
            </motion.button>
            <span className="px-3 py-1 font-semibold text-foreground">
              {page} / {Math.max(1, totalPages)}
            </span>
            <motion.button
              whileHover={isReduced ? {} : { scale: 1.05 }}
              whileTap={isReduced ? {} : { scale: 0.95 }}
              onClick={() => onPageChange(page + 1)}
              disabled={page >= totalPages}
              className="h-8 px-2.5 rounded-lg border border-border bg-background hover:bg-muted disabled:opacity-40 text-foreground transition-colors flex items-center gap-1 cursor-pointer"
            >
              <span>Next</span>
              <ChevronRight className="h-3.5 w-3.5" />
            </motion.button>
          </div>
        </div>
      </div>
    </div>
  );
};
