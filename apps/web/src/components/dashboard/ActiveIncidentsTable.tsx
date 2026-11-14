import React, { useState } from 'react';
import { motion } from 'motion/react';
import { ShieldAlert, ArrowRight } from 'lucide-react';
import { IIncident } from '../../types/incident';
import { cn } from '../../lib/utils';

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

  // Fallback demo incidents if database is fresh
  const sampleIncidents: IIncident[] =
    incidents.length > 0
      ? incidents
      : [
          {
            _id: 'inc-001',
            incident_id: 'INC-2026-004',
            title: 'Credential Access Attempt on Active Directory Domain Controller',
            severity: 'CRITICAL',
            status: 'INVESTIGATING',
            priority: 'P1',
            created_at: new Date(Date.now() - 40 * 60 * 1000).toISOString(),
            updated_at: new Date(Date.now() - 8 * 60 * 1000).toISOString(),
            alerts_count: 3,
            affected_endpoints: ['WIN-SRV-DC01'],
            assigned_to: { id: 'usr-01', username: 'priyam11073', full_name: 'Priyam Mandal' } as any,
            description: 'LSASS memory injection blocked by SentinelX kernel driver.',
          } as any,
          {
            _id: 'inc-002',
            incident_id: 'INC-2026-003',
            title: 'High-Volume Outbound Data Exfiltration to Unknown CIDR',
            severity: 'HIGH',
            status: 'OPEN',
            priority: 'P2',
            created_at: new Date(Date.now() - 120 * 60 * 1000).toISOString(),
            updated_at: new Date(Date.now() - 25 * 60 * 1000).toISOString(),
            alerts_count: 5,
            affected_endpoints: ['PROD-DB-CLUSTER-01'],
            assigned_to: { id: 'usr-02', username: 'admin', full_name: 'Platform Admin' } as any,
            description: 'Unusual egress pattern detected exceeding baseline by 450%.',
          } as any,
          {
            _id: 'inc-003',
            incident_id: 'INC-2026-002',
            title: 'Multiple Failed Root Login Attempts followed by Sudo Spawn',
            severity: 'MEDIUM',
            status: 'CONTAINED',
            priority: 'P3',
            created_at: new Date(Date.now() - 240 * 60 * 1000).toISOString(),
            updated_at: new Date(Date.now() - 60 * 60 * 1000).toISOString(),
            alerts_count: 2,
            affected_endpoints: ['K8S-INGRESS-GW'],
            assigned_to: { id: 'usr-01', username: 'priyam11073', full_name: 'Priyam Mandal' } as any,
            description: 'Brute-force attack isolated via automated IP quarantine.',
          } as any,
          {
            _id: 'inc-004',
            incident_id: 'INC-2026-001',
            title: 'Unsigned Kernel Driver Installation Request Blocked',
            severity: 'LOW',
            status: 'RESOLVED',
            priority: 'P4',
            created_at: new Date(Date.now() - 480 * 60 * 1000).toISOString(),
            updated_at: new Date(Date.now() - 180 * 60 * 1000).toISOString(),
            alerts_count: 1,
            affected_endpoints: ['SECENG-WS01'],
            assigned_to: { id: 'usr-02', username: 'admin', full_name: 'Platform Admin' } as any,
            description: 'Driver signature verification enforced by host endpoint agent.',
          } as any,
        ];

  const filteredIncidents = sampleIncidents.filter((inc) => {
    if (filter === 'ALL') return true;
    return inc.status === filter;
  });

  const getPriorityBadge = (priority: string) => {
    switch (priority) {
      case 'P1':
        return 'bg-[#FF4545]/10 text-[#FF4545] border-[#FF4545]/30 font-bold';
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
        return 'bg-red-500/10 text-red-500 border-red-500/30';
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
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border/60 dark:border-white/[0.06] pb-3.5">
        <div>
          <h3 className="text-sm sm:text-base font-bold text-foreground tracking-tight flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 text-[#E52D20] dark:text-[#F04444]" />
            <span>Active Incidents &amp; Triage Queue</span>
          </h3>
          <p className="text-xs text-muted-foreground font-mono mt-0.5">
            Real-time containment posture and analyst assignments
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0 self-start sm:self-auto">
          {/* Status Filter Tabs (Rectangular with slightly rounded edges) */}
          <div className="relative flex items-center p-0.5 rounded-lg border border-border/80 dark:border-white/10 bg-surface-elevated/80 dark:bg-zinc-900/80 text-xs font-mono">
            {(['ALL', 'OPEN', 'INVESTIGATING', 'CONTAINED'] as const).map((tab) => {
              const isActive = filter === tab;
              return (
                <motion.button
                  key={tab}
                  whileTap={{ scale: 0.95 }}
                  whileHover={{ scale: 1.02 }}
                  onClick={() => setFilter(tab)}
                  className={cn(
                    'relative z-10 px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors duration-150 cursor-pointer',
                    isActive
                      ? 'text-white font-semibold'
                      : 'text-muted-foreground hover:text-foreground'
                  )}
                >
                  {isActive && (
                    <motion.div
                      layoutId="active-incidents-table-tab"
                      className="absolute inset-0 rounded-md bg-[#E52D20] dark:bg-[#F04444] shadow-xs -z-10"
                      transition={{ type: 'spring', stiffness: 500, damping: 35 }}
                    />
                  )}
                  {tab === 'ALL' ? 'All' : tab.charAt(0) + tab.slice(1).toLowerCase()}
                </motion.button>
              );
            })}
          </div>

          {onNavigateIncidents && (
            <motion.button
              whileHover={{ scale: 1.04, y: -1 }}
              whileTap={{ scale: 0.95, y: 1 }}
              onClick={onNavigateIncidents}
              className="group h-7 px-3 rounded-md border border-border/80 dark:border-white/10 bg-surface/80 dark:bg-white/[0.04] hover:bg-surface-elevated text-xs font-medium text-foreground flex items-center gap-1.5 transition-colors shadow-xs cursor-pointer"
            >
              <span className="transition-transform duration-150 group-hover:translate-x-0.5">Incidents</span>
              <ArrowRight className="h-3 w-3 text-muted-foreground transition-transform duration-150 group-hover:translate-x-1 group-hover:text-primary" />
            </motion.button>
          )}
        </div>
      </div>

      {/* Desktop Incidents Table (md:+ / Preserved 100%) */}
      <div className="hidden md:block overflow-x-auto">
        <table className="w-full text-left text-xs font-mono border-collapse min-w-[700px]">
          <thead>
            <tr className="border-b border-border/60 dark:border-white/[0.06] text-muted-foreground uppercase text-[10px] tracking-wider">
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
                      whileHover={{ scale: 1.05, x: 2 }}
                      whileTap={{ scale: 0.95 }}
                      onClick={() => onInvestigateIncident?.(inc)}
                      className="px-2.5 py-1 rounded-md border border-border/80 dark:border-white/10 bg-surface/80 dark:bg-white/[0.04] hover:bg-surface-elevated hover:text-[#E52D20] dark:hover:text-[#F04444] text-[11px] font-medium text-foreground transition-colors cursor-pointer"
                    >
                      Investigate
                    </motion.button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Mobile Incidents Card List (< md / Small Screens) */}
      <div className="md:hidden space-y-3">
        {filteredIncidents.length === 0 ? (
          <div className="text-center py-6 text-xs text-muted-foreground font-mono">
            No active incidents matching selected filter.
          </div>
        ) : (
          filteredIncidents.map((inc) => {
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
              <div
                key={inc._id || inc.incident_id}
                className="p-3.5 rounded-xl border border-border/70 dark:border-white/10 bg-surface-elevated/40 dark:bg-white/[0.02] space-y-2.5"
              >
                {/* Header: ID + Priority + Status */}
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="font-mono font-bold text-xs text-foreground">
                    {inc.incident_id}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <span
                      className={cn(
                        'px-2 py-0.5 rounded-md border text-[10px] font-mono',
                        getPriorityBadge(inc.priority || 'P2')
                      )}
                    >
                      {inc.priority || 'P2'}
                    </span>
                    <span
                      className={cn(
                        'px-2 py-0.5 rounded-md border text-[10px] font-mono font-medium',
                        getStatusBadge(inc.status)
                      )}
                    >
                      {inc.status}
                    </span>
                  </div>
                </div>

                {/* Title */}
                <div className="text-xs font-sans font-medium text-foreground leading-snug">
                  {inc.title}
                </div>

                {/* Hostname info if available */}
                {inc.affected_endpoints && inc.affected_endpoints.length > 0 && (
                  <div className="text-[11px] font-mono text-muted-foreground truncate">
                    Host: {inc.affected_endpoints.map((ep: any) => typeof ep === 'object' ? ep.hostname : ep).join(', ')}
                  </div>
                )}

                {/* Footer: Assigned + Updated + Action button (min 44px touch target) */}
                <div className="pt-2 border-t border-border/50 dark:border-white/[0.05] flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="w-5 h-5 rounded-md bg-surface-elevated dark:bg-white/10 text-[10px] font-bold flex items-center justify-center text-foreground border border-border/80 dark:border-white/10 shrink-0">
                      {initial}
                    </span>
                    <span className="text-[11px] text-muted-foreground font-sans truncate">
                      {assignedName}
                    </span>
                    <span className="text-muted-foreground/40 text-[10px]">•</span>
                    <span className="text-[10px] font-mono text-muted-foreground shrink-0">
                      {formatRelativeTime(inc.updated_at || inc.created_at)}
                    </span>
                  </div>

                  <motion.button
                    whileTap={{ scale: 0.95 }}
                    onClick={() => onInvestigateIncident?.(inc)}
                    className="min-h-[44px] px-3.5 rounded-lg border border-border/80 dark:border-white/10 bg-surface/80 dark:bg-white/[0.04] active:bg-surface-elevated text-xs font-mono font-medium text-foreground flex items-center gap-1 cursor-pointer shrink-0"
                  >
                    <span>Investigate</span>
                    <ArrowRight className="w-3.5 h-3.5 text-muted-foreground" />
                  </motion.button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
