import React, { useState, useEffect, useCallback } from 'react';
import { motion } from 'motion/react';
import {
  Workflow,
  ShieldAlert,
  History,
  Plus,
  RefreshCw,
  CheckCircle2,
} from '../components/icons';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import { useToast } from '../components/toast/ToastContext';
import { KpiSparklineCard } from '../components/dashboard/KpiSparklineCard';
import { AnimatedTabs, AnimatedTabPanel, SocPageHeader } from '../components/common';
import { getAccessibleVariants, socSectionVariants, useReducedMotionPreference } from '../lib/motion';
import { cn } from '../lib/utils';
import {
  getPlaybooks,
  getPendingApprovals,
  getPlaybookExecutions,
} from '../services/api';
import {
  IResponsePlaybook,
  IPlaybookExecution,
} from '../types/playbook';

import { PlaybookInventoryTab } from '../components/playbooks/PlaybookInventoryTab';
import { ApprovalQueueTab } from '../components/playbooks/ApprovalQueueTab';
import { ExecutionHistoryTab } from '../components/playbooks/ExecutionHistoryTab';
import { ExecutionDetailsDrawer } from '../components/playbooks/ExecutionDetailsDrawer';
import { CreateEditPlaybookModal } from '../components/playbooks/CreateEditPlaybookModal';
import { TriggerPlaybookModal } from '../components/playbooks/TriggerPlaybookModal';

interface PlaybooksPageProps {
  onNavigate?: (module: string) => void;
}

