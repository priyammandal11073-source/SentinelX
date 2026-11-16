import React, { useState } from 'react';
import { motion } from 'motion/react';
import {
  FileText,
  Calendar,
  Eye,
  Download,
  ShieldCheck,
  Activity,
  Layers,
  Cpu,
  Radio,
  FileSpreadsheet,
  Check,
  Clock,
  Sparkles,
} from 'lucide-react';
import {
  ReportType,
  TimeWindow,
  REPORT_CATALOG,
  ReportTypeCatalogItem,
} from '../../types/reporting';

interface ReportBuilderTabProps {
  selectedType: ReportType;
  onSelectType: (type: ReportType) => void;
  timeWindow: TimeWindow;
  onChangeTimeWindow: (window: TimeWindow) => void;
  customStart: string;
  customEnd: string;
  onChangeCustomStart: (start: string) => void;
  onChangeCustomEnd: (end: string) => void;
  onPreview: () => void;
  onGenerate: () => void;
  isPreviewLoading: boolean;
  isGenerateLoading: boolean;
}

const REPORT_ICONS: Record<ReportType, React.ElementType> = {
  SOC_OVERVIEW: Activity,
  ALERT_SUMMARY: Radio,
  INCIDENT_REPORT: ShieldCheck,
  ENDPOINT_HEALTH: Cpu,
  THREAT_INTELLIGENCE: Layers,
  DETECTION_COVERAGE: ShieldCheck,
  ANALYST_ACTIVITY: Clock,
  AUDIT_REPORT: FileSpreadsheet,
};

