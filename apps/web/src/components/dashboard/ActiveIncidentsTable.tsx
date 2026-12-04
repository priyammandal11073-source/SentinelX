import React, { useState } from 'react';
import { motion } from 'motion/react';
import { ShieldAlert, ArrowRight } from 'lucide-react';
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
        return 'bg-[#FF4545]/10 text-[#FF4545] border-[var(--line)] font-bold';
      case 'P2':
        return 'bg-[#FF762E]/10 text-[#FF762E] border-[#FF762E]/30 font-bold';
      case 'P3':
        return 'bg-[#F5B83D]/10 text-[#F5B83D] border-[#F5B83D]/30 font-medium';
      case 'P4':
        return 'bg-[#4C9BFF]/10 text-[#4C9BFF] border-[#4C9BFF]/30 font-medium';
      default:
        return 'bg-muted text-muted-foreground border-border';
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'INVESTIGATING':
        return 'bg-amber-500/10 text-amber-500 border-amber-500/30';
      case 'OPEN':
      case 'NEW':
        return 'bg-red-500/10 text-red-500 border-[var(--line)]';
      case 'CONTAINED':
        return 'bg-sky-500/10 text-sky-500 border-sky-500/30';
      case 'RESOLVED':
      case 'CLOSED':
        return 'bg-emerald-500/10 text-emerald-500 border-emerald-500/30';
      default:
        return 'bg-muted text-muted-foreground border-border';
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
          <h3 className="text-sm sm:text-base font-bold text-foreground tracking-tight flex items-center gap-2">
            <ShieldAlert className="w-[18px] h-[18px] text-[var(--red)]" strokeWidth={1.75} />
            <span>Active Incidents &amp; Triage Queue</span>
          </h3>
          <p className="text-xs text-muted-foreground font-mono mt-0.5">
            Real-time containment posture and analyst assignments
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0 self-start sm:self-auto">
          {/* Status Filter Tabs */}
          <div className="relative flex items-center p-1 rounded-xl border border-[var(--line)] bg-[var(--card-subtle)] text-xs font-mono">
            {(['ALL', 'OPEN', 'INVESTIGATING', 'CONTAINED'] as const).map((tab) => {
              const isActive = filter === tab;
              return (
                <button
                  key={tab}
                  onClick={() => setFilter(tab)}
                  className={cn(
                    'relative px-2.5 py-1 rounded-lg text-[11px] font-medium whitespace-nowrap select-none leading-none inline-flex items-center justify-center transition-colors duration-150 cursor-pointer active:scale-[0.98] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--fg)]',
                    isActive
                      ? 'text-primary-foreground font-semibold'
                      : 'text-muted-foreground hover:text-foreground'
                  )}
                >
                  {isActive && (
                    <motion.span
                      layoutId={isReduced ? undefined : 'dashboard-incidents-filter-pill'}
                      transition={SPRINGS.tab}
                      className="absolute inset-0 rounded-lg bg-primary z-0"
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
              whileTap={{ scale: 0.97 }}
              onClick={onNavigateIncidents}
              className="group h-7 px-3 rounded-md border border-border/80 dark:border-white/10 bg-surface/80 dark:bg-white/[0.04] hover:bg-surface-elevated text-xs font-medium text-foreground inline-flex items-center justify-center gap-1.5 whitespace-nowrap select-none transition-all duration-150 shadow-xs cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1"
            >
              <span className="leading-none">Incidents</span>
              <ArrowRight className="h-3 w-3 shrink-0 text-muted-foreground transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-primary" />
            </motion.button>
          )}
        </div>
      </div>

      {/* Incidents Table (Full Width) */}
      <TableScrollContainer
        ariaLabel="Active incidents table"
        className="rounded-lg"
      >
        <table className="w-full text-left text-xs font-mono border-collapse min-w-[700px]">
          <thead>
            <tr className="border-b border-border/60 dark:border-white/[0.06] text-muted-foreground text-[11px] font-medium">
              <th className="py-2.5 px-3 font-semibold">ID</th>
              <th className="py-2.5 px-3 font-semibold">Incident Title</th>
              <th className="py-2.5 px-3 font-semibold">Priority</th>
              <th className="py-2.5 px-3 font-semibold">Status</th>
              <th className="py-2.5 px-3 font-semibold">Assigned To</th>
              <th className="py-2.5 px-3 font-semibold">Updated</th>
              <th className="py-2.5 px-3 font-semibold text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/40 dark:divide-white/[0.04]">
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
                  className="hover:bg-surface-elevated/60 dark:hover:bg-white/[0.02] transition-colors group"
                >
                  {/* ID */}
                  <td className="py-3 px-3 font-bold text-foreground group-hover:text-[#E52D20] dark:group-hover:text-[#F04444] transition-colors">
                    {inc.incident_id}
                  </td>

                  {/* Title & Metadata */}
                  <td className="py-3 px-3 max-w-[280px]">
                    <div className="font-sans font-medium text-foreground truncate text-xs">
                      {inc.title}
                    </div>
                    {inc.affected_endpoints && inc.affected_endpoints.length > 0 && (
                      <div className="text-[10px] text-muted-foreground truncate mt-0.5">
                        Host: {inc.affected_endpoints.map((ep: any) => typeof ep === 'object' ? ep.hostname : ep).join(', ')}
                      </div>
                    )}
                  </td>

                  {/* Priority Pill (Rounded Rectangular) */}
                  <td className="py-3 px-3">
                    <span
                      className={cn(
                        'px-2 py-0.5 rounded-md border text-[10px]',
                        getPriorityBadge(inc.priority || 'P2')
                      )}
                    >
                      {inc.priority || 'P2'}
                    </span>
                  </td>

                  {/* Status Badge (Rounded Rectangular) */}
                  <td className="py-3 px-3">
                    <span
                      className={cn(
                        'px-2 py-0.5 rounded-md border text-[10px] font-semibold',
                        getStatusBadge(inc.status)
                      )}
                    >
                      {inc.status}
                    </span>
                  </td>

                  {/* Assigned To */}
                  <td className="py-3 px-3">
                    <div className="flex items-center gap-2">
                      <div className="w-5 h-5 rounded-md bg-surface-elevated border border-border/80 dark:border-white/10 flex items-center justify-center text-[9px] font-bold text-foreground">
                        {initial}
                      </div>
                      <span className="truncate max-w-[120px] text-foreground/90">
                        {assignedName}
                      </span>
                    </div>
                  </td>

                  {/* Updated Time */}
                  <td className="py-3 px-3 text-muted-foreground text-[11px]">
                    {formatRelativeTime(inc.updated_at || inc.created_at)}
                  </td>

                  {/* Actions (Click & Slide Button) */}
                  <td className="py-3 px-3 text-right">
                    <motion.button
                      whileTap={{ scale: 0.97 }}
                      onClick={() => onInvestigateIncident?.(inc)}
                      className="px-2.5 py-1 rounded-md border border-border/80 dark:border-white/10 bg-surface/80 dark:bg-white/[0.04] hover:bg-surface-elevated hover:text-[#E52D20] dark:hover:text-[#F04444] text-[11px] font-medium text-foreground inline-flex items-center justify-center whitespace-nowrap select-none leading-none transition-all duration-150 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1"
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
