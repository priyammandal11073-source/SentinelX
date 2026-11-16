import React, { useState, useEffect, useCallback } from 'react';
import { motion } from 'motion/react';
import {
  FileText,
  ShieldCheck,
  History,
  Eye,
  RefreshCw,
  CheckCircle2,
  Download,
  Plus,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/toast/ToastContext';
import { SocAmbientBackdrop } from '../components/dashboard/SocAmbientBackdrop';
import { KpiSparklineCard } from '../components/dashboard/KpiSparklineCard';
import { useReducedMotionPreference } from '../lib/motion';
import { cn } from '../lib/utils';
import {
  previewReport,
  generateReport,
  getReports,
  downloadReportFile,
  deleteReport,
  getComplianceMatrix,
  updateComplianceControl,
} from '../services/api';
import {
  ReportType,
  TimeWindow,
  IGeneratedReport,
  IReportPreview,
  IComplianceControl,
  IComplianceMatrixStats,
  CoverageStatus,
} from '../types/reporting';

import { ReportBuilderTab } from '../components/reports/ReportBuilderTab';
import { ReportPreviewTab } from '../components/reports/ReportPreviewTab';
import { ReportHistoryTab } from '../components/reports/ReportHistoryTab';
import { ComplianceMatrixTab } from '../components/reports/ComplianceMatrixTab';
import { EditControlModal } from '../components/reports/EditControlModal';

interface ReportsCompliancePageProps {
  onNavigate?: (module: string) => void;
}

type TabType = 'CATALOG' | 'PREVIEW' | 'HISTORY' | 'COMPLIANCE';

export const ReportsCompliancePage: React.FC<ReportsCompliancePageProps> = () => {
  const { authFetch, user } = useAuth();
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
      const el = document.querySelector('main');
      if (el) {
        yOffset = el.scrollTop;
        const maxScroll = el.scrollHeight - el.clientHeight;
        if (maxScroll > 0) progress = Math.min(1, Math.max(0, el.scrollTop / maxScroll));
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

  // Active Tab State
  const [activeTab, setActiveTab] = useState<TabType>('CATALOG');

  // Report Builder State
  const [selectedType, setSelectedType] = useState<ReportType>('SOC_OVERVIEW');
  const [timeWindow, setTimeWindow] = useState<TimeWindow>('7d');
  const [customStart, setCustomStart] = useState<string>('');
  const [customEnd, setCustomEnd] = useState<string>('');
  const [isPreviewLoading, setIsPreviewLoading] = useState<boolean>(false);
  const [isGenerateLoading, setIsGenerateLoading] = useState<boolean>(false);

  // Preview & History State
  const [reportPreview, setReportPreview] = useState<IReportPreview | null>(null);
  const [reports, setReports] = useState<IGeneratedReport[]>([]);
  const [isReportsLoading, setIsReportsLoading] = useState<boolean>(false);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [downloadingFormat, setDownloadingFormat] = useState<string | null>(null);

  // Compliance State
  const [complianceControls, setComplianceControls] = useState<IComplianceControl[]>([]);
  const [complianceStats, setComplianceStats] = useState<IComplianceMatrixStats | null>(null);
  const [complianceDisclaimer, setComplianceDisclaimer] = useState<string>('');
  const [isComplianceLoading, setIsComplianceLoading] = useState<boolean>(false);

  // Edit Control Modal State
  const [selectedControlForEdit, setSelectedControlForEdit] = useState<IComplianceControl | null>(null);
  const [isEditModalOpen, setIsEditModalOpen] = useState<boolean>(false);
  const [isSavingControl, setIsSavingControl] = useState<boolean>(false);

  const canEditCompliance = user?.role === 'ADMIN' || user?.role === 'SOC_MANAGER';

  // Load Reports History
  const fetchReportsHistory = useCallback(async () => {
    setIsReportsLoading(true);
    try {
      const res = await getReports(authFetch, { limit: 100 });
      setReports(res.reports);
    } catch (err: any) {
      toast.error(err.message || 'Failed to fetch generated reports', 'Archive Error');
    } finally {
      setIsReportsLoading(false);
    }
  }, [authFetch, toast]);

  // Load Compliance Matrix
  const fetchComplianceData = useCallback(async () => {
    setIsComplianceLoading(true);
    try {
      const res = await getComplianceMatrix(authFetch);
      setComplianceControls(res.controls || []);
      setComplianceStats(res.stats || null);
      setComplianceDisclaimer(res.disclaimer || '');
    } catch (err: any) {
      toast.error(err.message || 'Failed to fetch compliance mappings', 'Compliance Error');
    } finally {
      setIsComplianceLoading(false);
    }
  }, [authFetch, toast]);

  useEffect(() => {
    fetchReportsHistory();
    fetchComplianceData();
  }, [fetchReportsHistory, fetchComplianceData]);

  // Handler: Live Preview
  const handlePreview = async () => {
    setIsPreviewLoading(true);
    try {
      const preview = await previewReport(authFetch, {
        report_type: selectedType,
        time_window: timeWindow,
        custom_start: timeWindow === 'custom' ? customStart : undefined,
        custom_end: timeWindow === 'custom' ? customEnd : undefined,
      });
      setReportPreview(preview);
      setActiveTab('PREVIEW');
      toast.success(
        `Generated real-time telemetry preview for ${preview.title}`,
        'Live Preview Compiled'
      );
    } catch (err: any) {
      toast.error(err.message || 'Unable to aggregate telemetry', 'Preview Failed');
    } finally {
      setIsPreviewLoading(false);
    }
  };

  // Handler: Generate Report & Artifacts
  const handleGenerate = async () => {
    setIsGenerateLoading(true);
    try {
      const newReport = await generateReport(authFetch, {
        report_type: selectedType,
        time_window: timeWindow,
        custom_start: timeWindow === 'custom' ? customStart : undefined,
        custom_end: timeWindow === 'custom' ? customEnd : undefined,
      });
      setReports((prev) => [newReport, ...prev]);
      setActiveTab('HISTORY');
      toast.success(
        `Successfully compiled and persisted ${newReport.report_id} with PDF, CSV, and JSON exports.`,
        'Dossier Saved'
      );
    } catch (err: any) {
      toast.error(err.message || 'Unable to compile report dossier', 'Generation Failed');
    } finally {
      setIsGenerateLoading(false);
    }
  };

  // Handler: Download Report File
  const handleDownload = async (reportId: string, format: 'pdf' | 'csv' | 'json') => {
    setDownloadingId(reportId);
    setDownloadingFormat(format);
    try {
      const { blob, fileName } = await downloadReportFile(authFetch, reportId, format);
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);

      toast.success(`Downloaded ${fileName} (${format.toUpperCase()})`, 'Download Complete');
    } catch (err: any) {
      toast.error(err.message || `Failed to download ${format.toUpperCase()}`, 'Download Failed');
    } finally {
      setDownloadingId(null);
      setDownloadingFormat(null);
    }
  };

  // Handler: Delete Report
  const handleDeleteReport = async (reportId: string) => {
    if (!window.confirm(`Are you sure you want to permanently delete report ${reportId}?`)) {
      return;
    }

    try {
      await deleteReport(authFetch, reportId);
      setReports((prev) => prev.filter((r) => r.report_id !== reportId));
      toast.success(`Report ${reportId} and stored artifact files were removed.`, 'Report Deleted');
    } catch (err: any) {
      toast.error(err.message || 'Failed to delete report', 'Delete Failed');
    }
  };

  // Handler: Update Control Mapping
  const handleSaveControl = async (
    controlId: string,
    payload: {
      framework: string;
      coverage_status?: CoverageStatus;
      rationale?: string;
      linked_rule_ids?: string[];
    }
  ) => {
    setIsSavingControl(true);
    try {
      const updated = await updateComplianceControl(authFetch, controlId, payload);
      setComplianceControls((prev) =>
        prev.map((c) =>
          c.framework === payload.framework && c.control_id === controlId
            ? { ...c, ...updated }
            : c
        )
      );
      setIsEditModalOpen(false);
      setSelectedControlForEdit(null);
      await fetchComplianceData(); // Refresh aggregated stats
      toast.success(`Safeguard ${controlId} coverage status successfully saved.`, 'Control Updated');
    } catch (err: any) {
      toast.error(err.message || 'Failed to update control mapping', 'Update Failed');
    } finally {
      setIsSavingControl(false);
    }
  };

  // Section reveal animation variants matching other pages
  const sectionVariants = {
    hidden: isReduced ? { opacity: 1, y: 0, scale: 1 } : { opacity: 0, y: 24, scale: 0.985 },
    visible: (customDelay: number = 0) => ({
      opacity: 1,
      y: 0,
      scale: 1,
      transition: { duration: 0.48, ease: [0.16, 1, 0.3, 1], delay: customDelay },
    }),
  };

  return (
    <div className="-m-6 min-h-[calc(100vh-3.5rem)] bg-[#F7F6F2] dark:bg-[#08090D] p-6 text-foreground relative flex flex-col space-y-6 sm:space-y-8 pb-16 transition-colors duration-200">
      {/* 60fps Ambient Backdrop */}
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
                <FileText className="h-5 w-5" />
              </div>
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
                Reporting & Compliance Center
              </h1>
              <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-primary/10 text-primary border border-primary/20">
                Stage 17
              </span>
            </div>
            <p className="text-xs sm:text-sm text-muted-foreground mt-1">
              Compile executive security dossiers, export RFC-4180 CSV / PDF-1.4 documents with SHA-256 integrity checks, and audit live-enriched compliance reference matrices.
            </p>
          </div>

          <div className="flex items-center gap-2 self-start sm:self-center">
            <motion.button
              whileHover={isReduced ? {} : { scale: 1.03, y: -1 }}
              whileTap={isReduced ? {} : { scale: 0.96, y: 1 }}
              onClick={() => {
                fetchReportsHistory();
                fetchComplianceData();
              }}
              disabled={isReportsLoading || isComplianceLoading}
              className="group relative overflow-hidden h-9 px-3 rounded-lg border border-border bg-card/80 hover:bg-muted text-muted-foreground hover:text-foreground text-xs font-semibold flex items-center gap-1.5 transition-colors shadow-sm cursor-pointer"
              title="Refresh Reports & Compliance"
            >
              <span className="absolute inset-0 w-full h-full bg-gradient-to-r from-transparent via-white/15 to-transparent -translate-x-full group-hover:translate-x-full transition-transform duration-700 pointer-events-none" />
              <RefreshCw
                className={cn(
                  "h-3.5 w-3.5 transition-transform duration-500 group-hover:rotate-180",
                  (isReportsLoading || isComplianceLoading) && "animate-spin"
                )}
              />
              <span className="hidden sm:inline">Refresh</span>
            </motion.button>

            <motion.button
              whileHover={isReduced ? {} : { scale: 1.03, y: -1 }}
              whileTap={isReduced ? {} : { scale: 0.96, y: 1 }}
              onClick={() => setActiveTab('CATALOG')}
              className="group relative overflow-hidden h-9 px-3.5 rounded-lg bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-bold flex items-center gap-1.5 transition-colors shadow-sm cursor-pointer"
            >
              <span className="absolute inset-0 w-full h-full bg-gradient-to-r from-transparent via-white/20 to-transparent -translate-x-full group-hover:translate-x-full transition-transform duration-700 pointer-events-none" />
              <Plus className="h-3.5 w-3.5 transition-transform duration-200 group-hover:rotate-90 group-hover:scale-110" />
              <span>Compile Dossier</span>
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
            title="Archived Reports"
            value={reports.length}
            icon={FileText}
            iconColor="#06B6D4"
            sparklineColor="#06B6D4"
            sparklineData={[2, 4, 3, 6, 8, 7, 10, reports.length || 1]}
            trend={{ value: 'Vault archive', isNeutral: true }}
            supportingText="Compiled dossiers in vault"
            onClick={() => setActiveTab('HISTORY')}
          />
          <KpiSparklineCard
            title="Reference Compliance"
            value={complianceStats?.overall_coverage_pct || 0}
            valueSuffix="%"
            icon={ShieldCheck}
            iconColor="#10B981"
            sparklineColor="#10B981"
            sparklineData={[
              45,
              52,
              58,
              64,
              70,
              75,
              complianceStats?.overall_coverage_pct || 80,
            ]}
            trend={{ value: 'NIST / CIS / ISO', isPositive: true }}
            supportingText="Weighted framework coverage"
            onClick={() => setActiveTab('COMPLIANCE')}
          />
          <KpiSparklineCard
            title="Implemented Controls"
            value={complianceStats?.implemented_count || 0}
            icon={CheckCircle2}
            iconColor="#38BDF8"
            sparklineColor="#38BDF8"
            sparklineData={[
              4,
              6,
              7,
              8,
              9,
              10,
              complianceStats?.implemented_count || 9,
            ]}
            trend={{ value: 'Operational', isPositive: true }}
            supportingText="Live telemetry verified"
            onClick={() => setActiveTab('COMPLIANCE')}
          />
          <KpiSparklineCard
            title="Export Formats"
            value={3}
            icon={Download}
            iconColor="#818CF8"
            sparklineColor="#818CF8"
            sparklineData={[3, 3, 3, 3, 3, 3, 3, 3]}
            trend={{ value: 'PDF, CSV, JSON', isNeutral: true }}
            supportingText="Zero-dependency local exports"
            onClick={() => setActiveTab('CATALOG')}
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
          {/* Navigation Tabs Bar with Segmented Spring Pill Indicator */}
          <div className="relative inline-flex items-center p-1 rounded-xl border border-border/80 dark:border-white/10 bg-card/70 dark:bg-zinc-900/70 backdrop-blur-sm select-none shadow-xs flex-wrap gap-1">
            {[
              { id: 'CATALOG', label: 'Report Catalog', icon: FileText, count: 8 },
              {
                id: 'PREVIEW',
                label: 'Interactive Preview',
                icon: Eye,
                count: reportPreview ? 1 : 0,
              },
              {
                id: 'HISTORY',
                label: 'Report Vault & History',
                icon: History,
                count: reports.length,
              },
              {
                id: 'COMPLIANCE',
                label: 'Compliance Matrix',
                icon: ShieldCheck,
                count: complianceControls.length,
              },
            ].map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;

              return (
                <motion.button
                  key={tab.id}
                  whileHover={{ scale: 1.03 }}
                  whileTap={{ scale: 0.95 }}
                  onClick={() => setActiveTab(tab.id as TabType)}
                  className={cn(
                    "relative z-10 rounded-lg px-3.5 py-1.5 text-xs font-mono font-medium transition-colors duration-150 flex items-center gap-2 cursor-pointer select-none whitespace-nowrap",
                    isActive
                      ? "text-white font-semibold"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  {isActive && (
                    <motion.div
                      layoutId="reports-nav-pill"
                      className="absolute inset-0 z-[-1] rounded-lg bg-[#E52D20] dark:bg-[#F04444] shadow-xs"
                      transition={{ type: 'spring', stiffness: 500, damping: 35 }}
                    />
                  )}
                  <Icon className="h-4 w-4" />
                  <span>{tab.label}</span>
                  <span className={cn(
                    "ml-1 text-[10px] font-mono px-1.5 py-0.5 rounded-full",
                    isActive ? "bg-white/20 text-white" : "bg-muted text-muted-foreground"
                  )}>
                    {tab.count}
                  </span>
                </motion.button>
              );
            })}
          </div>

          {/* Tab Content Panes */}
          <div className="pt-2">
            {activeTab === 'CATALOG' && (
              <ReportBuilderTab
                selectedType={selectedType}
                onSelectType={setSelectedType}
                timeWindow={timeWindow}
                onChangeTimeWindow={setTimeWindow}
                customStart={customStart}
                customEnd={customEnd}
                onChangeCustomStart={setCustomStart}
                onChangeCustomEnd={setCustomEnd}
                onPreview={handlePreview}
                onGenerate={handleGenerate}
                isPreviewLoading={isPreviewLoading}
                isGenerateLoading={isGenerateLoading}
              />
            )}

            {activeTab === 'PREVIEW' && (
              <ReportPreviewTab
                preview={reportPreview}
                isLoading={isPreviewLoading}
                onBackToBuilder={() => setActiveTab('CATALOG')}
                onGenerate={handleGenerate}
                isGenerateLoading={isGenerateLoading}
              />
            )}

            {activeTab === 'HISTORY' && (
              <ReportHistoryTab
                reports={reports}
                isLoading={isReportsLoading}
                onDownload={handleDownload}
                onDelete={handleDeleteReport}
                downloadingId={downloadingId}
                downloadingFormat={downloadingFormat}
              />
            )}

            {activeTab === 'COMPLIANCE' && (
              <ComplianceMatrixTab
                controls={complianceControls}
                stats={complianceStats}
                disclaimer={complianceDisclaimer}
                isLoading={isComplianceLoading}
                onEditControl={(ctrl) => {
                  setSelectedControlForEdit(ctrl);
                  setIsEditModalOpen(true);
                }}
                canEdit={canEditCompliance}
              />
            )}
          </div>
        </motion.div>
      </div>

      {/* Edit Control Mapping Modal */}
      <EditControlModal
        control={selectedControlForEdit}
        isOpen={isEditModalOpen}
        onClose={() => {
          setIsEditModalOpen(false);
          setSelectedControlForEdit(null);
        }}
        onSave={handleSaveControl}
        isSaving={isSavingControl}
      />
    </div>
  );
};
