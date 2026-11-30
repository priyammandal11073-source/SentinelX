import React, { useState, useMemo } from 'react';
import { motion } from 'motion/react';
import {
  Search,
  X,
  AlertOctagon,
  AlertTriangle,
  Info,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Eye,
  Copy,
  Check,
  Sun,
  Moon,
  Sparkles,
  Layers,
} from 'lucide-react';
import { AuditIssue, AuditSeverity, AuditEvidence } from '../../types/audit';
import { TableScrollContainer } from '../common/TableScrollContainer';
import { cn } from '../../lib/utils';

interface UiAuditIssuesTabProps {
  issues: AuditIssue[];
  selectedSeverityFilter: string;
  onSelectSeverityFilter: (severity: string) => void;
  onInspectEvidence: (evidence: AuditEvidence, title?: string, severity?: string) => void;
  onNavigateToProposals?: () => void;
}

export const UiAuditIssuesTab: React.FC<UiAuditIssuesTabProps> = ({
  issues,
  selectedSeverityFilter,
  onSelectSeverityFilter,
  onInspectEvidence,
  onNavigateToProposals,
}) => {
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [selectedClassification, setSelectedClassification] = useState<string>('ALL');
  const [selectedRoute, setSelectedRoute] = useState<string>('ALL');
  const [expandedIssueId, setExpandedIssueId] = useState<string | null>(null);
  const [copiedSelectorId, setCopiedSelectorId] = useState<string | null>(null);

  // Extract unique routes from issues
  const availableRoutes = useMemo(() => {
    const routeSet = new Set<string>();
    issues.forEach((issue) => {
      if (issue.route) routeSet.add(issue.route);
      if (issue.affected_routes) {
        issue.affected_routes.forEach((r) => routeSet.add(r));
      }
    });
    return Array.from(routeSet).sort();
  }, [issues]);

  // Extract unique categories from issues
  const availableCategories = useMemo(() => {
    const catSet = new Set<string>();
    issues.forEach((issue) => {
      if (issue.category) catSet.add(issue.category);
    });
    return Array.from(catSet).sort();
  }, [issues]);

  // Filter issues
  const filteredIssues = useMemo(() => {
    return issues.filter((issue) => {
      // Severity filter
      if (selectedSeverityFilter !== 'ALL' && issue.severity !== selectedSeverityFilter) {
        return false;
      }

      // Category filter
      if (selectedCategory !== 'ALL' && issue.category !== selectedCategory) {
        return false;
      }

      // Classification filter
      if (selectedClassification !== 'ALL' && issue.classification !== selectedClassification) {
        return false;
      }

      // Route filter
      if (selectedRoute !== 'ALL') {
        const matchesRoute =
          issue.route === selectedRoute ||
          (issue.affected_routes && issue.affected_routes.includes(selectedRoute));
        if (!matchesRoute) return false;
      }

      // Search query
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchesTitle = issue.title.toLowerCase().includes(q);
        const matchesDesc = issue.description?.toLowerCase().includes(q);
        const matchesSelector = issue.selector?.toLowerCase().includes(q);
        const matchesComponent = issue.component?.toLowerCase().includes(q);
        const matchesWcag = issue.wcag_criterion?.toLowerCase().includes(q);
        const matchesId = issue.id.toLowerCase().includes(q);

        if (!matchesTitle && !matchesDesc && !matchesSelector && !matchesComponent && !matchesWcag && !matchesId) {
          return false;
        }
      }

      return true;
    });
  }, [issues, selectedSeverityFilter, selectedCategory, selectedClassification, selectedRoute, searchQuery]);

  const hasActiveFilters =
    selectedSeverityFilter !== 'ALL' ||
    selectedCategory !== 'ALL' ||
    selectedClassification !== 'ALL' ||
    selectedRoute !== 'ALL' ||
    searchQuery.trim().length > 0;

  const handleClearFilters = () => {
    onSelectSeverityFilter('ALL');
    setSelectedCategory('ALL');
    setSelectedClassification('ALL');
    setSelectedRoute('ALL');
    setSearchQuery('');
  };

  const handleCopySelector = (issueId: string, selector: string) => {
    navigator.clipboard.writeText(selector);
    setCopiedSelectorId(issueId);
    setTimeout(() => setCopiedSelectorId(null), 2000);
  };

  const getSeverityBadge = (severity: AuditSeverity) => {
    switch (severity) {
      case 'CRITICAL':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-mono font-semibold bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-[var(--line)]">
            <AlertOctagon className="w-3 h-3" />
            CRITICAL
          </span>
        );
      case 'HIGH':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-mono font-semibold bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20">
            <AlertTriangle className="w-3 h-3" />
            HIGH
          </span>
        );
      case 'MEDIUM':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-mono font-semibold bg-yellow-500/10 text-yellow-600 dark:text-yellow-400 border border-yellow-500/20">
            <Info className="w-3 h-3" />
            MEDIUM
          </span>
        );
      case 'LOW':
      case 'INFORMATIONAL':
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-mono font-semibold bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20">
            <Info className="w-3 h-3" />
            LOW
          </span>
        );
    }
  };

  const getConfidenceBadge = (confidence?: string) => {
    if (!confidence) return null;
    switch (confidence) {
      case 'CONFIRMED':
        return (
          <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
            CONFIRMED
          </span>
        );
      case 'INFERRED':
        return (
          <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-sky-500/10 text-sky-600 dark:text-sky-400 border border-sky-500/20">
            INFERRED
          </span>
        );
      default:
        return (
          <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-400 border border-neutral-200 dark:border-neutral-700">
            UNCERTAIN
          </span>
        );
    }
  };

  return (
    <div className="space-y-4">
      {/* 1. Filter Bar */}
      <div className="p-4 rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#11141C] shadow-sm space-y-3">
        <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
          {/* Search Input */}
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search findings by title, description, selector, component or WCAG..."
              className="w-full pl-10 pr-4 py-2 text-xs rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900 text-neutral-900 dark:text-neutral-100 placeholder-neutral-400 focus:outline-none focus:ring-1 focus:ring-blue-500"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-neutral-600 dark:hover:text-neutral-200 active:scale-95 transition-all p-0.5 rounded inline-flex items-center justify-center focus:outline-none focus-visible:ring-1 focus-visible:ring-primary"
                aria-label="Clear issues search"
              >
                <X className="w-3.5 h-3.5 shrink-0" />
              </button>
            )}
          </div>

          {/* Quick Clear Filter */}
          {hasActiveFilters && (
            <button
              onClick={handleClearFilters}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-100 rounded-xl border border-neutral-200 dark:border-neutral-800 hover:bg-neutral-100 dark:hover:bg-neutral-800 active:scale-[0.975] whitespace-nowrap select-none leading-none transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1"
            >
              <X className="w-3.5 h-3.5 shrink-0" />
              <span>Reset Filters</span>
            </button>
          )}
        </div>

        {/* Filter Pills */}
        <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-neutral-100 dark:border-neutral-800/60">
          {/* Severity Pills */}
          <div className="flex items-center gap-1 mr-2">
            <span className="text-[11px] font-medium text-neutral-400 mr-1">Severity:</span>
            {(['ALL', 'CRITICAL', 'HIGH', 'MEDIUM', 'LOW'] as const).map((sev) => {
              const isSelected = selectedSeverityFilter === sev;
              return (
                <button
                  key={sev}
                  onClick={() => onSelectSeverityFilter(sev)}
                  className={cn(
                    'relative px-2.5 py-1 rounded-lg text-xs font-medium inline-flex items-center justify-center whitespace-nowrap select-none leading-none active:scale-[0.98] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1 cursor-pointer',
                    isSelected
                      ? 'text-white dark:text-neutral-900 font-semibold'
                      : 'bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-100'
                  )}
                >
                  {isSelected && (
                    <motion.div
                      layoutId="ui-audit-issues-sev-pill"
                      className="absolute inset-0 rounded-lg bg-neutral-900 dark:bg-neutral-100 shadow-xs z-0"
                      transition={{ type: 'spring', stiffness: 500, damping: 35 }}
                    />
                  )}
                  <span className="relative z-10">{sev === 'ALL' ? 'All' : sev}</span>
                </button>
              );
            })}
          </div>

          {/* Category Dropdown */}
          <div className="flex items-center gap-1.5">
            <span className="text-[11px] font-medium text-neutral-400">Category:</span>
            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="text-xs px-2.5 py-1 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900 text-neutral-700 dark:text-neutral-300 focus:outline-none"
            >
              <option value="ALL">All Categories</option>
              {availableCategories.map((c) => (
                <option key={c} value={c}>
                  {c.replace(/_/g, ' ')}
                </option>
              ))}
            </select>
          </div>

          {/* Classification Dropdown */}
          <div className="flex items-center gap-1.5">
            <span className="text-[11px] font-medium text-neutral-400">Classification:</span>
            <select
              value={selectedClassification}
              onChange={(e) => setSelectedClassification(e.target.value)}
              className="text-xs px-2.5 py-1 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900 text-neutral-700 dark:text-neutral-300 focus:outline-none"
            >
              <option value="ALL">All Classifications</option>
              <option value="CONFIRMED_ISSUE">Confirmed Issues</option>
              <option value="LIKELY_ISSUE">Likely Issues</option>
              <option value="USABILITY_RECOMMENDATION">Usability Recommendations</option>
              <option value="FALSE_POSITIVE">False Positives</option>
            </select>
          </div>

          {/* Route Dropdown */}
          <div className="flex items-center gap-1.5">
            <span className="text-[11px] font-medium text-neutral-400">Route:</span>
            <select
              value={selectedRoute}
              onChange={(e) => setSelectedRoute(e.target.value)}
              className="text-xs px-2.5 py-1 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900 text-neutral-700 dark:text-neutral-300 focus:outline-none font-mono"
            >
              <option value="ALL">All Routes</option>
              {availableRoutes.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* 2. Results Count Bar */}
      <div className="flex items-center justify-between text-xs text-neutral-500 px-1">
        <span>
          Showing <strong className="text-neutral-900 dark:text-neutral-100 font-mono">{filteredIssues.length}</strong>{' '}
          of <span className="font-mono">{issues.length}</span> actionable issues
        </span>
        <div className="flex items-center gap-3">
          {hasActiveFilters && (
            <span className="text-blue-500 text-[11px] font-medium">Filters active</span>
          )}
          {onNavigateToProposals && (
            <button
              onClick={onNavigateToProposals}
              className="inline-flex items-center gap-1 text-xs text-blue-600 dark:text-blue-400 hover:underline font-medium select-none whitespace-nowrap active:scale-[0.98] transition-transform rounded focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              <span>View Repair Proposals</span>
              <ChevronRight className="w-3.5 h-3.5 shrink-0" />
            </button>
          )}
        </div>
      </div>

      {/* 3. Issues Table */}
      {filteredIssues.length === 0 ? (
        <div className="rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#11141C] p-12 text-center space-y-3">
          <CheckCircle2 className="w-10 h-10 text-emerald-500 mx-auto" />
          <h3 className="text-base font-semibold text-neutral-900 dark:text-neutral-100">
            No Findings Match Current Criteria
          </h3>
          <p className="text-xs text-neutral-500 max-w-sm mx-auto">
            {hasActiveFilters
              ? 'Try widening your filters or clearing search criteria to inspect remaining issues.'
              : 'Zero UI anomalies or WCAG 2.2 accessibility defects detected across all tested viewports.'}
          </p>
          {hasActiveFilters && (
            <button
              onClick={handleClearFilters}
              className="px-3 py-1.5 text-xs font-medium rounded-xl bg-neutral-100 dark:bg-neutral-800 hover:bg-neutral-200 dark:hover:bg-neutral-700 text-neutral-800 dark:text-neutral-200 inline-flex items-center justify-center whitespace-nowrap select-none leading-none active:scale-[0.975] transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              Reset Filters
            </button>
          )}
        </div>
      ) : (
        <div className="rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#11141C] shadow-sm overflow-hidden">
          <TableScrollContainer ariaLabel="Actionable UI audit issues table">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-neutral-200 dark:border-neutral-800 bg-neutral-50/70 dark:bg-neutral-900/40 text-[11px] font-semibold text-neutral-500 dark:text-neutral-400 uppercase tracking-wider">
                  <th className="py-3 px-4 w-10"></th>
                  <th className="py-3 px-4 w-28">Severity</th>
                  <th className="py-3 px-4">Issue Description</th>
                  <th className="py-3 px-4 w-44">Target Component</th>
                  <th className="py-3 px-4 w-36">Route & Viewport</th>
                  <th className="py-3 px-4 w-36">WCAG Criterion</th>
                  <th className="py-3 px-4 w-28 text-right">Evidence</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-200 dark:divide-neutral-800 text-xs">
                {filteredIssues.map((issue) => {
                  const isExpanded = expandedIssueId === issue.id;
                  const primaryEvidence = issue.evidence || (issue.evidence_occurrences && issue.evidence_occurrences[0]);

                  return (
                    <React.Fragment key={issue.id}>
                      <tr
                        className={cn(
                          'hover:bg-neutral-50/50 dark:hover:bg-neutral-900/30 transition-colors cursor-pointer',
                          isExpanded && 'bg-neutral-50/70 dark:bg-neutral-900/50'
                        )}
                        onClick={() => setExpandedIssueId(isExpanded ? null : issue.id)}
                      >
                        {/* Expand Toggle */}
                        <td className="py-3.5 px-4 text-neutral-400">
                          {isExpanded ? (
                            <ChevronDown className="w-4 h-4 text-neutral-600 dark:text-neutral-300" />
                          ) : (
                            <ChevronRight className="w-4 h-4 text-neutral-400" />
                          )}
                        </td>

                        {/* Severity */}
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          {getSeverityBadge(issue.severity)}
                        </td>

                        {/* Issue Title & Scope */}
                        <td className="py-3.5 px-4">
                          <div className="font-semibold text-neutral-900 dark:text-neutral-100">
                            {issue.title}
                          </div>
                          <div className="text-[11px] text-neutral-500 line-clamp-1 mt-0.5">
                            {issue.description}
                          </div>
                          {issue.occurrence_count && issue.occurrence_count > 1 && (
                            <div className="inline-flex items-center gap-1 mt-1 text-[10px] text-blue-600 dark:text-blue-400 font-medium">
                              <Layers className="w-3 h-3" />
                              <span>{issue.occurrence_count} deduplicated occurrences</span>
                            </div>
                          )}
                        </td>

                        {/* Component */}
                        <td className="py-3.5 px-4">
                          {issue.component ? (
                            <div className="space-y-1">
                              <div className="font-mono text-xs font-medium text-neutral-800 dark:text-neutral-200">
                                {issue.component}
                              </div>
                              {getConfidenceBadge(issue.component_confidence)}
                            </div>
                          ) : (
                            <span className="text-neutral-400 text-xs italic">Unidentified</span>
                          )}
                        </td>

                        {/* Route & Viewport */}
                        <td className="py-3.5 px-4 space-y-1">
                          <div className="font-mono text-xs text-neutral-700 dark:text-neutral-300">
                            {issue.route || '/'}
                          </div>
                          <div className="text-[10px] text-neutral-400">
                            {issue.affected_viewports && issue.affected_viewports.length > 0
                              ? issue.affected_viewports.slice(0, 2).join(', ') +
                                (issue.affected_viewports.length > 2 ? ` (+${issue.affected_viewports.length - 2})` : '')
                              : 'All viewports'}
                          </div>
                        </td>

                        {/* WCAG Criterion */}
                        <td className="py-3.5 px-4">
                          {issue.wcag_criterion ? (
                            <div className="space-y-0.5">
                              <span className="inline-block px-1.5 py-0.5 rounded text-[10px] font-mono font-semibold bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300">
                                {issue.wcag_criterion}
                              </span>
                              {issue.wcag_level && (
                                <span className="text-[10px] text-neutral-400 block">
                                  Level {issue.wcag_level}
                                </span>
                              )}
                            </div>
                          ) : (
                            <span className="text-neutral-400 text-xs italic">—</span>
                          )}
                        </td>

                        {/* Actions */}
                        <td className="py-3.5 px-4 text-right whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                          {primaryEvidence ? (
                            <button
                              onClick={() => onInspectEvidence(primaryEvidence, issue.title, issue.severity)}
                              className="inline-flex items-center justify-center gap-1.5 px-2.5 py-1 rounded-xl text-xs font-medium text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/40 hover:bg-blue-100 dark:hover:bg-blue-900/50 border border-blue-200 dark:border-blue-900/60 whitespace-nowrap select-none leading-none active:scale-[0.975] transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1"
                              title="Inspect DOM snippet, selector & visual capture"
                            >
                              <Eye className="w-3.5 h-3.5 shrink-0" />
                              <span>Evidence</span>
                            </button>
                          ) : (
                            <span className="text-neutral-400 text-xs">—</span>
                          )}
                        </td>
                      </tr>

                      {/* Expandable Technical Deep-Dive Details */}
                      {isExpanded && (
                        <tr className="bg-neutral-50/80 dark:bg-neutral-900/60 border-b border-neutral-200 dark:border-neutral-800">
                          <td colSpan={7} className="p-5 space-y-4">
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                              {/* Left Column: Failure Summary & Selector */}
                              <div className="space-y-3">
                                <div>
                                  <h4 className="text-xs font-semibold text-neutral-700 dark:text-neutral-300 uppercase tracking-wider mb-1">
                                    Failure Details
                                  </h4>
                                  <p className="text-xs text-neutral-600 dark:text-neutral-400 bg-white dark:bg-[#11141C] p-3 rounded-xl border border-neutral-200 dark:border-neutral-800">
                                    {issue.evidence?.failure_summary || issue.description}
                                  </p>
                                </div>

                                {issue.selector && (
                                  <div>
                                    <div className="flex items-center justify-between mb-1">
                                      <h4 className="text-xs font-semibold text-neutral-700 dark:text-neutral-300 uppercase tracking-wider">
                                        DOM Selector
                                      </h4>
                                      <button
                                        onClick={() => handleCopySelector(issue.id, issue.selector!)}
                                        className="inline-flex items-center justify-center gap-1 text-[11px] text-neutral-500 hover:text-neutral-800 dark:hover:text-neutral-200 whitespace-nowrap select-none leading-none active:scale-95 transition-all rounded p-0.5 focus:outline-none focus-visible:ring-1 focus-visible:ring-primary"
                                        aria-label="Copy selector"
                                      >
                                        {copiedSelectorId === issue.id ? (
                                          <>
                                            <Check className="w-3 h-3 text-emerald-500 shrink-0" />
                                            <span className="text-emerald-500">Copied</span>
                                          </>
                                        ) : (
                                          <>
                                            <Copy className="w-3 h-3 shrink-0" />
                                            <span>Copy Selector</span>
                                          </>
                                        )}
                                      </button>
                                    </div>
                                    <pre className="font-mono text-xs bg-neutral-900 text-neutral-200 p-2.5 rounded-xl overflow-x-auto">
                                      {issue.selector}
                                    </pre>
                                  </div>
                                )}
                              </div>

                              {/* Right Column: Remediation Recommendation & Occurrences */}
                              <div className="space-y-3">
                                {issue.remediation && (
                                  <div>
                                    <h4 className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 uppercase tracking-wider mb-1 flex items-center gap-1.5">
                                      <Sparkles className="w-3.5 h-3.5" />
                                      Remediation Recommendation
                                    </h4>
                                    <div className="text-xs text-neutral-700 dark:text-neutral-300 bg-emerald-500/5 border border-emerald-500/20 p-3 rounded-xl space-y-1">
                                      <p>{issue.remediation}</p>
                                    </div>
                                  </div>
                                )}

                                {/* Affected Scope Breakdown */}
                                <div>
                                  <h4 className="text-xs font-semibold text-neutral-700 dark:text-neutral-300 uppercase tracking-wider mb-1.5">
                                    Affected Environments & Routes
                                  </h4>
                                  <div className="flex flex-wrap gap-1.5 text-xs">
                                    {issue.affected_routes && issue.affected_routes.length > 0 ? (
                                      issue.affected_routes.map((r) => (
                                        <span
                                          key={r}
                                          className="font-mono text-[11px] px-2 py-0.5 rounded-lg bg-white dark:bg-[#11141C] border border-neutral-200 dark:border-neutral-800 text-neutral-700 dark:text-neutral-300"
                                        >
                                          {r}
                                        </span>
                                      ))
                                    ) : (
                                      <span className="font-mono text-[11px] px-2 py-0.5 rounded-lg bg-white dark:bg-[#11141C] border border-neutral-200 dark:border-neutral-800 text-neutral-700 dark:text-neutral-300">
                                        {issue.route}
                                      </span>
                                    )}
                                  </div>

                                  {issue.affected_themes && issue.affected_themes.length > 0 && (
                                    <div className="flex items-center gap-2 mt-2">
                                      <span className="text-[11px] text-neutral-400">Themes:</span>
                                      {issue.affected_themes.map((th) => (
                                        <span
                                          key={th}
                                          className="inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded-md bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-400"
                                        >
                                          {th === 'dark' ? <Moon className="w-3 h-3" /> : <Sun className="w-3 h-3" />}
                                          {th}
                                        </span>
                                      ))}
                                    </div>
                                  )}
                                </div>
                              </div>
                            </div>

                            {/* Occurrence Evidence Switcher if multi-occurrence */}
                            {issue.evidence_occurrences && issue.evidence_occurrences.length > 1 && (
                              <div className="pt-2 border-t border-neutral-200 dark:border-neutral-800 flex items-center justify-between">
                                <span className="text-xs text-neutral-500">
                                  Captured {issue.evidence_occurrences.length} evidence snapshots across distinct viewport/theme matrices.
                                </span>
                                <div className="flex gap-2">
                                  {issue.evidence_occurrences.slice(0, 3).map((ev, idx) => (
                                    <button
                                      key={idx}
                                      onClick={() => onInspectEvidence(ev, `${issue.title} (${ev.viewport || 'Viewport ' + (idx + 1)})`, issue.severity)}
                                      className="text-xs px-2.5 py-1 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#11141C] text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 inline-flex items-center justify-center whitespace-nowrap select-none leading-none active:scale-[0.975] transition-all font-mono focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                                    >
                                      {ev.viewport || `Occurrence ${idx + 1}`}
                                    </button>
                                  ))}
                                </div>
                              </div>
                            )}
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>
          </TableScrollContainer>
        </div>
      )}
    </div>
  );
};
