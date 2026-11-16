import React, { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Workflow,
  ShieldAlert,
  History,
  Plus,
  RefreshCw,
  CheckCircle2,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import { useToast } from '../components/toast/ToastContext';
import { SocAmbientBackdrop } from '../components/dashboard/SocAmbientBackdrop';
import { KpiSparklineCard } from '../components/dashboard/KpiSparklineCard';
import { useReducedMotionPreference } from '../lib/motion';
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

  // Scroll tracking for SocAmbientBackdrop 60fps parallax
  const [scrollProgress, setScrollProgress] = useState<number>(0);
  const [scrollY, setScrollY] = useState<number>(0);

  useEffect(() => {
    const scrollContainer = document.querySelector('main') || window;
    const handleScroll = () => {
      let progress = 0;
      let yOffset = 0;
      if (scrollContainer instanceof HTMLElement) {
        const { scrollTop, scrollHeight, clientHeight } = scrollContainer;
        yOffset = scrollTop;
        const maxScroll = scrollHeight - clientHeight;
        if (maxScroll > 0) progress = Math.min(1, Math.max(0, scrollTop / maxScroll));
      } else {
        const docElem = document.documentElement;
        yOffset = window.scrollY;
        const maxScroll = docElem.scrollHeight - window.innerHeight;
        if (maxScroll > 0) progress = Math.min(1, Math.max(0, window.scrollY / maxScroll));
      }
      setScrollProgress(progress);
      setScrollY(yOffset);
    };

    scrollContainer.addEventListener('scroll', handleScroll, { passive: true });
    handleScroll();
    return () => scrollContainer.removeEventListener('scroll', handleScroll);
  }, []);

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

  // Scroll reveal animation variants matching other pages
  const sectionVariants = {
    hidden: isReduced
      ? { opacity: 1, y: 0, scale: 1 }
      : { opacity: 0, y: 24, scale: 0.985 },
    visible: (customDelay: number = 0) => ({
      opacity: 1,
      y: 0,
      scale: 1,
      transition: { duration: 0.48, ease: [0.16, 1, 0.3, 1], delay: customDelay },
    }),
  };

  return (
    <div className="-m-6 min-h-[calc(100vh-3.5rem)] bg-[#F7F6F2] dark:bg-[#08090D] p-6 text-foreground relative flex flex-col space-y-6 sm:space-y-8 pb-16 transition-colors duration-200">
      {/* Real-time 3D Ambient Backdrop with 60fps parallax */}
      <SocAmbientBackdrop scrollProgress={scrollProgress} scrollY={scrollY} />

      <div className="relative z-10 max-w-7xl mx-auto w-full space-y-6 sm:space-y-8">
        {/* Page Header */}
        <motion.div
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, amount: 0.05 }}
          variants={sectionVariants}
          custom={0}
          className="flex flex-col sm:flex-row sm:items-center justify-between gap-4"
        >
          <div>
            <div className="flex items-center gap-2">
              <div className="p-2 rounded-lg bg-primary/10 text-primary">
                <Workflow className="h-5 w-5" />
              </div>
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
                Security Playbooks & Response
              </h1>
              <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-primary/10 text-primary border border-primary/20">
                Stage 16
              </span>
            </div>
            <p className="text-xs sm:text-sm text-muted-foreground mt-1">
              Deterministic containment, agent credential revocation, dual-authorization approval lifecycle, and auditable SOC response.
            </p>
          </div>

          <div className="flex items-center gap-2 self-start sm:self-center">
            <motion.button
              whileHover={isReduced ? {} : { scale: 1.03, y: -1 }}
              whileTap={isReduced ? {} : { scale: 0.96, y: 1 }}
              onClick={() => {
                fetchOverviewMetrics();
                setRefreshKey((k) => k + 1);
              }}
              disabled={isLoadingMetrics}
              className="group relative overflow-hidden h-9 px-3 rounded-lg border border-border bg-card/80 hover:bg-muted text-muted-foreground hover:text-foreground text-xs font-semibold flex items-center gap-1.5 transition-colors shadow-sm cursor-pointer"
              title="Refresh Playbooks & Executions"
            >
              <span className="absolute inset-0 w-full h-full bg-gradient-to-r from-transparent via-white/15 to-transparent -translate-x-full group-hover:translate-x-full transition-transform duration-700 pointer-events-none" />
              <RefreshCw
                className={cn(
                  "h-3.5 w-3.5 transition-transform duration-500 group-hover:rotate-180",
                  isLoadingMetrics && "animate-spin"
                )}
              />
              <span className="hidden sm:inline">Refresh</span>
            </motion.button>

            <motion.button
              whileHover={isReduced ? {} : { scale: 1.03, y: -1 }}
              whileTap={isReduced ? {} : { scale: 0.96, y: 1 }}
              onClick={() => {
                setEditingPlaybook(null);
                setIsCreateModalOpen(true);
              }}
              className="group relative overflow-hidden h-9 px-3.5 rounded-lg bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-bold flex items-center gap-1.5 transition-colors shadow-sm cursor-pointer"
            >
              <span className="absolute inset-0 w-full h-full bg-gradient-to-r from-transparent via-white/20 to-transparent -translate-x-full group-hover:translate-x-full transition-transform duration-700 pointer-events-none" />
              <Plus className="h-3.5 w-3.5 transition-transform duration-200 group-hover:rotate-90 group-hover:scale-110" />
              <span>Create Playbook</span>
            </motion.button>
          </div>
        </motion.div>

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
            iconColor="#06B6D4"
            sparklineColor="#06B6D4"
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
            iconColor="#10B981"
            sparklineColor="#10B981"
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
            iconColor="#F59E0B"
            sparklineColor="#F59E0B"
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
            iconColor="#8B5CF6"
            sparklineColor="#8B5CF6"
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
        <motion.div
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, amount: 0.05 }}
          variants={sectionVariants}
          custom={0.12}
          className="space-y-4"
        >
          <div className="relative inline-flex items-center p-1 rounded-xl border border-border/80 dark:border-white/10 bg-card/70 dark:bg-zinc-900/70 backdrop-blur-sm select-none shadow-xs flex-wrap gap-1">
            <motion.button
              whileHover={{ scale: 1.03 }}
              whileTap={{ scale: 0.95 }}
              onClick={() => setActiveTab('inventory')}
              className={cn(
                "relative z-10 rounded-lg px-3.5 py-1.5 text-xs font-mono font-medium transition-colors duration-150 flex items-center gap-2 cursor-pointer select-none",
                activeTab === 'inventory'
                  ? "text-white font-semibold"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              {activeTab === 'inventory' && (
                <motion.div
                  layoutId="playbooks-nav-pill"
                  className="absolute inset-0 z-[-1] rounded-lg bg-[#E52D20] dark:bg-[#F04444] shadow-xs"
                  transition={{ type: 'spring', stiffness: 500, damping: 35 }}
                />
              )}
              <Workflow className="h-4 w-4" />
              <span>Playbook Catalog</span>
              <span className={cn(
                "ml-1 text-[10px] font-mono px-1.5 py-0.5 rounded-full",
                activeTab === 'inventory' ? "bg-white/20 text-white" : "bg-muted text-muted-foreground"
              )}>
                {totalPlaybooks}
              </span>
            </motion.button>

            <motion.button
              whileHover={{ scale: 1.03 }}
              whileTap={{ scale: 0.95 }}
              onClick={() => setActiveTab('approvals')}
              className={cn(
                "relative z-10 rounded-lg px-3.5 py-1.5 text-xs font-mono font-medium transition-colors duration-150 flex items-center gap-2 cursor-pointer select-none",
                activeTab === 'approvals'
                  ? "text-white font-semibold"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              {activeTab === 'approvals' && (
                <motion.div
                  layoutId="playbooks-nav-pill"
                  className="absolute inset-0 z-[-1] rounded-lg bg-[#E52D20] dark:bg-[#F04444] shadow-xs"
                  transition={{ type: 'spring', stiffness: 500, damping: 35 }}
                />
              )}
              <ShieldAlert className="h-4 w-4" />
              <span>Approval Queue</span>
              {pendingApprovalsCount > 0 ? (
                <span className={cn(
                  "ml-1 text-[10px] font-mono px-1.5 py-0.5 rounded-full font-bold",
                  activeTab === 'approvals'
                    ? "bg-white/20 text-white"
                    : "bg-amber-500/20 text-amber-500 dark:text-amber-400 animate-pulse"
                )}>
                  {pendingApprovalsCount}
                </span>
              ) : (
                <span className={cn(
                  "ml-1 text-[10px] font-mono px-1.5 py-0.5 rounded-full",
                  activeTab === 'approvals' ? "bg-white/20 text-white" : "bg-muted text-muted-foreground"
                )}>
                  0
                </span>
              )}
            </motion.button>

            <motion.button
              whileHover={{ scale: 1.03 }}
              whileTap={{ scale: 0.95 }}
              onClick={() => setActiveTab('history')}
              className={cn(
                "relative z-10 rounded-lg px-3.5 py-1.5 text-xs font-mono font-medium transition-colors duration-150 flex items-center gap-2 cursor-pointer select-none",
                activeTab === 'history'
                  ? "text-white font-semibold"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              {activeTab === 'history' && (
                <motion.div
                  layoutId="playbooks-nav-pill"
                  className="absolute inset-0 z-[-1] rounded-lg bg-[#E52D20] dark:bg-[#F04444] shadow-xs"
                  transition={{ type: 'spring', stiffness: 500, damping: 35 }}
                />
              )}
              <History className="h-4 w-4" />
              <span>Execution Audit Trail</span>
              <span className={cn(
                "ml-1 text-[10px] font-mono px-1.5 py-0.5 rounded-full",
                activeTab === 'history' ? "bg-white/20 text-white" : "bg-muted text-muted-foreground"
              )}>
                {totalExecutionsCount}
              </span>
            </motion.button>
          </div>

          {/* Active Tab Content with Smooth Transitions */}
          <div className="pt-2">
            <AnimatePresence mode="wait">
              {activeTab === 'inventory' && (
                <motion.div
                  key="inventory"
                  initial={isReduced ? { opacity: 1 } : { opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={isReduced ? { opacity: 0 } : { opacity: 0, y: -12 }}
                  transition={{ duration: 0.2 }}
                >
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
                </motion.div>
              )}

              {activeTab === 'approvals' && (
                <motion.div
                  key="approvals"
                  initial={isReduced ? { opacity: 1 } : { opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={isReduced ? { opacity: 0 } : { opacity: 0, y: -12 }}
                  transition={{ duration: 0.2 }}
                >
                  <ApprovalQueueTab
                    onSelectExecution={(exec) => setViewingExecution(exec)}
                    onRefreshHistory={() => {
                      fetchOverviewMetrics();
                      setRefreshKey((k) => k + 1);
                    }}
                  />
                </motion.div>
              )}

              {activeTab === 'history' && (
                <motion.div
                  key="history"
                  initial={isReduced ? { opacity: 1 } : { opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={isReduced ? { opacity: 0 } : { opacity: 0, y: -12 }}
                  transition={{ duration: 0.2 }}
                >
                  <ExecutionHistoryTab
                    refreshKey={refreshKey}
                    onSelectExecution={(exec) => setViewingExecution(exec)}
                  />
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </motion.div>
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
