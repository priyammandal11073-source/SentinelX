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
} from '../components/icons';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/toast/ToastContext';
import { KpiSparklineCard } from '../components/dashboard/KpiSparklineCard';
import { AnimatedTabs, AnimatedTabPanel, SocPageHeader, ConfirmActionModal } from '../components/common';
import { getAccessibleVariants, socSectionVariants, useReducedMotionPreference } from '../lib/motion';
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

  const [pendingDeleteReportId, setPendingDeleteReportId] = useState<string | null>(null);
  const [isDeletingReport, setIsDeletingReport] = useState(false);

  // Handler: Delete Report
  const handleDeleteReport = (reportId: string) => {
    setPendingDeleteReportId(reportId);
  };

  const executeDeleteReport = async () => {
    if (!pendingDeleteReportId) return;
    setIsDeletingReport(true);
    try {
      await deleteReport(authFetch, pendingDeleteReportId);
      setReports((prev) => prev.filter((r) => r.report_id !== pendingDeleteReportId));
      toast.success(`Report ${pendingDeleteReportId} and stored artifact files were removed.`, 'Report Deleted');
      setPendingDeleteReportId(null);
    } catch (err: any) {
      toast.error(err.message || 'Failed to delete report', 'Delete Failed');
    } finally {
      setIsDeletingReport(false);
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

  const sectionVariants = getAccessibleVariants(socSectionVariants, isReduced);

  return (
    <div
      data-sx-scene="core"
      className="-m-6 min-h-[calc(100vh-3.5rem)] bg-transparent p-6 text-foreground relative flex flex-col space-y-6 sm:space-y-8 pb-16 transition-colors duration-200"
    >

      <div className="relative z-10 w-full space-y-6 sm:space-y-8">
        {/* Page Header */}
        <SocPageHeader
          eyebrow="Audit & Compliance"
          title="Reporting & Compliance Center"
          description="Compile executive security dossiers, export CSV and PDF reports with SHA-256 integrity checks, and audit live compliance control matrices."
          withDivider
          actions={
            <>
              <button
                type="button"
                onClick={() => {
                  fetchReportsHistory();
                  fetchComplianceData();
                }}
                disabled={isReportsLoading || isComplianceLoading}
                className="h-9 px-3.5 rounded-lg glass-pill text-foreground text-xs font-mono font-medium inline-flex items-center justify-center gap-1.5 whitespace-nowrap select-none leading-none transition-colors duration-150 cursor-pointer disabled:opacity-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--fg)]"
                title="Refresh Reports & Compliance"
              >
                <RefreshCw
                  className={cn(
                    "h-3.5 w-3.5 text-muted-foreground shrink-0",
                    (isReportsLoading || isComplianceLoading) && "animate-spin"
                  )}
                  strokeWidth={1.75}
                />
                <span className="hidden sm:inline">Refresh</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('CATALOG')}
                className="h-9 px-4 rounded-lg bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-semibold font-mono inline-flex items-center justify-center gap-1.5 whitespace-nowrap select-none leading-none transition-colors duration-150 shadow-xs cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--fg)]"
              >
                <Plus className="h-4 w-4 shrink-0" strokeWidth={1.75} />
                <span>Compile Dossier</span>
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
          custom={0.05}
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

        {/* Tab Navigation */}
        <div className="space-y-4">
          <AnimatedTabs
            layoutId="reports-tab-pill"
            ariaLabel="Reports and compliance tabs"
            activeId={activeTab}
            onChange={(tab) => setActiveTab(tab as TabType)}
            tabs={[
              { id: 'CATALOG', label: 'Report Catalog', icon: FileText, badge: 8 },
              {
                id: 'PREVIEW',
                label: 'Interactive Preview',
                icon: Eye,
                badge: reportPreview ? 1 : 0,
              },
              {
                id: 'HISTORY',
                label: 'Report Vault & History',
                icon: History,
                badge: reports.length,
              },
              {
                id: 'COMPLIANCE',
                label: 'Compliance Matrix',
                icon: ShieldCheck,
                badge: complianceControls.length,
              },
            ]}
          />

          {/* Tab Content Panes */}
          <AnimatedTabPanel activeKey={activeTab} className="pt-2">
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
          </AnimatedTabPanel>
        </div>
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

      <ConfirmActionModal
        isOpen={Boolean(pendingDeleteReportId)}
        title="Delete compliance report"
        description={`Permanently delete report ${pendingDeleteReportId || ''} and its stored artifact files?`}
        confirmLabel="Delete Report"
        variant="danger"
        isLoading={isDeletingReport}
        onConfirm={executeDeleteReport}
        onCancel={() => setPendingDeleteReportId(null)}
      />
    </div>
  );
};
