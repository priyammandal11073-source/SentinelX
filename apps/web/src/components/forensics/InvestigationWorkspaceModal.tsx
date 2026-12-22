import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  X,
  ShieldAlert,
  Clock,
  FileCheck2,
  Cpu,
  Network,
  Award,
  Activity,
  AlertTriangle,
  ChevronRight,
} from '../icons';
import { useAuth } from '../../context/AuthContext';
import { getIncidentDetails } from '../../services/api';
import { IIncident } from '../../types/incident';
import { IAlert } from '../../types/alert';
import { UnifiedTimelineView } from './UnifiedTimelineView';
import { EvidenceLockerView } from './EvidenceLockerView';
import { ProcessTreeView } from './ProcessTreeView';
import { RelationshipGraphView } from './RelationshipGraphView';
import { FindingsAndReportView } from './FindingsAndReportView';
import { IncidentSeverityBadge } from '../incidents/IncidentSeverityBadge';
import { IncidentStatusBadge } from '../incidents/IncidentStatusBadge';
import { IncidentPriorityBadge } from '../incidents/IncidentPriorityBadge';
import { modalDialogVariants } from '../../lib/motion';
import { cn } from '../../lib/utils';

export type WorkspaceTab =
  | 'overview'
  | 'timeline'
  | 'evidence'
  | 'processes'
  | 'graph'
  | 'findings';

interface InvestigationWorkspaceModalProps {
  incidentId: string;
  onClose: () => void;
  initialTab?: WorkspaceTab;
}

