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
} from '../icons';
import { AuditIssue, AuditSeverity, AuditEvidence } from '../../types/audit';
import { TableScrollContainer } from '../common/TableScrollContainer';
import { AnimatedSelect } from '../common/AnimatedSelect';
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
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-mono font-semibold bg-[#790B13]/12 text-[#790B13] dark:bg-[#F2455A]/20 dark:text-[#FF8A98] border border-[#790B13]/25 dark:border-[#F2455A]/35">
            <AlertOctagon className="w-3 h-3" />
            CRITICAL
          </span>
        );
      case 'HIGH':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-mono font-semibold bg-orange-700/12 text-orange-800 dark:bg-orange-500/18 dark:text-orange-300 border border-orange-700/25 dark:border-orange-400/30">
            <AlertTriangle className="w-3 h-3" />
            HIGH
          </span>
        );
      case 'MEDIUM':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-mono font-semibold bg-amber-700/12 text-amber-800 dark:bg-[#F5B73B]/18 dark:text-[#F5B73B] border border-amber-700/25 dark:border-[#F5B73B]/30">
            <Info className="w-3 h-3" />
            MEDIUM
          </span>
        );
      case 'LOW':
      case 'INFORMATIONAL':
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-mono font-semibold bg-sky-700/12 text-sky-800 dark:bg-sky-500/18 dark:text-sky-300 border border-sky-700/25 dark:border-sky-400/30">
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
          <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[#4A111A]/10 text-[#4A111A] dark:text-[#FFF0DC] border border-[#4A111A]/20">
            CONFIRMED
          </span>
        );
      case 'INFERRED':
        return (
          <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[#4A111A]/10 text-[#4A111A] dark:text-[#FFF0DC] border border-[#4A111A]/20">
            INFERRED
          </span>
        );
      default:
        return (
          <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[#FFF0DC] dark:bg-[#171416] text-[#4A111A]/80 dark:text-[#FFF0DC]/70 border border-[#4A111A]/25 dark:border-[#4A111A]/50">
            UNCERTAIN
          </span>
        );
    }
  };

  return (
    <div className="space-y-4">
      {/* 1. Filter Bar */}
      <div className="p-4 rounded-2xl border border-[#4A111A]/25 dark:border-[#4A111A]/50 bg-[#FFF0DC] dark:bg-[#171416] shadow-sm space-y-3">
        <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
          {/* Search Input */}
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#4A111A]/60 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search findings by title, description, selector, component or WCAG..."
              className="w-full pl-10 pr-4 py-2 text-xs rounded-xl border border-[#4A111A]/25 dark:border-[#4A111A]/50 bg-[#FFF0DC] dark:bg-[#171416] text-[#0B090A] dark:text-[#FFF0DC] placeholder-neutral-400 focus:outline-none focus:ring-1 focus:ring-[#4A111A]/25"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[#4A111A]/60 hover:text-[#4A111A]/80 dark:hover:text-[#FFF0DC] active:scale-95 transition-all p-0.5 rounded inline-flex items-center justify-center focus:outline-none focus-visible:ring-1 focus-visible:ring-primary"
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
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-[#4A111A]/80 dark:text-[#FFF0DC]/70 hover:text-[#0B090A] dark:hover:text-[#FFF0DC] rounded-xl border border-[#4A111A]/25 dark:border-[#4A111A]/50 hover:bg-[#FFF0DC] dark:hover:bg-[#171416] active:scale-[0.975] whitespace-nowrap select-none leading-none transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1"
            >
              <X className="w-3.5 h-3.5 shrink-0" />
              <span>Reset Filters</span>
            </button>
          )}
        </div>

        {/* Filter Pills */}
        <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-[#4A111A]/25 dark:border-[#4A111A]/50/60">
          {/* Severity Pills */}
          <div className="flex items-center gap-1 mr-2">
            <span className="text-[11px] font-medium text-[#4A111A]/60 mr-1">Severity:</span>
            {(['ALL', 'CRITICAL', 'HIGH', 'MEDIUM', 'LOW'] as const).map((sev) => {
              const isSelected = selectedSeverityFilter === sev;
              return (
                <button
                  key={sev}
                  onClick={() => onSelectSeverityFilter(sev)}
                  className={cn(
                    'relative px-2.5 py-1 rounded-lg text-xs font-medium inline-flex items-center justify-center whitespace-nowrap select-none leading-none active:scale-[0.98] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1 cursor-pointer',
                    isSelected
                      ? 'text-[#FFF0DC] dark:text-[#FFF0DC]/50 font-semibold'
                      : 'bg-[#FFF0DC] dark:bg-[#171416] text-[#4A111A]/80 dark:text-[#FFF0DC]/70 hover:text-[#0B090A] dark:hover:text-[#FFF0DC]'
                  )}
                >
                  {isSelected && (
                    <motion.div
                      layoutId="ui-audit-issues-sev-pill"
                      className="absolute inset-0 rounded-lg bg-[#0B090A] dark:bg-[#FFF0DC] shadow-xs z-0"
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
            <span className="text-[11px] font-medium text-muted-foreground font-mono">Category:</span>
            <AnimatedSelect
              value={selectedCategory}
              onChange={setSelectedCategory}
              size="sm"
              aria-label="Filter by category"
              options={[
                { value: 'ALL', label: 'All Categories' },
                ...availableCategories.map((c) => ({ value: c, label: c.replace(/_/g, ' ') })),
              ]}
            />
          </div>

          {/* Classification Dropdown */}
          <div className="flex items-center gap-1.5">
            <span className="text-[11px] font-medium text-muted-foreground font-mono">Classification:</span>
            <AnimatedSelect
              value={selectedClassification}
              onChange={setSelectedClassification}
              size="sm"
              aria-label="Filter by classification"
              options={[
                { value: 'ALL', label: 'All Classifications' },
                { value: 'CONFIRMED_ISSUE', label: 'Confirmed Issues' },
                { value: 'LIKELY_ISSUE', label: 'Likely Issues' },
                { value: 'USABILITY_RECOMMENDATION', label: 'Usability Recommendations' },
                { value: 'FALSE_POSITIVE', label: 'False Positives' },
              ]}
            />
          </div>

          {/* Route Dropdown */}
          <div className="flex items-center gap-1.5">
            <span className="text-[11px] font-medium text-muted-foreground font-mono">Route:</span>
            <AnimatedSelect
              value={selectedRoute}
              onChange={setSelectedRoute}
              size="sm"
              aria-label="Filter by route"
              options={[
                { value: 'ALL', label: 'All Routes' },
                ...availableRoutes.map((r) => ({ value: r, label: r })),
              ]}
            />
          </div>
        </div>
      </div>

      {/* 2. Results Count Bar */}
      <div className="flex items-center justify-between text-xs text-[#4A111A]/80 px-1">
        <span>
          Showing <strong className="text-[#0B090A] dark:text-[#FFF0DC] font-mono">{filteredIssues.length}</strong>{' '}
          of <span className="font-mono">{issues.length}</span> actionable issues
        </span>
        <div className="flex items-center gap-3">
          {hasActiveFilters && (
            <span className="text-[#4A111A] text-[11px] font-medium">Filters active</span>
          )}
          {onNavigateToProposals && (
            <button
              onClick={onNavigateToProposals}
              className="inline-flex items-center gap-1 text-xs text-[#4A111A] dark:text-[#FFF0DC] hover:underline font-medium select-none whitespace-nowrap active:scale-[0.98] transition-transform rounded focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              <span>View Repair Proposals</span>
              <ChevronRight className="w-3.5 h-3.5 shrink-0" />
            </button>
          )}
        </div>
      </div>

      {/* 3. Issues Table */}
      {filteredIssues.length === 0 ? (
        <div className="rounded-2xl border border-[#4A111A]/25 dark:border-[#4A111A]/50 bg-[#FFF0DC] dark:bg-[#171416] p-12 text-center space-y-3">
          <CheckCircle2 className="w-10 h-10 text-[#4A111A] mx-auto" />
          <h3 className="text-base font-semibold text-[#0B090A] dark:text-[#FFF0DC]">
            No Findings Match Current Criteria
          </h3>
          <p className="text-xs text-[#4A111A]/80 max-w-sm mx-auto">
            {hasActiveFilters
              ? 'Try widening your filters or clearing search criteria to inspect remaining issues.'
              : 'Zero UI anomalies or WCAG 2.2 accessibility defects detected across all tested viewports.'}
          </p>
          {hasActiveFilters && (
            <button
              onClick={handleClearFilters}
              className="px-3 py-1.5 text-xs font-medium rounded-xl bg-[#FFF0DC] dark:bg-[#171416] hover:bg-[#4A111A]/15 dark:hover:bg-[#171416] text-[#171416] dark:text-[#FFF0DC] inline-flex items-center justify-center whitespace-nowrap select-none leading-none active:scale-[0.975] transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              Reset Filters
            </button>
          )}
        </div>
      ) : (
        <div className="rounded-2xl border border-[#4A111A]/25 dark:border-[#4A111A]/50 bg-[#FFF0DC] dark:bg-[#171416] shadow-sm overflow-hidden">
          <TableScrollContainer ariaLabel="Actionable UI audit issues table">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#4A111A]/25 dark:border-[#4A111A]/50 bg-[#FFF0DC]/70 dark:bg-[#171416]/40 text-[11px] font-semibold text-[#4A111A]/80 dark:text-[#FFF0DC]/70 uppercase tracking-wider">
                  <th className="py-3 px-4 w-10"></th>
                  <th className="py-3 px-4 w-28">Severity</th>
                  <th className="py-3 px-4">Issue Description</th>
                  <th className="py-3 px-4 w-44">Target Component</th>
                  <th className="py-3 px-4 w-36">Route & Viewport</th>
                  <th className="py-3 px-4 w-36">WCAG Criterion</th>
                  <th className="py-3 px-4 w-28 text-right">Evidence</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#4A111A]/25 dark:divide-[#4A111A]/40 text-xs">
                {filteredIssues.map((issue) => {
                  const isExpanded = expandedIssueId === issue.id;
                  const primaryEvidence = issue.evidence || (issue.evidence_occurrences && issue.evidence_occurrences[0]);

                  return (
                    <React.Fragment key={issue.id}>
                      <tr
                        className={cn(
                          'hover:bg-[#FFF0DC]/50 dark:hover:bg-[#0B090A]/30 transition-colors cursor-pointer',
                          isExpanded && 'bg-[#FFF0DC]/70 dark:bg-[#171416]/50'
                        )}
                        onClick={() => setExpandedIssueId(isExpanded ? null : issue.id)}
                      >
                        {/* Expand Toggle */}
                        <td className="py-3.5 px-4 text-[#4A111A]/60">
                          {isExpanded ? (
                            <ChevronDown className="w-4 h-4 text-[#4A111A]/80 dark:text-[#FFF0DC]/70" />
                          ) : (
                            <ChevronRight className="w-4 h-4 text-[#4A111A]/60" />
                          )}
                        </td>

                        {/* Severity */}
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          {getSeverityBadge(issue.severity)}
                        </td>

                        {/* Issue Title & Scope */}
                        <td className="py-3.5 px-4">
                          <div className="font-semibold text-[#0B090A] dark:text-[#FFF0DC]">
                            {issue.title}
                          </div>
                          <div className="text-[11px] text-[#4A111A]/80 line-clamp-1 mt-0.5">
                            {issue.description}
                          </div>
                          {issue.occurrence_count && issue.occurrence_count > 1 && (
                            <div className="inline-flex items-center gap-1 mt-1 text-[10px] text-[#4A111A] dark:text-[#FFF0DC] font-medium">
                              <Layers className="w-3 h-3" />
                              <span>{issue.occurrence_count} deduplicated occurrences</span>
                            </div>
                          )}
                        </td>

                        {/* Component */}
                        <td className="py-3.5 px-4">
                          {issue.component ? (
                            <div className="space-y-1">
                              <div className="font-mono text-xs font-medium text-[#171416] dark:text-[#FFF0DC]">
                                {issue.component}
                              </div>
                              {getConfidenceBadge(issue.component_confidence)}
                            </div>
                          ) : (
                            <span className="text-[#4A111A]/60 text-xs italic">Unidentified</span>
                          )}
                        </td>

                        {/* Route & Viewport */}
                        <td className="py-3.5 px-4 space-y-1">
                          <div className="font-mono text-xs text-[#171416] dark:text-[#FFF0DC]/70">
                            {issue.route || '/'}
                          </div>
                          <div className="text-[10px] text-[#4A111A]/60">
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
                              <span className="inline-block px-1.5 py-0.5 rounded text-[10px] font-mono font-semibold bg-[#FFF0DC] dark:bg-[#171416] text-[#171416] dark:text-[#FFF0DC]/70">
                                {issue.wcag_criterion}
                              </span>
                              {issue.wcag_level && (
                                <span className="text-[10px] text-[#4A111A]/60 block">
                                  Level {issue.wcag_level}
                                </span>
                              )}
                            </div>
                          ) : (
                            <span className="text-[#4A111A]/60 text-xs italic">—</span>
                          )}
                        </td>

                        {/* Actions */}
                        <td className="py-3.5 px-4 text-right whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                          {primaryEvidence ? (
                            <button
                              onClick={() => onInspectEvidence(primaryEvidence, issue.title, issue.severity)}
                              className="inline-flex items-center justify-center gap-1.5 px-2.5 py-1 rounded-xl text-xs font-medium text-[#4A111A] dark:text-[#FFF0DC] bg-[#FFF0DC] dark:bg-[#2B090E]/40 hover:bg-[#FFF0DC] dark:hover:bg-[#2B090E]/50 border border-[#4A111A]/25 dark:border-[#4A111A]/60 whitespace-nowrap select-none leading-none active:scale-[0.975] transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1"
                              title="Inspect DOM snippet, selector & visual capture"
                            >
                              <Eye className="w-3.5 h-3.5 shrink-0" />
                              <span>Evidence</span>
                            </button>
                          ) : (
                            <span className="text-[#4A111A]/60 text-xs">—</span>
                          )}
                        </td>
                      </tr>

                      {/* Expandable Technical Deep-Dive Details */}
                      {isExpanded && (
                        <tr className="bg-[#FFF0DC]/80 dark:bg-[#171416]/60 border-b border-[#4A111A]/25 dark:border-[#4A111A]/50">
                          <td colSpan={7} className="p-5 space-y-4">
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                              {/* Left Column: Failure Summary & Selector */}
                              <div className="space-y-3">
                                <div>
                                  <h4 className="text-xs font-semibold text-[#171416] dark:text-[#FFF0DC]/70 uppercase tracking-wider mb-1">
                                    Failure Details
                                  </h4>
                                  <p className="text-xs text-[#4A111A]/80 dark:text-[#FFF0DC]/70 bg-[#FFF0DC] dark:bg-[#171416] p-3 rounded-xl border border-[#4A111A]/25 dark:border-[#4A111A]/50">
                                    {issue.evidence?.failure_summary || issue.description}
                                  </p>
                                </div>

                                {issue.selector && (
                                  <div>
                                    <div className="flex items-center justify-between mb-1">
                                      <h4 className="text-xs font-semibold text-[#171416] dark:text-[#FFF0DC]/70 uppercase tracking-wider">
                                        DOM Selector
                                      </h4>
                                      <button
                                        onClick={() => handleCopySelector(issue.id, issue.selector!)}
                                        className="inline-flex items-center justify-center gap-1 text-[11px] text-[#4A111A]/80 hover:text-[#171416] dark:hover:text-[#FFF0DC] whitespace-nowrap select-none leading-none active:scale-95 transition-all rounded p-0.5 focus:outline-none focus-visible:ring-1 focus-visible:ring-primary"
                                        aria-label="Copy selector"
                                      >
                                        {copiedSelectorId === issue.id ? (
                                          <>
                                            <Check className="w-3 h-3 text-[#4A111A] shrink-0" />
                                            <span className="text-[#4A111A]">Copied</span>
                                          </>
                                        ) : (
                                          <>
                                            <Copy className="w-3 h-3 shrink-0" />
                                            <span>Copy Selector</span>
                                          </>
                                        )}
                                      </button>
                                    </div>
                                    <pre className="font-mono text-xs bg-[#0B090A] text-[#FFF0DC] p-2.5 rounded-xl overflow-x-auto">
                                      {issue.selector}
                                    </pre>
                                  </div>
                                )}
                              </div>

                              {/* Right Column: Remediation Recommendation & Occurrences */}
                              <div className="space-y-3">
                                {issue.remediation && (
                                  <div>
                                    <h4 className="text-xs font-semibold text-[#4A111A] dark:text-[#FFF0DC] uppercase tracking-wider mb-1 flex items-center gap-1.5">
                                      <Sparkles className="w-3.5 h-3.5" />
                                      Remediation Recommendation
                                    </h4>
                                    <div className="text-xs text-[#171416] dark:text-[#FFF0DC]/70 bg-[#4A111A]/5 border border-[#4A111A]/20 p-3 rounded-xl space-y-1">
                                      <p>{issue.remediation}</p>
                                    </div>
                                  </div>
                                )}

                                {/* Affected Scope Breakdown */}
                                <div>
                                  <h4 className="text-xs font-semibold text-[#171416] dark:text-[#FFF0DC]/70 uppercase tracking-wider mb-1.5">
                                    Affected Environments & Routes
                                  </h4>
                                  <div className="flex flex-wrap gap-1.5 text-xs">
                                    {issue.affected_routes && issue.affected_routes.length > 0 ? (
                                      issue.affected_routes.map((r) => (
                                        <span
                                          key={r}
                                          className="font-mono text-[11px] px-2 py-0.5 rounded-lg bg-[#FFF0DC] dark:bg-[#171416] border border-[#4A111A]/25 dark:border-[#4A111A]/50 text-[#171416] dark:text-[#FFF0DC]/70"
                                        >
                                          {r}
                                        </span>
                                      ))
                                    ) : (
                                      <span className="font-mono text-[11px] px-2 py-0.5 rounded-lg bg-[#FFF0DC] dark:bg-[#171416] border border-[#4A111A]/25 dark:border-[#4A111A]/50 text-[#171416] dark:text-[#FFF0DC]/70">
                                        {issue.route}
                                      </span>
                                    )}
                                  </div>

                                  {issue.affected_themes && issue.affected_themes.length > 0 && (
                                    <div className="flex items-center gap-2 mt-2">
                                      <span className="text-[11px] text-[#4A111A]/60">Themes:</span>
                                      {issue.affected_themes.map((th) => (
                                        <span
                                          key={th}
                                          className="inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded-md bg-[#FFF0DC] dark:bg-[#171416] text-[#4A111A]/80 dark:text-[#FFF0DC]/70"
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
                              <div className="pt-2 border-t border-[#4A111A]/25 dark:border-[#4A111A]/50 flex items-center justify-between">
                                <span className="text-xs text-[#4A111A]/80">
                                  Captured {issue.evidence_occurrences.length} evidence snapshots across distinct viewport/theme matrices.
                                </span>
                                <div className="flex gap-2">
                                  {issue.evidence_occurrences.slice(0, 3).map((ev, idx) => (
                                    <button
                                      key={idx}
                                      onClick={() => onInspectEvidence(ev, `${issue.title} (${ev.viewport || 'Viewport ' + (idx + 1)})`, issue.severity)}
                                      className="text-xs px-2.5 py-1 rounded-lg border border-[#4A111A]/25 dark:border-[#4A111A]/50 bg-[#FFF0DC] dark:bg-[#171416] text-[#171416] dark:text-[#FFF0DC]/70 hover:bg-[#FFF0DC] dark:hover:bg-[#171416] inline-flex items-center justify-center whitespace-nowrap select-none leading-none active:scale-[0.975] transition-all font-mono focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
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
