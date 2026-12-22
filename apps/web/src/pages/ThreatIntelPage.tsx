import React, { useState, useEffect, useCallback } from 'react';
import { motion } from 'motion/react';
import {
  Plus,
  Upload,
  RefreshCw,
  Layers,
  Activity,
  Rss,
} from '../components/icons';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import { useToast } from '../components/toast/ToastContext';
import {
  getThreatIntelOverview,
  getIndicators,
  deleteIndicator,
} from '../services/api';
import {
  IThreatIndicator,
  ThreatIntelOverviewMetrics,
  ThreatIntelFilterParams,
  IndicatorType,
} from '../types/threatIntel';
import { QuickLookupCard } from '../components/threat-intel/QuickLookupCard';
import { ThreatIntelOverview } from '../components/threat-intel/ThreatIntelOverview';
import { IocInventoryTable } from '../components/threat-intel/IocInventoryTable';
import { AddIocModal } from '../components/threat-intel/AddIocModal';
import { IocDetailsDrawer } from '../components/threat-intel/IocDetailsDrawer';
import { ThreatFeedsTab } from '../components/threat-intel/ThreatFeedsTab';
import { RecentEnrichmentsFeed } from '../components/threat-intel/RecentEnrichmentsFeed';
import { AnimatedTabs, AnimatedTabPanel, SocPageHeader, ConfirmActionModal } from '../components/common';
import { getAccessibleVariants, socSectionVariants, useReducedMotionPreference } from '../lib/motion';
import { cn } from '../lib/utils';

interface ThreatIntelPageProps {
  onNavigate?: (module: string) => void;
}