export const ReportBuilderTab: React.FC<ReportBuilderTabProps> = ({
  selectedType,
  onSelectType,
  timeWindow,
  onChangeTimeWindow,
  customStart,
  customEnd,
  onChangeCustomStart,
  onChangeCustomEnd,
  onPreview,
  onGenerate,
  isPreviewLoading,
  isGenerateLoading,
}) => {
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');

  const filteredCatalog = REPORT_CATALOG.filter((item) => {
    if (categoryFilter === 'ALL') return true;
    return item.category === categoryFilter;
  });

  const selectedCatalogItem =
    REPORT_CATALOG.find((c) => c.type === selectedType) || REPORT_CATALOG[0];

  return (
    <div className="space-y-6">
      {/* Catalog Filter Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 bg-card p-3.5 rounded-xl border border-border shadow-sm">
        <div>
          <h2 className="text-sm font-bold text-foreground tracking-tight">
            Select Report Template
          </h2>
          <p className="text-xs text-muted-foreground mt-0.5">
            Choose from 8 server-side aggregated telemetry reports with PDF, CSV, and JSON local exports.
          </p>
        </div>

        {/* Category Pills */}
        <div className="flex items-center gap-1 p-1 bg-muted/60 border border-border rounded-lg overflow-x-auto">
          {['ALL', 'OPERATIONAL', 'INCIDENTS', 'INFRASTRUCTURE', 'GOVERNANCE'].map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategoryFilter(cat)}
              className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-all whitespace-nowrap ${
                categoryFilter === cat
                  ? 'bg-primary text-primary-foreground shadow-sm'
                  : 'text-muted-foreground hover:text-foreground hover:bg-muted'
              }`}
            >
              {cat.charAt(0) + cat.slice(1).toLowerCase()}
            </button>
          ))}
        </div>
      </div>

      {/* Catalog Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {filteredCatalog.map((item: ReportTypeCatalogItem) => {
          const isSelected = selectedType === item.type;
          const Icon = REPORT_ICONS[item.type] || FileText;

          return (
            <motion.div
              key={item.type}
              whileHover={{ scale: 1.01 }}
              whileTap={{ scale: 0.99 }}
              onClick={() => onSelectType(item.type)}
              className={`relative cursor-pointer rounded-xl p-4 transition-all border flex flex-col justify-between shadow-sm hover:shadow-md ${
                isSelected
                  ? 'bg-primary/5 border-primary ring-1 ring-primary/40 dark:shadow-[0_0_20px_rgba(6,182,212,0.12)]'
                  : 'bg-card hover:bg-card/90 border-border hover:border-primary/40'
              }`}
            >
              <div>
                <div className="flex items-start justify-between mb-3">
                  <div
                    className={`p-2.5 rounded-lg border transition-colors ${
                      isSelected
                        ? 'bg-primary/15 text-primary border-primary/30'
                        : 'bg-muted text-muted-foreground border-border'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                  </div>
                  <span
                    className={`text-[10px] uppercase font-mono px-2 py-0.5 rounded-full border ${
                      isSelected
                        ? 'bg-primary/15 text-primary border-primary/30 font-bold'
                        : 'bg-muted text-muted-foreground border-border'
                    }`}
                  >
                    {item.tag}
                  </span>
                </div>

                <h3 className="text-sm font-bold text-foreground mb-1 tracking-tight">
                  {item.title}
                </h3>
                <p className="text-xs text-muted-foreground line-clamp-2 leading-relaxed">
                  {item.description}
                </p>
              </div>

              <div className="mt-4 pt-3 border-t border-border flex items-center justify-between text-[11px]">
                <span className="text-muted-foreground truncate max-w-[170px]">
                  Audience:{' '}
                  <span className="text-foreground font-semibold">{item.recommendedAudience}</span>
                </span>
                {isSelected && (
                  <span className="flex items-center text-primary font-mono text-[11px] font-bold gap-1 shrink-0">
                    <Check className="w-3.5 h-3.5" />
                    Selected
                  </span>
                )}
              </div>
            </motion.div>
          );
        })}
      </div>

      {/* Report Configuration & Export Toolbar */}
      <div className="p-5 rounded-xl bg-card border border-border shadow-sm space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          {/* Time Window Selectors */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-foreground flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5 text-primary" />
              Reporting Time Window
            </label>
            <div className="flex flex-wrap items-center gap-2">
              {[
                { id: '24h', label: 'Last 24 Hours' },
                { id: '7d', label: 'Last 7 Days' },
                { id: '30d', label: 'Last 30 Days' },
                { id: '90d', label: 'Last 90 Days' },
                { id: 'custom', label: 'Custom Range' },
              ].map((opt) => (
                <motion.button
                  key={opt.id}
                  type="button"
                  whileHover={{ scale: 1.03 }}
                  whileTap={{ scale: 0.95 }}
                  onClick={() => onChangeTimeWindow(opt.id as TimeWindow)}
                  className={`group relative overflow-hidden h-8 px-3 text-xs font-semibold rounded-lg transition-all border cursor-pointer ${
                    timeWindow === opt.id
                      ? 'bg-primary text-primary-foreground border-primary shadow-sm'
                      : 'bg-background text-muted-foreground border-border hover:text-foreground hover:bg-muted'
                  }`}
                >
                  <span className="absolute inset-0 w-full h-full bg-gradient-to-r from-transparent via-white/15 to-transparent -translate-x-full group-hover:translate-x-full transition-transform duration-700 pointer-events-none" />
                  <span className="relative z-10">{opt.label}</span>
                </motion.button>
              ))}
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex items-center gap-2.5 pt-2 lg:pt-0 self-end lg:self-center">
            <motion.button
              whileHover={{ scale: 1.03, y: -1 }}
              whileTap={{ scale: 0.95 }}
              type="button"
              onClick={onPreview}
              disabled={isPreviewLoading || isGenerateLoading}
              className="group relative overflow-hidden h-9 px-4 rounded-lg bg-card hover:bg-muted text-foreground text-xs font-semibold border border-border transition-all shadow-sm flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
            >
              <span className="absolute inset-0 w-full h-full bg-gradient-to-r from-transparent via-white/15 to-transparent -translate-x-full group-hover:translate-x-full transition-transform duration-700 pointer-events-none" />
              <Eye className="w-3.5 h-3.5 text-primary relative z-10" />
              <span className="relative z-10">{isPreviewLoading ? 'Generating Preview...' : 'Live Preview'}</span>
            </motion.button>

            <motion.button
              whileHover={{ scale: 1.03, y: -1 }}
              whileTap={{ scale: 0.95 }}
              type="button"
              onClick={onGenerate}
              disabled={isPreviewLoading || isGenerateLoading}
              className="group relative overflow-hidden h-9 px-4 rounded-lg bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-bold transition-all shadow-sm flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
            >
              <span className="absolute inset-0 w-full h-full bg-gradient-to-r from-transparent via-white/20 to-transparent -translate-x-full group-hover:translate-x-full transition-transform duration-700 pointer-events-none" />
              <Download className="w-3.5 h-3.5 relative z-10 transition-transform duration-200 group-hover:translate-y-0.5" />
              <span className="relative z-10">{isGenerateLoading ? 'Compiling Dossier...' : 'Generate & Export'}</span>
            </motion.button>
          </div>
        </div>

        {/* Custom Range Date Pickers */}
        {timeWindow === 'custom' && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="pt-3 border-t border-border flex flex-wrap items-center gap-3 text-xs"
          >
            <div className="flex items-center gap-2">
              <span className="text-muted-foreground font-medium">Start Date:</span>
              <input
                type="date"
                value={customStart}
                onChange={(e) => onChangeCustomStart(e.target.value)}
                className="bg-background border border-border rounded-lg px-2.5 py-1 text-foreground focus:outline-none focus:ring-1 focus:ring-primary text-xs"
              />
            </div>
            <div className="flex items-center gap-2">
              <span className="text-muted-foreground font-medium">End Date:</span>
              <input
                type="date"
                value={customEnd}
                onChange={(e) => onChangeCustomEnd(e.target.value)}
                className="bg-background border border-border rounded-lg px-2.5 py-1 text-foreground focus:outline-none focus:ring-1 focus:ring-primary text-xs"
              />
            </div>
          </motion.div>
        )}

        {/* Selected Plan Summary Banner */}
        <div className="p-3 bg-muted/40 border border-border rounded-lg flex items-center justify-between text-xs">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-primary shrink-0" />
            <span className="text-muted-foreground">
              Ready to compile{' '}
              <strong className="text-foreground">{selectedCatalogItem.title}</strong> covering{' '}
              <strong className="text-primary font-mono">{timeWindow.toUpperCase()}</strong>.
            </span>
          </div>
          <span className="text-[11px] text-muted-foreground font-mono hidden sm:inline">
            Export formats: PDF-1.4, CSV, JSON
          </span>
        </div>
      </div>
    </div>
  );
};