export const PlaybooksPage: React.FC<PlaybooksPageProps> = () => {
  const { authFetch } = useAuth();
  const { socket } = useSocket();
  const { toast } = useToast();
  const isReduced = useReducedMotionPreference();

  // Active Tab: 'inventory' | 'approvals' | 'history'
  const [activeTab, setActiveTab] = useState<'inventory' | 'approvals' | 'history'>('inventory');

  // Metrics
  const [totalPlaybooks, setTotalPlaybooks] = useState(0);
  const [enabledPlaybooks, setEnabledPlaybooks] = useState(0);
  const [pendingApprovalsCount, setPendingApprovalsCount] = useState(0);
  const [totalExecutionsCount, setTotalExecutionsCount] = useState(0);
  const [isLoadingMetrics, setIsLoadingMetrics] = useState(false);

  // Refresh counters
  const [refreshKey, setRefreshKey] = useState(0);

  // Modal / Drawer state
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [editingPlaybook, setEditingPlaybook] = useState<IResponsePlaybook | null>(null);
  const [triggeringPlaybook, setTriggeringPlaybook] = useState<IResponsePlaybook | null>(null);
  const [viewingExecution, setViewingExecution] = useState<IPlaybookExecution | null>(null);

  const fetchOverviewMetrics = useCallback(async () => {
    setIsLoadingMetrics(true);
    try {
      const [pbRes, pendingList, execRes] = await Promise.all([
        getPlaybooks(authFetch, { limit: 100 }),
        getPendingApprovals(authFetch).catch(() => []),
        getPlaybookExecutions(authFetch, { limit: 1 }),
      ]);

      const pbs = pbRes.playbooks || [];
      setTotalPlaybooks(pbRes.total || pbs.length);
      setEnabledPlaybooks(pbs.filter((p) => p.enabled !== false).length);
      setPendingApprovalsCount(pendingList.length);
      setTotalExecutionsCount(execRes.total || 0);
    } catch (err: any) {
      console.warn('Failed to load playbook metrics:', err);
    } finally {
      setIsLoadingMetrics(false);
    }
  }, [authFetch]);

  useEffect(() => {
    fetchOverviewMetrics();
  }, [fetchOverviewMetrics, refreshKey]);

  // Socket.IO real-time updates
  useEffect(() => {
    if (!socket) return;

    const handleExecutionUpdate = (payload: any) => {
      fetchOverviewMetrics();
      setRefreshKey((k) => k + 1);
      if (payload?.execution_id) {
        toast.info(`Playbook execution ${payload.execution_id} status updated.`);
      }
    };

    socket.on('playbook:execution_created', handleExecutionUpdate);
    socket.on('playbook:execution_completed', handleExecutionUpdate);
    socket.on('playbook:execution_approved', handleExecutionUpdate);
    socket.on('playbook:execution_rejected', handleExecutionUpdate);

    return () => {
      socket.off('playbook:execution_created', handleExecutionUpdate);
      socket.off('playbook:execution_completed', handleExecutionUpdate);
      socket.off('playbook:execution_approved', handleExecutionUpdate);
      socket.off('playbook:execution_rejected', handleExecutionUpdate);
    };
  }, [socket, fetchOverviewMetrics, toast]);

  const sectionVariants = getAccessibleVariants(socSectionVariants, isReduced);

  return (
    <div
      data-sx-scene="respond"
      className="-m-6 min-h-[calc(100vh-3.5rem)] bg-transparent p-6 text-foreground relative flex flex-col space-y-6 sm:space-y-8 pb-16 transition-colors duration-200"
    >

      <div className="relative z-10 w-full space-y-6 sm:space-y-8">
        {/* Page Header */}
        {/* Header */}
        <SocPageHeader
          eyebrow="Automated SOAR"
          title="Security Playbooks & Response"
          description="Deterministic containment, agent credential revocation, dual-authorization approval lifecycle, and auditable SOC response."
          withDivider
          actions={
            <>
              <button
                type="button"
                onClick={() => {
                  fetchOverviewMetrics();
                  setRefreshKey((k) => k + 1);
                }}
                disabled={isLoadingMetrics}
                className="h-9 px-3.5 rounded-lg glass-pill text-foreground text-xs font-mono font-medium inline-flex items-center justify-center gap-1.5 whitespace-nowrap select-none leading-none transition-colors duration-150 cursor-pointer disabled:opacity-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--fg)]"
                title="Refresh Playbooks & Executions"
              >
                <RefreshCw
                  className={cn(
                    "h-3.5 w-3.5 text-muted-foreground shrink-0",
                    isLoadingMetrics && "animate-spin"
                  )}
                  strokeWidth={1.75}
                />
                <span className="hidden sm:inline">Refresh</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setEditingPlaybook(null);
                  setIsCreateModalOpen(true);
                }}
                className="h-9 px-4 rounded-lg bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-semibold font-mono inline-flex items-center justify-center gap-1.5 whitespace-nowrap select-none leading-none transition-colors duration-150 shadow-xs cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--fg)]"
              >
                <Plus className="h-4 w-4 shrink-0" strokeWidth={1.75} />
                <span>Create Playbook</span>
              </button>
            </>
          }
        />

        {/* 4 Overview KPI Sparkline Cards */}
        <motion.div
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, amount: 0.05 }}
          variants={sectionVariants}
          custom={0.06}
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4"
        >
          <KpiSparklineCard
            title="Total Playbooks"
            value={totalPlaybooks}
            icon={Workflow}
            iconColor="#2B090E"
            sparklineColor="#2B090E"
            sparklineData={[
              Math.max(0, totalPlaybooks - 4),
              Math.max(0, totalPlaybooks - 2),
              Math.max(0, totalPlaybooks - 1),
              totalPlaybooks,
            ]}
            trend={{ value: 'Playbook catalog', isNeutral: true }}
            supportingText="Registered response workflows"
            onClick={() => setActiveTab('inventory')}
          />

          <KpiSparklineCard
            title="Active / Autonomous"
            value={enabledPlaybooks}
            icon={CheckCircle2}
            iconColor="#171416"
            sparklineColor="#171416"
            sparklineData={[
              Math.max(0, enabledPlaybooks - 3),
              Math.max(0, enabledPlaybooks - 1),
              enabledPlaybooks,
            ]}
            trend={{ value: 'Autonomous safe', isPositive: true }}
            supportingText="Ready for instant trigger"
            onClick={() => setActiveTab('inventory')}
          />

          <KpiSparklineCard
            title="Pending SOC Approvals"
            value={pendingApprovalsCount}
            icon={ShieldAlert}
            iconColor="#4A111A"
            sparklineColor="#4A111A"
            sparklineData={[
              0,
              pendingApprovalsCount > 0 ? 1 : 0,
              pendingApprovalsCount,
            ]}
            trend={{
              value: pendingApprovalsCount > 0 ? 'Requires sign-off' : 'Queue clear',
              isNeutral: pendingApprovalsCount === 0,
            }}
            supportingText="Sensitive actions gated by 24h SLA"
            onClick={() => setActiveTab('approvals')}
          />

          <KpiSparklineCard
            title="Total Executions"
            value={totalExecutionsCount}
            icon={History}
            iconColor="#2B090E"
            sparklineColor="#2B090E"
            sparklineData={[
              Math.max(0, totalExecutionsCount - 5),
              Math.max(0, totalExecutionsCount - 2),
              totalExecutionsCount,
            ]}
            trend={{ value: 'Audit records', isNeutral: true }}
            supportingText="Historical execution log"
            onClick={() => setActiveTab('history')}
          />
        </motion.div>

        {/* Tab Navigation & Animated Views */}
        <div className="space-y-4">
          <AnimatedTabs
            layoutId="playbooks-tab-pill"
            ariaLabel="Playbook navigation tabs"
            activeId={activeTab}
            onChange={(tab) => setActiveTab(tab)}
            tabs={[
              {
                id: 'inventory',
                label: 'Playbook Catalog',
                icon: Workflow,
                badge: totalPlaybooks,
              },
              {
                id: 'approvals',
                label: 'Approval Queue',
                icon: ShieldAlert,
                badge: pendingApprovalsCount,
                badgeTone: pendingApprovalsCount > 0 ? 'warning' : 'default',
              },
              {
                id: 'history',
                label: 'Execution Audit Trail',
                icon: History,
                badge: totalExecutionsCount,
              },
            ]}
          />

          {/* Active Tab Content with Smooth Transitions */}
          <AnimatedTabPanel activeKey={activeTab} className="pt-2">
            {activeTab === 'inventory' && (
              <PlaybookInventoryTab
                refreshKey={refreshKey}
                onTriggerPlaybook={(pb) => setTriggeringPlaybook(pb)}
                onEditPlaybook={(pb) => {
                  setEditingPlaybook(pb);
                  setIsCreateModalOpen(true);
                }}
                onCreatePlaybook={() => {
                  setEditingPlaybook(null);
                  setIsCreateModalOpen(true);
                }}
              />
            )}

            {activeTab === 'approvals' && (
              <ApprovalQueueTab
                onSelectExecution={(exec) => setViewingExecution(exec)}
                onRefreshHistory={() => {
                  fetchOverviewMetrics();
                  setRefreshKey((k) => k + 1);
                }}
              />
            )}

            {activeTab === 'history' && (
              <ExecutionHistoryTab
                refreshKey={refreshKey}
                onSelectExecution={(exec) => setViewingExecution(exec)}
              />
            )}
          </AnimatedTabPanel>
        </div>
      </div>

      {/* Trigger Playbook Modal */}
      <TriggerPlaybookModal
        isOpen={Boolean(triggeringPlaybook)}
        onClose={() => setTriggeringPlaybook(null)}
        playbook={triggeringPlaybook}
        onExecutionTriggered={(exec) => {
          fetchOverviewMetrics();
          setRefreshKey((k) => k + 1);
          if (exec.status === 'PENDING_APPROVAL') {
            setActiveTab('approvals');
          } else {
            setActiveTab('history');
          }
        }}
      />

      {/* Create / Edit Playbook Modal */}
      <CreateEditPlaybookModal
        isOpen={isCreateModalOpen}
        onClose={() => {
          setIsCreateModalOpen(false);
          setEditingPlaybook(null);
        }}
        playbookToEdit={editingPlaybook}
        onPlaybookSaved={() => {
          fetchOverviewMetrics();
          setRefreshKey((k) => k + 1);
        }}
      />

      {/* Execution Details Drawer */}
      <ExecutionDetailsDrawer
        isOpen={Boolean(viewingExecution)}
        onClose={() => setViewingExecution(null)}
        execution={viewingExecution}
      />
    </div>
  );
};
