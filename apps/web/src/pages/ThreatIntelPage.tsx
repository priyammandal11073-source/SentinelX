import React, { useState, useEffect, useCallback } from 'react';
import {
  Globe,
  Plus,
  Upload,
  RefreshCw,
  Layers,
  Activity,
  Rss,
} from 'lucide-react';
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

interface ThreatIntelPageProps {
  onNavigate?: (module: string) => void;
}

export const ThreatIntelPage: React.FC<ThreatIntelPageProps> = ({ onNavigate }) => {
  const { authFetch } = useAuth();
  const { socket } = useSocket();
  const { toast } = useToast();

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

  // Fetch overview metrics
  const fetchOverview = useCallback(async () => {
    setIsLoadingMetrics(true);
    try {
      const data = await getThreatIntelOverview(authFetch);
      setMetrics(data);
    } catch (err: any) {
      console.warn('Failed to fetch threat intel overview:', err);
    } finally {
      setIsLoadingMetrics(false);
    }
  }, [authFetch]);

  // Fetch indicators list
  const fetchIndicators = useCallback(async () => {
    setIsLoadingIndicators(true);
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
      console.warn('Failed to fetch indicators:', err);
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

  const handleDeleteIndicator = async (id: string, value: string) => {
    if (!window.confirm(`Permanently remove IOC indicator "${value}"?`)) {
      return;
    }
    try {
      await deleteIndicator(authFetch, id);
      toast.success(`Indicator "${value}" removed.`);
      fetchIndicators();
      fetchOverview();
    } catch (err: any) {
      toast.error(err.message || 'Failed to delete indicator');
    }
  };

  return (
    <div className="min-h-full space-y-6 p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto pb-24 md:pb-12">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <div className="p-2 rounded-lg bg-primary/10 text-primary">
              <Globe className="h-5 w-5" />
            </div>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
              Threat Intelligence
            </h1>
            <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-primary/10 text-primary border border-primary/20">
              Stage 13
            </span>
          </div>
          <p className="text-xs sm:text-sm text-muted-foreground mt-1">
            Offline-first indicator management, local feed ingestion, and automated event & alert reputation enrichment.
          </p>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-center">
          <button
            onClick={() => {
              fetchOverview();
              if (activeTab === 'inventory') fetchIndicators();
            }}
            className="h-9 px-3 rounded-lg border border-border bg-card hover:bg-muted text-muted-foreground hover:text-foreground text-xs font-semibold flex items-center gap-1.5 transition-colors shadow-sm"
            title="Refresh Intelligence Data"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${
                isLoadingMetrics || isLoadingIndicators ? 'animate-spin' : ''
              }`}
            />
            <span className="hidden sm:inline">Refresh</span>
          </button>

          <button
            onClick={() => setActiveTab('feeds')}
            className="h-9 px-3.5 rounded-lg border border-border bg-card hover:bg-muted text-foreground text-xs font-semibold flex items-center gap-1.5 transition-colors shadow-sm active:scale-[0.98]"
          >
            <Upload className="h-3.5 w-3.5" />
            <span>Import Feed</span>
          </button>

          <button
            onClick={() => handleOpenAddModal()}
            className="h-9 px-3.5 rounded-lg bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-bold flex items-center gap-1.5 transition-colors shadow-sm active:scale-[0.98]"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Add IOC</span>
          </button>
        </div>
      </div>

      {/* Instant IOC Quick Lookup Bar */}
      <QuickLookupCard
        onSelectIndicator={(indicator) => setSelectedIndicatorId(indicator._id)}
        onOpenAddModal={handleOpenAddModal}
      />

      {/* 4 Overview KPI Cards */}
      <ThreatIntelOverview metrics={metrics} isLoading={isLoadingMetrics} />

      {/* Tab Navigation */}
      <div className="flex items-center gap-1 border-b border-border text-xs font-semibold">
        <button
          onClick={() => setActiveTab('inventory')}
          className={`pb-3 px-4 flex items-center gap-2 transition-colors border-b-2 -mb-[1px] ${
            activeTab === 'inventory'
              ? 'border-primary text-primary font-bold'
              : 'border-transparent text-muted-foreground hover:text-foreground'
          }`}
        >
          <Layers className="h-4 w-4" />
          <span>IOC Inventory ({totalIndicators})</span>
        </button>

        <button
          onClick={() => setActiveTab('feeds')}
          className={`pb-3 px-4 flex items-center gap-2 transition-colors border-b-2 -mb-[1px] ${
            activeTab === 'feeds'
              ? 'border-primary text-primary font-bold'
              : 'border-transparent text-muted-foreground hover:text-foreground'
          }`}
        >
          <Rss className="h-4 w-4" />
          <span>Threat Feeds & Local Import ({metrics?.totalFeeds ?? 0})</span>
        </button>

        <button
          onClick={() => setActiveTab('enrichments')}
          className={`pb-3 px-4 flex items-center gap-2 transition-colors border-b-2 -mb-[1px] ${
            activeTab === 'enrichments'
              ? 'border-primary text-primary font-bold'
              : 'border-transparent text-muted-foreground hover:text-foreground'
          }`}
        >
          <Activity className="h-4 w-4" />
          <span>Recent Enrichments</span>
        </button>
      </div>

      {/* Tab Content */}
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
    </div>
  );
};
export default ThreatIntelPage;