export const InvestigationWorkspaceModal: React.FC<InvestigationWorkspaceModalProps> = ({
  incidentId,
  onClose,
  initialTab = 'timeline',
}) => {
  const { authFetch } = useAuth();
  const [activeTab, setActiveTab] = useState<WorkspaceTab>(initialTab);
  const [incident, setIncident] = useState<IIncident | null>(null);
  const [alerts, setAlerts] = useState<IAlert[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let isMounted = true;
    async function loadData() {
      setIsLoading(true);
      try {
        const res = await getIncidentDetails(authFetch, incidentId);
        if (isMounted) {
          setIncident(res.incident);
          setAlerts(res.alerts);
        }
      } catch (err: any) {
        if (isMounted) {
          setError(err.message || 'Failed to load incident details');
        }
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    }
    loadData();
    return () => {
      isMounted = false;
    };
  }, [authFetch, incidentId]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  const tabs: Array<{ id: WorkspaceTab; label: string; icon: React.ElementType }> = [
    { id: 'overview', label: 'Overview', icon: Activity },
    { id: 'timeline', label: 'Unified Timeline', icon: Clock },
    { id: 'evidence', label: 'Evidence Locker', icon: FileCheck2 },
    { id: 'processes', label: 'Process Investigation', icon: Cpu },
    { id: 'graph', label: 'Relationship Graph', icon: Network },
    { id: 'findings', label: 'Findings & Dossier', icon: Award },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-[#0B090A]/75 overflow-hidden"
      onClick={onClose}
    >
      <motion.div
        variants={modalDialogVariants}
        initial="initial"
        animate="animate"
        exit="exit"
        className="relative w-full max-w-7xl h-[94vh] rounded-2xl border border-glass-border-highlight bg-surface/95 dark:bg-[#171416]/95 shadow-2xl overflow-hidden flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border bg-surface-elevated/40 dark:bg-[#171416]/80 px-6 py-3.5 shrink-0">
          <div className="flex items-center gap-3">
            <div className="rounded-xl p-2.5 bg-primary/10 text-primary border border-[var(--line)] shrink-0">
              <ShieldAlert className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-mono text-xs font-bold text-primary">
                  {incident?.incident_id || incidentId}
                </span>
                {incident && (
                  <>
                    <IncidentPriorityBadge priority={incident.priority} />
                    <IncidentSeverityBadge severity={incident.severity} />
                    <IncidentStatusBadge status={incident.status} />
                  </>
                )}
              </div>
              <h1 className="text-sm sm:text-base font-semibold text-foreground tracking-tight line-clamp-1 mt-0.5">
                {incident?.title || 'Forensic Investigation Workspace'}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={onClose}
              className="p-1.5 min-w-[32px] min-h-[32px] inline-flex items-center justify-center rounded-lg text-muted-foreground hover:bg-surface-elevated hover:text-foreground cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              title="Close Workspace"
              aria-label="Close Workspace"
            >
              <X className="h-5 w-5 shrink-0" />
            </button>
          </div>
        </div>

        {/* Tab Navigation Ribbon */}
        <div className="flex items-center gap-1 border-b border-border bg-surface/60 dark:bg-[#171416] px-6 overflow-x-auto shrink-0 scrollbar-none">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={cn(
                  'relative inline-flex items-center justify-center gap-2 px-3.5 py-2.5 text-xs font-semibold whitespace-nowrap select-none leading-none transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-primary',
                  isActive
                    ? 'text-primary bg-primary/5'
                    : 'text-muted-foreground hover:text-foreground hover:bg-surface-elevated/40'
                )}
              >
                <Icon className={cn('h-4 w-4 shrink-0', isActive ? 'text-primary' : 'text-muted-foreground')} />
                <span>{tab.label}</span>
                {isActive && (
                  <motion.div
                    layoutId="investigation-tab-indicator"
                    className="absolute bottom-0 left-0 right-0 h-0.5 bg-primary"
                    transition={{ type: 'spring', stiffness: 500, damping: 35 }}
                  />
                )}
              </button>
            );
          })}
        </div>

        {/* Workspace Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 overflow-x-hidden">
          {isLoading ? (
            <div className="h-full flex flex-col items-center justify-center space-y-3 font-mono text-xs text-muted-foreground">
              <Activity className="h-8 w-8 text-primary animate-spin" />
              <p>Initializing Forensic Investigation Workspace...</p>
            </div>
          ) : error ? (
            <div className="p-4 rounded-xl border border-[var(--line)] bg-[#790B13]/10 text-[#790B13] dark:text-[#FFF0DC] text-xs flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          ) : (
            <AnimatePresence mode="wait">
              <motion.div
                key={activeTab}
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.15 }}
                className="h-full"
              >
                {/* TAB 1: OVERVIEW */}
                {activeTab === 'overview' && incident && (
                  <div className="space-y-6">
                    {/* Metrics Banner */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
                      <div className="bg-surface-elevated/50 p-4 rounded-xl border border-glass-border">
                        <span className="text-[11px] font-mono text-muted-foreground uppercase">
                          Associated Alerts
                        </span>
                        <p className="text-2xl font-bold text-foreground mt-1">
                          {alerts.length || incident.alert_ids?.length || 0}
                        </p>
                      </div>

                      <div className="bg-surface-elevated/50 p-4 rounded-xl border border-glass-border">
                        <span className="text-[11px] font-mono text-muted-foreground uppercase">
                          Affected Endpoints
                        </span>
                        <p className="text-2xl font-bold text-foreground mt-1">
                          {incident.affected_endpoints?.length || 0}
                        </p>
                      </div>

                      <div className="bg-surface-elevated/50 p-4 rounded-xl border border-glass-border">
                        <span className="text-[11px] font-mono text-muted-foreground uppercase">
                          Targeted Users
                        </span>
                        <p className="text-2xl font-bold text-foreground mt-1">
                          {incident.affected_users?.length || 0}
                        </p>
                      </div>

                      <div className="bg-surface-elevated/50 p-4 rounded-xl border border-glass-border">
                        <span className="text-[11px] font-mono text-muted-foreground uppercase">
                          MITRE Techniques
                        </span>
                        <p className="text-2xl font-bold text-primary mt-1">
                          {incident.mitre_techniques?.length || 0}
                        </p>
                      </div>
                    </div>

                    {/* Incident Summary Card */}
                    <div className="bg-surface-elevated/40 p-5 rounded-2xl border border-glass-border space-y-3">
                      <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                        Incident Scope & Narrative
                      </h3>
                      <p className="text-xs text-foreground leading-relaxed whitespace-pre-wrap">
                        {incident.description}
                      </p>

                      <div className="pt-3 border-t border-border/40 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs font-mono text-muted-foreground">
                        <div>
                          <span>Opened: </span>
                          <span className="text-foreground">
                            {new Date(incident.created_at).toLocaleString()}
                          </span>
                        </div>
                        <div>
                          <span>Lead Analyst: </span>
                          <span className="text-foreground">
                            {typeof incident.assigned_to === 'object' && incident.assigned_to
                              ? (incident.assigned_to as any).username
                              : 'Unassigned'}
                          </span>
                        </div>
                        <div>
                          <span>Classification: </span>
                          <span className="text-primary font-semibold">
                            {incident.classification}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Quick Launch Cards */}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                      <button
                        onClick={() => setActiveTab('timeline')}
                        className="bg-surface-elevated/40 hover:bg-surface-elevated/70 p-4 rounded-xl border border-glass-border text-left space-y-1 transition-all group active:scale-[0.98] cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                      >
                        <div className="flex items-center justify-between">
                          <Clock className="h-5 w-5 text-primary shrink-0" />
                          <ChevronRight className="h-4 w-4 text-muted-foreground group-hover:translate-x-0.5 transition-transform shrink-0" />
                        </div>
                        <h4 className="text-xs font-semibold text-foreground pt-1">
                          Unified Timeline
                        </h4>
                        <p className="text-[11px] text-muted-foreground">
                          Inspect chronological alerts, security events, analyst notes, and findings.
                        </p>
                      </button>

                      <button
                        onClick={() => setActiveTab('evidence')}
                        className="bg-surface-elevated/40 hover:bg-surface-elevated/70 p-4 rounded-xl border border-glass-border text-left space-y-1 transition-all group active:scale-[0.98] cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                      >
                        <div className="flex items-center justify-between">
                          <FileCheck2 className="h-5 w-5 text-[#4A111A] shrink-0" />
                          <ChevronRight className="h-4 w-4 text-muted-foreground group-hover:translate-x-0.5 transition-transform shrink-0" />
                        </div>
                        <h4 className="text-xs font-semibold text-foreground pt-1">
                          Evidence Locker
                        </h4>
                        <p className="text-[11px] text-muted-foreground">
                          Preserve memory dumps and logs with deterministic SHA-256 verification.
                        </p>
                      </button>

                      <button
                        onClick={() => setActiveTab('processes')}
                        className="bg-surface-elevated/40 hover:bg-surface-elevated/70 p-4 rounded-xl border border-glass-border text-left space-y-1 transition-all group active:scale-[0.98] cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                      >
                        <div className="flex items-center justify-between">
                          <Cpu className="h-5 w-5 text-[#4A111A] shrink-0" />
                          <ChevronRight className="h-4 w-4 text-muted-foreground group-hover:translate-x-0.5 transition-transform shrink-0" />
                        </div>
                        <h4 className="text-xs font-semibold text-foreground pt-1">
                          Process Investigation
                        </h4>
                        <p className="text-[11px] text-muted-foreground">
                          Audit parent-child command line trees and detect orphaned executions.
                        </p>
                      </button>
                    </div>
                  </div>
                )}

                {/* TAB 2: UNIFIED TIMELINE */}
                {activeTab === 'timeline' && (
                  <UnifiedTimelineView incidentId={incidentId} />
                )}

                {/* TAB 3: EVIDENCE LOCKER */}
                {activeTab === 'evidence' && (
                  <EvidenceLockerView incidentId={incidentId} />
                )}

                {/* TAB 4: PROCESS INVESTIGATION */}
                {activeTab === 'processes' && (
                  <ProcessTreeView incidentId={incidentId} />
                )}

                {/* TAB 5: RELATIONSHIP GRAPH */}
                {activeTab === 'graph' && (
                  <RelationshipGraphView incidentId={incidentId} />
                )}

                {/* TAB 6: FINDINGS & DOSSIER */}
                {activeTab === 'findings' && (
                  <FindingsAndReportView incidentId={incidentId} />
                )}
              </motion.div>
            </AnimatePresence>
          )}
        </div>
      </motion.div>
    </div>
  );
};
