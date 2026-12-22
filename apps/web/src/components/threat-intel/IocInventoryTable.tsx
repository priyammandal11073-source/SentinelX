import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Search,
  ChevronLeft,
  ChevronRight,
  Trash2,
  Eye,
  RefreshCw,
  Plus,
  Download,
  CheckSquare,
  Square,
} from '../icons';
import { useAuth } from '../../context/AuthContext';
import { CopyStateIcon } from '../common/CopyButton';
import { useToast } from '../toast/ToastContext';
import {
  exportIndicators,
  bulkDeleteIndicators,
  bulkUpdateIndicatorsStatus,
} from '../../services/api';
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
import { AnimatedCounter, ConfirmActionModal } from '../common';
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
  onRefresh?: () => void;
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
  onRefresh,
}) => {
  const { authFetch } = useAuth();
  const { toast } = useToast();
  const isReduced = useReducedMotionPreference();
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [isExporting, setIsExporting] = useState(false);
  const [isBulkActing, setIsBulkActing] = useState(false);

  const indicatorList = Array.isArray(indicators) ? indicators : [];
  const isAllSelected =
    indicatorList.length > 0 && indicatorList.every((ioc) => selectedIds.includes(ioc._id));

  const handleSelectAll = () => {
    if (isAllSelected) {
      setSelectedIds([]);
    } else {
      setSelectedIds(indicatorList.map((ioc) => ioc._id));
    }
  };

  const handleToggleSelect = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleExport = async (format: 'csv' | 'json') => {
    setIsExporting(true);
    try {
      const blob = await exportIndicators(authFetch, format, filters);
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `sentinelx-iocs-${new Date().toISOString().slice(0, 10)}.${format}`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
      toast.success(`Exported threat indicators as ${format.toUpperCase()}`);
    } catch (err: any) {
      toast.error(err.message || 'Failed to export threat indicators');
    } finally {
      setIsExporting(false);
    }
  };

  const [confirmBulkDeleteOpen, setConfirmBulkDeleteOpen] = useState(false);

  const handleBulkDelete = () => {
    if (selectedIds.length === 0) return;
    setConfirmBulkDeleteOpen(true);
  };

  const executeBulkDelete = async () => {
    if (selectedIds.length === 0) return;
    setIsBulkActing(true);
    try {
      const res = await bulkDeleteIndicators(authFetch, selectedIds);
      toast.success(`Successfully removed ${res.deletedCount} indicator(s).`);
      setSelectedIds([]);
      setConfirmBulkDeleteOpen(false);
      onRefresh?.();
    } catch (err: any) {
      toast.error(err.message || 'Failed to bulk delete indicators');
    } finally {
      setIsBulkActing(false);
    }
  };

  const handleBulkStatus = async (status: string) => {
    if (selectedIds.length === 0 || !status) return;
    setIsBulkActing(true);
    try {
      const res = await bulkUpdateIndicatorsStatus(authFetch, selectedIds, status);
      toast.success(`Updated status of ${res.modifiedCount} indicator(s) to ${status}.`);
      setSelectedIds([]);
      onRefresh?.();
    } catch (err: any) {
      toast.error(err.message || 'Failed to update indicators');
    } finally {
      setIsBulkActing(false);
    }
  };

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
          <button
            disabled={isExporting}
            onClick={() => handleExport('csv')}
            className="h-9 px-3 rounded-lg border border-[var(--line)] bg-[var(--card)] hover:bg-[var(--card-subtle)] text-muted-foreground hover:text-foreground text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap select-none leading-none active:scale-[0.98] transition-colors duration-150 cursor-pointer disabled:opacity-50"
            title="Export CSV"
          >
            <Download className="h-3.5 w-3.5" strokeWidth={1.75} />
            <span className="hidden sm:inline">Export</span> CSV
          </button>

          <button
            disabled={isExporting}
            onClick={() => handleExport('json')}
            className="h-9 px-3 rounded-lg border border-[var(--line)] bg-[var(--card)] hover:bg-[var(--card-subtle)] text-muted-foreground hover:text-foreground text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap select-none leading-none active:scale-[0.98] transition-colors duration-150 cursor-pointer disabled:opacity-50"
            title="Export JSON"
          >
            <Download className="h-3.5 w-3.5" strokeWidth={1.75} />
            <span className="hidden sm:inline">Export</span> JSON
          </button>

          <button
            onClick={onOpenAddModal}
            className="h-9 px-3.5 rounded-lg bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-bold inline-flex items-center justify-center gap-1.5 whitespace-nowrap select-none leading-none transition-colors duration-150 cursor-pointer active:scale-[0.98]"
          >
            <Plus className="h-4 w-4" strokeWidth={1.75} />
            <span>Add IOC</span>
          </button>
        </div>
      </div>

      {/* Bulk Operations Toolbar */}
      <AnimatePresence>
        {selectedIds.length > 0 && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 p-3 px-4 rounded-xl bg-primary/10 border border-[var(--line)] text-xs font-mono shadow-sm">
              <div className="flex items-center gap-2">
                <span className="font-bold text-primary">
                  {selectedIds.length} indicator(s) selected
                </span>
                <button
                  onClick={() => setSelectedIds([])}
                  className="text-muted-foreground hover:text-foreground text-[11px] underline ml-2 cursor-pointer"
                >
                  Clear Selection
                </button>
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                <AnimatedSelect
                  value=""
                  onChange={(val) => val && handleBulkStatus(val)}
                  options={[
                    { value: '', label: 'Change Status...' },
                    { value: 'active', label: 'Mark Active' },
                    { value: 'expired', label: 'Mark Expired' },
                    { value: 'revoked', label: 'Mark Revoked' },
                    { value: 'false_positive', label: 'Mark False Positive' },
                  ]}
                  placeholder="Bulk Status..."
                  menuClassName="min-w-[160px]"
                  aria-label="Bulk update indicator status"
                />

                <button
                  disabled={isBulkActing}
                  onClick={handleBulkDelete}
                  className="h-8 px-3 rounded-lg bg-[rgba(121,11,19,0.15)] hover:bg-[rgba(121,11,19,0.25)] dark:bg-[rgba(121,11,19,0.35)] dark:hover:bg-[rgba(121,11,19,0.45)] text-[#790B13] dark:text-[#FFF0DC] border-0 text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap select-none leading-none active:scale-[0.975] cursor-pointer transition-all disabled:opacity-50"
                  title="Bulk Delete Selected Indicators"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Delete Selected ({selectedIds.length})</span>
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main Content: Desktop Table + Mobile Card View in SOC Glass Card */}
      <div
        className="soc-card rounded-xl overflow-hidden border-0 shadow-xs"
      >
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
              whileTap={isReduced ? {} : { scale: 0.97 }}
              onClick={onOpenAddModal}
              className="mt-3 inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-primary/15 text-primary border border-[var(--line)] text-xs font-semibold hover:bg-primary/25 transition-colors cursor-pointer"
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
                <thead
                  className="border-0 bg-[rgba(74,17,26,0.045)] dark:bg-[#0B090A]/[0.40] text-[11px] font-semibold text-[rgba(74,17,26,0.80)] dark:text-[#FFF0DC]/[0.65] uppercase tracking-[0.06em] font-mono"
                >
                  <tr>
                    <th className="py-3 px-3 w-8 text-center">
                      <button
                        onClick={handleSelectAll}
                        className="text-muted-foreground hover:text-foreground cursor-pointer p-0.5 inline-flex items-center justify-center"
                        title={isAllSelected ? 'Deselect All' : 'Select All Visible'}
                      >
                        {isAllSelected ? (
                          <CheckSquare className="h-4 w-4 text-primary" />
                        ) : (
                          <Square className="h-4 w-4" />
                        )}
                      </button>
                    </th>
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
                <tbody className="divide-y divide-[rgba(74,17,26,0.08)] dark:divide-[#FFF0DC]/[0.05] font-mono">
                  {indicatorList.map((ioc) => (
                    <tr
                      key={ioc._id}
                      onClick={() => onSelectIndicator(ioc)}
                      className={`hover:bg-[#0B090A]/[0.025] dark:hover:bg-[#FFF0DC]/[0.03] cursor-pointer transition-colors group ${selectedIds.includes(ioc._id) ? 'bg-[rgba(121,11,19,0.06)] dark:bg-[#FFF0DC]/[0.06]' : ''
                        }`}
                    >
                      <td className="py-3 px-3 text-center" onClick={(e) => e.stopPropagation()}>
                        <button
                          onClick={() => handleToggleSelect(ioc._id)}
                          className="text-muted-foreground hover:text-foreground cursor-pointer p-0.5 inline-flex items-center justify-center"
                          title="Select indicator"
                        >
                          {selectedIds.includes(ioc._id) ? (
                            <CheckSquare className="h-4 w-4 text-primary" />
                          ) : (
                            <Square className="h-4 w-4" />
                          )}
                        </button>
                      </td>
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
                            <CopyStateIcon copied={copiedId === ioc._id} size="sm" />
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
                          className={`inline-block px-2 py-0.5 rounded text-[11px] font-semibold uppercase border-0 ${getClassificationColor(
                            ioc.classification
                          )}`}
                        >
                          {ioc.classification}
                        </span>
                      </td>

                      <td className="py-3 px-3">{getSeverityBadge(ioc.severity)}</td>

                      <td className="py-3 px-3">
                        <div className="flex items-center gap-2">
                          <div className="w-12 h-1.5 rounded-md bg-muted overflow-hidden">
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
                          className={`inline-block px-2 py-0.5 rounded-md font-mono text-[11px] font-bold tabular-nums border-0 ${ioc.matchCount > 0
                            ? 'bg-[#790B13] text-[#FFF0DC] dark:bg-[rgba(121,11,19,0.48)] dark:text-[#FFF0DC]'
                            : 'bg-[#171416]/[0.06] text-[rgba(74,17,26,0.75)] dark:bg-[#FFF0DC]/[0.06] dark:text-[#FFF0DC]/[0.65]'
                            }`}
                        >
                          {ioc.matchCount}
                        </span>
                      </td>

                      <td className="py-3 px-3">{getStatusBadge(ioc.status)}</td>

                      <td className="py-3 px-3 text-[rgba(74,17,26,0.85)] dark:text-[#FFF0DC]/[0.75] text-[11px] tabular-nums whitespace-nowrap">
                        {ioc.lastSeen ? new Date(ioc.lastSeen).toLocaleDateString() : 'Never'}
                      </td>

                      <td className="py-3 px-4 text-right">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              onSelectIndicator(ioc);
                            }}
                            className="p-1 rounded-md hover:bg-muted text-muted-foreground hover:text-foreground inline-flex items-center justify-center active:scale-95 transition-all cursor-pointer"
                            title="View Dossier"
                          >
                            <Eye className="h-3.5 w-3.5" />
                          </button>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              onDeleteIndicator(ioc._id, ioc.value);
                            }}
                            className="p-1 rounded-md hover:bg-[rgba(121,11,19,0.15)] dark:hover:bg-[#FFF0DC]/[0.12] text-muted-foreground hover:text-[#790B13] dark:hover:text-[#FFF0DC] inline-flex items-center justify-center active:scale-95 transition-all cursor-pointer"
                            title="Delete IOC"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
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
                    <div className="flex items-center gap-2 min-w-0">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleToggleSelect(ioc._id);
                        }}
                        className="text-muted-foreground hover:text-foreground cursor-pointer p-0.5 inline-flex items-center justify-center shrink-0"
                        title="Select indicator"
                      >
                        {selectedIds.includes(ioc._id) ? (
                          <CheckSquare className="h-4 w-4 text-primary" />
                        ) : (
                          <Square className="h-4 w-4" />
                        )}
                      </button>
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
                      className={`text-[10px] font-semibold uppercase px-1.5 py-0.5 rounded border-0 ${getClassificationColor(
                        ioc.classification
                      )}`}
                    >
                      {ioc.classification}
                    </span>
                    <span className="text-[10px] font-mono text-muted-foreground bg-muted/60 px-1.5 py-0.5 rounded">
                      Conf: {ioc.confidence}%
                    </span>
                    {ioc.matchCount > 0 && (
                      <span
                        className="text-[10px] font-mono font-semibold text-[#FFF0DC] bg-[#790B13] dark:bg-[rgba(121,11,19,0.48)] border-0 px-1.5 py-0.5 rounded-md tabular-nums"
                      >
                        {ioc.matchCount} Matches
                      </span>
                    )}
                  </div>

                  <div className="flex items-center justify-between text-[11px] text-muted-foreground font-mono pt-1 border-t border-border/40">
                    <span className="truncate max-w-[150px]">Src: {ioc.source}</span>
                    <span className="text-[rgba(74,17,26,0.85)] dark:text-[#FFF0DC]/[0.75] tabular-nums">
                      {ioc.lastSeen ? new Date(ioc.lastSeen).toLocaleDateString() : 'Never'}
                    </span>
                  </div>
                </motion.div>
              ))}
            </div>
          </>
        )}

        {/* Pagination Bar */}
        <div
          className="p-3.5 border-0 bg-[#0B090A]/[0.025] dark:bg-[#0B090A]/[0.45] flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-muted-foreground font-mono"
        >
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

      <ConfirmActionModal
        isOpen={confirmBulkDeleteOpen}
        title="Delete selected indicators"
        description={`Permanently remove ${selectedIds.length} selected threat indicator(s)? This cannot be undone.`}
        confirmLabel="Delete Selected"
        variant="danger"
        isLoading={isBulkActing}
        onConfirm={executeBulkDelete}
        onCancel={() => setConfirmBulkDeleteOpen(false)}
      />
    </div>
  );
};