export const ThreatIntelPage: React.FC<ThreatIntelPageProps> = ({ onNavigate }) => {
  const { authFetch } = useAuth();
  const { socket } = useSocket();
  const { toast } = useToast();
  const isReduced = useReducedMotionPreference();

  // Tab State: 'inventory' | 'feeds' | 'enrichments'
  const [activeTab, setActiveTab] = useState<'inventory' | 'feeds' | 'enrichments'>('inventory');

  // Overview metrics state
  const [metrics, setMetrics] = useState<ThreatIntelOverviewMetrics | null>(null);
  const [isLoadingMetrics, setIsLoadingMetrics] = useState(false);

  // Indicators table state
  const [indicators, setIndicators] = useState<IThreatIndicator[]>([]);
  const [totalIndicators, setTotalIndicators] = useState(0);
  const [page, setPage] = useState(1);
  const [limit] = useState(20);
  const [totalPages, setTotalPages] = useState(1);
  const [isLoadingIndicators, setIsLoadingIndicators] = useState(false);
  const [filters, setFilters] = useState<ThreatIntelFilterParams>({
    page: 1,
    limit: 20,
  });

  // Modal & Drawer State
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [addModalPrefill, setAddModalPrefill] = useState<
    { value: string; type?: IndicatorType } | undefined
  >(undefined);
  const [selectedIndicatorId, setSelectedIndicatorId] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Fetch overview metrics
  const fetchOverview = useCallback(async () => {
    setIsLoadingMetrics(true);
    try {
      const data = await getThreatIntelOverview(authFetch);
      setMetrics(data);
    } catch (err: any) {
      setLoadError((prev) => prev || err.message || 'Failed to fetch threat intelligence overview');
    } finally {
      setIsLoadingMetrics(false);
    }
  }, [authFetch]);

  // Fetch indicators list
  const fetchIndicators = useCallback(async () => {
    setIsLoadingIndicators(true);
    setLoadError(null);
    try {
      const res = await getIndicators(authFetch, {
        ...filters,
        page,
        limit,
      });
      setIndicators(res.indicators || []);
      setTotalIndicators(res.total || 0);
      setTotalPages(res.totalPages || 1);
    } catch (err: any) {
      setLoadError(err.message || 'Failed to load threat indicators');
    } finally {
      setIsLoadingIndicators(false);
    }
  }, [authFetch, filters, page, limit]);

  useEffect(() => {
    fetchOverview();
  }, [fetchOverview]);

  useEffect(() => {
    if (activeTab === 'inventory') {
      fetchIndicators();
    }
  }, [activeTab, fetchIndicators]);

  // Real-time Socket.IO IOC match listener
  useEffect(() => {
    if (!socket) return;
    const handleMatch = (payload: any) => {
      toast.warning(
        `Threat Intel Match: ${payload.matches?.length || 1} observable(s) detected in real-time!`
      );
      fetchOverview();
    };

    socket.on('threat-intel:match', handleMatch);
    return () => {
      socket.off('threat-intel:match', handleMatch);
    };
  }, [socket, toast, fetchOverview]);

  const handleOpenAddModal = (prefill?: { value: string; type?: IndicatorType }) => {
    setAddModalPrefill(prefill);
    setIsAddModalOpen(true);
  };

  const [pendingDeleteIndicator, setPendingDeleteIndicator] = useState<{ id: string; value: string } | null>(null);
  const [isDeletingIndicator, setIsDeletingIndicator] = useState(false);

  const handleDeleteIndicator = (id: string, value: string) => {
    setPendingDeleteIndicator({ id, value });
  };

  const executeDeleteIndicator = async () => {
    if (!pendingDeleteIndicator) return;
    setIsDeletingIndicator(true);
    try {
      await deleteIndicator(authFetch, pendingDeleteIndicator.id);
      toast.success(`Indicator "${pendingDeleteIndicator.value}" removed.`);
      setPendingDeleteIndicator(null);
      fetchIndicators();
      fetchOverview();
    } catch (err: any) {
      toast.error(err.message || 'Failed to delete indicator');
    } finally {
      setIsDeletingIndicator(false);
    }
  };

  const sectionVariants = getAccessibleVariants(socSectionVariants, isReduced);

  return (
    <div
      data-sx-scene="investigate"
      className="-m-6 min-h-[calc(100vh-3.5rem)] bg-transparent p-6 text-foreground relative flex flex-col space-y-6 sm:space-y-8 pb-16 transition-colors duration-200"
    >

      <div className="relative z-10 w-full space-y-6 sm:space-y-8">
        {/* Page Header */}
        <SocPageHeader
          eyebrow="Intelligence & Enrichment"
          title="Threat Intelligence"
          description="Offline-first indicator management, local feed ingestion, and automated event & alert reputation enrichment."
          withDivider
          actions={
            <>
              <button
                type="button"
                onClick={() => {
                  fetchOverview();
                  if (activeTab === 'inventory') fetchIndicators();
                }}
                className="h-9 px-3.5 rounded-lg glass-pill text-foreground text-xs font-mono font-medium inline-flex items-center justify-center gap-1.5 whitespace-nowrap select-none leading-none transition-colors duration-150 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--fg)]"
                title="Refresh Intelligence Data"
              >
                <RefreshCw
                  className={cn(
                    "h-3.5 w-3.5 text-muted-foreground shrink-0",
                    (isLoadingMetrics || isLoadingIndicators) && "animate-spin"
                  )}
                  strokeWidth={1.75}
                />
                <span className="hidden sm:inline">Refresh</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('feeds')}
                className="h-9 px-3.5 rounded-lg glass-pill text-foreground text-xs font-mono font-medium inline-flex items-center justify-center gap-1.5 whitespace-nowrap select-none leading-none transition-colors duration-150 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--fg)]"
              >
                <Upload className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} />
                <span>Import Feed</span>
              </button>

              <button
                type="button"
                onClick={() => handleOpenAddModal()}
                className="h-9 px-4 rounded-lg bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-semibold font-mono inline-flex items-center justify-center gap-1.5 whitespace-nowrap select-none leading-none transition-colors duration-150 shadow-xs cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--fg)]"
              >
                <Plus className="h-4 w-4 shrink-0" strokeWidth={1.75} />
                <span>Add IOC</span>
              </button>
            </>
          }
        />

        {loadError && (
          <div className="p-3.5 rounded-2xl border border-[var(--line)] bg-[#790B13]/15 dark:bg-[#790B13]/45 text-xs font-mono text-[var(--red)] flex items-center justify-between gap-3">
            <span>{loadError}</span>
            <button
              type="button"
              onClick={() => {
                fetchOverview();
                fetchIndicators();
              }}
              className="px-2.5 py-1 rounded-lg bg-[#790B13]/15 dark:bg-[#790B13]/45 hover:bg-[#790B13]/30 font-semibold cursor-pointer shrink-0"
            >
              Retry
            </button>
          </div>
        )}

        {/* Instant IOC Quick Lookup Bar */}
        <motion.div
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, amount: 0.05 }}
          variants={sectionVariants}
          custom={0.04}
        >
          <QuickLookupCard
            onSelectIndicator={(indicator) => setSelectedIndicatorId(indicator._id)}
            onOpenAddModal={handleOpenAddModal}
          />
        </motion.div>

        {/* 4 Overview KPI Cards */}
        <motion.div
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, amount: 0.05 }}
          variants={sectionVariants}
          custom={0.08}
        >
          <ThreatIntelOverview
            metrics={metrics}
            isLoading={isLoadingMetrics}
            onNavigateTab={(tab) => setActiveTab(tab)}
          />
        </motion.div>

        {/* Tab Navigation */}
        <div className="space-y-4">
          <AnimatedTabs
            layoutId="intel-tab-pill"
            ariaLabel="Threat intelligence tabs"
            activeId={activeTab}
            onChange={(tab) => setActiveTab(tab)}
            tabs={[
              {
                id: 'inventory',
                label: 'IOC Inventory',
                icon: Layers,
                badge: totalIndicators,
              },
              {
                id: 'feeds',
                label: 'Threat Feeds & Local Import',
                icon: Rss,
                badge: metrics?.totalFeeds ?? 0,
              },
              {
                id: 'enrichments',
                label: 'Recent Enrichments',
                icon: Activity,
              },
            ]}
          />

          {/* Tab Content with Fluid Transition */}
          <AnimatedTabPanel activeKey={activeTab} className="pt-2">
            {activeTab === 'inventory' && (
              <IocInventoryTable
                indicators={indicators}
                total={totalIndicators}
                page={page}
                limit={limit}
                totalPages={totalPages}
                isLoading={isLoadingIndicators}
                filters={filters}
                onFilterChange={(newFilters) => {
                  setFilters((prev) => ({ ...prev, ...newFilters }));
                  setPage(newFilters.page || 1);
                }}
                onPageChange={(newPage) => setPage(newPage)}
                onSelectIndicator={(indicator) => setSelectedIndicatorId(indicator._id)}
                onDeleteIndicator={handleDeleteIndicator}
                onOpenAddModal={() => handleOpenAddModal()}
                onRefresh={() => {
                  fetchIndicators();
                  fetchOverview();
                }}
              />
            )}

            {activeTab === 'feeds' && (
              <ThreatFeedsTab
                onImportComplete={() => {
                  fetchOverview();
                  fetchIndicators();
                }}
              />
            )}

            {activeTab === 'enrichments' && (
              <RecentEnrichmentsFeed
                onNavigateToAlert={() => {
                  if (onNavigate) {
                    onNavigate('alerts');
                  }
                }}
              />
            )}
          </AnimatedTabPanel>
        </div>
      </div>

      {/* Add IOC Modal */}
      <AddIocModal
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        onSuccess={() => {
          toast.success('Threat indicator successfully added.');
          fetchIndicators();
          fetchOverview();
        }}
        prefill={addModalPrefill}
      />

      {/* IOC Details Drawer */}
      <IocDetailsDrawer
        indicatorId={selectedIndicatorId}
        onClose={() => setSelectedIndicatorId(null)}
        onUpdated={() => {
          fetchIndicators();
          fetchOverview();
        }}
        onDeleted={() => {
          toast.success('Indicator deleted.');
          fetchIndicators();
          fetchOverview();
        }}
      />

      <ConfirmActionModal
        isOpen={Boolean(pendingDeleteIndicator)}
        title="Delete threat indicator"
        description={`Permanently remove IOC indicator "${pendingDeleteIndicator?.value || ''}"?`}
        confirmLabel="Remove Indicator"
        variant="danger"
        isLoading={isDeletingIndicator}
        onConfirm={executeDeleteIndicator}
        onCancel={() => setPendingDeleteIndicator(null)}
      />
    </div>
  );
};
export default ThreatIntelPage;
