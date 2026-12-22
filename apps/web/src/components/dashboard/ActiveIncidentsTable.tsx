import React, { useState } from 'react';
import { motion } from 'motion/react';
import { ShieldAlert, ArrowRight } from '../icons';
import { IIncident } from '../../types/incident';
import { SPRINGS, useReducedMotionPreference } from '../../lib/motion';
import { cn } from '../../lib/utils';
import { TableScrollContainer } from '../common/TableScrollContainer';

interface ActiveIncidentsTableProps {
  incidents: IIncident[];
  onInvestigateIncident?: (incident: IIncident) => void;
  onNavigateIncidents?: () => void;
  className?: string;
}

export const ActiveIncidentsTable: React.FC<ActiveIncidentsTableProps> = ({
  incidents,
  onInvestigateIncident,
  onNavigateIncidents,
  className,
}) => {
  const [filter, setFilter] = useState<'ALL' | 'OPEN' | 'INVESTIGATING' | 'CONTAINED'>('ALL');
  const isReduced = useReducedMotionPreference();

  const filteredIncidents = incidents.filter((inc) => {
    if (filter === 'ALL') return true;
    return inc.status === filter;
  });

  const getPriorityBadge = (priority: string) => {
    switch (priority) {
      case 'P1':
        return 'bg-[#790B13] text-[#FFF0DC] font-bold';
      case 'P2':
        return 'bg-[#4A111A] text-[#FFF0DC] font-bold';
      case 'P3':
        return 'bg-[#2B090E]/15 text-[#2B090E] dark:bg-[#2B090E] dark:text-[#FFF0DC]/90 font-medium';
      case 'P4':
        return 'bg-[#171416]/10 text-[#171416] dark:bg-[#FFF0DC]/10 dark:text-[#FFF0DC]/75 font-medium';
      default:
        return 'bg-muted text-muted-foreground';
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'INVESTIGATING':
        return 'bg-[#4A111A]/15 text-[#4A111A] dark:bg-[#4A111A]/60 dark:text-[#FFF0DC]';
      case 'OPEN':
      case 'NEW':
        return 'bg-[#790B13]/15 text-[#790B13] dark:bg-[#790B13]/45 dark:text-[#FFF0DC]';
      case 'CONTAINED':
        return 'bg-[#2B090E]/12 text-[#2B090E] dark:bg-[#2B090E] dark:text-[#FFF0DC]/85';
      case 'RESOLVED':
      case 'CLOSED':
        return 'bg-[#171416]/10 text-[#171416] dark:bg-[#FFF0DC]/12 dark:text-[#FFF0DC]';
      default:
        return 'bg-muted text-muted-foreground';
    }
  };

  const formatRelativeTime = (timestamp: string) => {
    const diffSec = Math.floor((Date.now() - new Date(timestamp).getTime()) / 1000);
    if (diffSec < 60) return 'Just now';
    if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
    if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
    return `${Math.floor(diffSec / 86400)}d ago`;
  };

  return (
    <div className={cn('soc-card space-y-4', className)}>
      {/* Header Row: Title & Filter Tabs & View All Button */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[var(--line)] pb-3.5">
        <div>
          <h3 className="text-[14px] sm:text-[15px] font-semibold text-foreground tracking-[-0.015em] flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 text-[#790B13] dark:text-[#FFF0DC]" strokeWidth={1.75} />
            <span>Active Incidents &amp; Triage Queue</span>
          </h3>
          <p className="text-[12px] text-[#4A111A]/70 dark:text-[#FFF0DC]/55 mt-0.5">
            Real-time containment posture and analyst assignments
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0 self-start sm:self-auto">
          {/* Status Filter Tabs — nested radius 10px outer / 2px pad / 8px inner */}
          <div
            role="tablist"
            aria-label="Filter active incidents by status"
            className="relative flex items-center p-0.5 rounded-[10px] border border-[#4A111A]/12 dark:border-[#FFF0DC]/10 bg-[#4A111A]/[0.04] dark:bg-[#0B090A]/70 text-xs"
          >
            {(['ALL', 'OPEN', 'INVESTIGATING', 'CONTAINED'] as const).map((tab) => {
              const isActive = filter === tab;
              return (
                <button
                  key={tab}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => setFilter(tab)}
                  className={cn(
                    'relative h-7 px-2.5 rounded-[8px] text-[11.5px] font-medium whitespace-nowrap select-none leading-none inline-flex items-center justify-center transition-colors duration-150 cursor-pointer active:scale-[0.98] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#790B13] dark:focus-visible:ring-[#FFF0DC]',
                    isActive
                      ? 'text-[#FFF0DC] dark:text-[#0B090A] font-semibold'
                      : 'text-[#4A111A]/70 dark:text-[#FFF0DC]/60 hover:text-[#171416] dark:hover:text-[#FFF0DC]'
                  )}
                >
                  {isActive && (
                    <motion.span
                      layoutId={isReduced ? undefined : 'dashboard-incidents-filter-pill'}
                      transition={SPRINGS.tab}
                      className="absolute inset-0 rounded-[8px] bg-[#790B13] dark:bg-[#FFF0DC] z-0"
                      aria-hidden="true"
                    />
                  )}
                  <span className="relative z-10">
                    {tab === 'ALL' ? 'All' : tab.charAt(0) + tab.slice(1).toLowerCase()}
                  </span>
                </button>
              );
            })}
          </div>

          {onNavigateIncidents && (
            <motion.button
              type="button"
              whileTap={{ scale: 0.97 }}
              onClick={onNavigateIncidents}
              className="group h-8 px-3 rounded-[8px] border border-[#4A111A]/14 dark:border-[#FFF0DC]/12 bg-[#FFF0DC] dark:bg-[#0B090A] hover:bg-[#4A111A]/[0.06] dark:hover:bg-[#FFF0DC]/[0.08] text-xs font-medium text-foreground inline-flex items-center justify-center gap-1.5 whitespace-nowrap select-none transition-[background-color,border-color,color] duration-150 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#790B13] dark:focus-visible:ring-[#FFF0DC]"
            >
              <span className="leading-none">Incidents</span>
              <ArrowRight className="h-3.5 w-3.5 shrink-0 text-[#4A111A]/65 dark:text-[#FFF0DC]/55 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-[#790B13] dark:group-hover:text-[#FFF0DC]" strokeWidth={1.75} />
            </motion.button>
          )}
        </div>
      </div>

      {/* Incidents Table (Full Width) */}
      <TableScrollContainer
        ariaLabel="Active incidents table"
        className="border-t border-[#FFF0DC] dark:border-[#2B090E]"
      >
        <table className="w-full text-left text-xs border-collapse min-w-[700px]">
          <thead>
            <tr className="border-b border-[#FFF0DC] dark:border-[#2B090E] bg-[#FFF0DC]/60 dark:bg-[#171416]/60 text-xs font-semibold text-[#4A111A] dark:text-[#FFF0DC]">
              <th className="py-3 px-5 font-mono font-semibold">ID</th>
              <th className="py-3 px-5 font-mono font-semibold">Incident Title</th>
              <th className="py-3 px-5 font-mono font-semibold">Priority</th>
              <th className="py-3 px-5 font-mono font-semibold">Status</th>
              <th className="py-3 px-5 font-mono font-semibold">Assigned To</th>
              <th className="py-3 px-5 font-mono font-semibold">Updated</th>
              <th className="py-3 px-5 font-mono font-semibold text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#FFF0DC] dark:divide-[#2B090E]">
            {filteredIncidents.map((inc) => {
              const assignedName =
                typeof inc.assigned_to === 'object' && inc.assigned_to
                  ? (inc.assigned_to as any).full_name ||
                  (inc.assigned_to.profile
                    ? `${inc.assigned_to.profile.first_name || ''} ${inc.assigned_to.profile.last_name || ''}`.trim() || inc.assigned_to.username
                    : inc.assigned_to.username)
                  : typeof inc.assigned_to === 'string'
                    ? inc.assigned_to
                    : 'Unassigned';

              const initial = assignedName.charAt(0).toUpperCase();

              return (
                <tr
                  key={inc._id || inc.incident_id}
                  onClick={() => onInvestigateIncident?.(inc)}
                  className="cursor-pointer transition-colors hover:bg-[#FFF0DC]/80 dark:hover:bg-[#171416]/70 group"
                >
                  {/* ID */}
                  <td className="py-3.5 px-5 font-mono font-semibold text-[#790B13] dark:text-[#FFF0DC] whitespace-nowrap tabular-nums">
                    {inc.incident_id}
                  </td>

                  {/* Title & Metadata */}
                  <td className="py-3.5 px-5 max-w-[280px]">
                    <div className="font-medium text-[#171416] dark:text-[#FFF0DC] group-hover:text-[#790B13] dark:group-hover:text-[#FFF0DC] transition-colors truncate">
                      {inc.title}
                    </div>
                    {inc.affected_endpoints && inc.affected_endpoints.length > 0 && (
                      <div className="font-mono text-[11px] text-[#4A111A] dark:text-[#FFF0DC]/70 truncate mt-0.5">
                        Host: {inc.affected_endpoints.map((ep: any) => typeof ep === 'object' ? ep.hostname : ep).join(', ')}
                      </div>
                    )}
                  </td>

                  {/* Priority Pill */}
                  <td className="py-3.5 px-5 whitespace-nowrap">
                    <span
                      className={cn(
                        'inline-flex items-center px-2.5 py-0.5 rounded-md font-mono text-[11px] font-semibold',
                        getPriorityBadge(inc.priority || 'P2')
                      )}
                    >
                      {inc.priority || 'P2'}
                    </span>
                  </td>

                  {/* Status Badge */}
                  <td className="py-3.5 px-5 whitespace-nowrap">
                    <span
                      className={cn(
                        'inline-flex items-center px-2.5 py-0.5 rounded-md font-mono text-[11px] font-semibold',
                        getStatusBadge(inc.status)
                      )}
                    >
                      {inc.status}
                    </span>
                  </td>

                  {/* Assigned To */}
                  <td className="py-3.5 px-5 whitespace-nowrap">
                    <div className="flex items-center gap-2">
                      <div className="w-5 h-5 rounded-md bg-[rgba(74,17,26,0.08)] dark:bg-[#2B090E] flex items-center justify-center text-[10px] font-mono font-semibold text-[#171416] dark:text-[#FFF0DC] shrink-0">
                        {initial}
                      </div>
                      <span className="truncate max-w-[140px] text-[#171416] dark:text-[#FFF0DC]/90 text-xs">
                        {assignedName}
                      </span>
                    </div>
                  </td>

                  {/* Updated Time */}
                  <td className="py-3.5 px-5 whitespace-nowrap font-mono text-[#4A111A] dark:text-[#FFF0DC]/70 text-[11px] tabular-nums">
                    {formatRelativeTime(inc.updated_at || inc.created_at)}
                  </td>

                  {/* Actions */}
                  <td className="py-3.5 px-5 text-right whitespace-nowrap">
                    <motion.button
                      type="button"
                      whileTap={{ scale: 0.97 }}
                      onClick={(e) => {
                        e.stopPropagation();
                        onInvestigateIncident?.(inc);
                      }}
                      className="rounded-lg bg-[rgba(74,17,26,0.06)] dark:bg-[rgba(121,11,19,0.26)] px-3 py-1.5 text-[11px] font-mono font-semibold text-[#171416] dark:text-[#FFF0DC] hover:bg-[#790B13] hover:text-[#FFF0DC] dark:hover:bg-[#FFF0DC] dark:hover:text-[#0B090A] inline-flex items-center justify-center whitespace-nowrap select-none leading-none transition-colors duration-150 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#790B13] dark:focus-visible:ring-[#FFF0DC]"
                    >
                      Investigate
                    </motion.button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </TableScrollContainer>
    </div>
  );
};
