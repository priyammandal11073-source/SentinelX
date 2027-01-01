import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Rss,
  Upload,
  CheckCircle2,
  RefreshCw,
  FileCode,
} from '../icons';
import { useAuth } from '../../context/AuthContext';
import { getThreatFeeds, importThreatFeed } from '../../services/api';
import {
  IThreatFeed,
  ImportFeedPayload,
  IndicatorClassification,
  IndicatorSeverity,
} from '../../types/threatIntel';
import { AnimatedSelect } from '../common/AnimatedSelect';
import { AnimatedCounter } from '../common';
import { useReducedMotionPreference } from '../../lib/motion';

interface ThreatFeedsTabProps {
  onImportComplete: () => void;
}

export const ThreatFeedsTab: React.FC<ThreatFeedsTabProps> = ({ onImportComplete }) => {
  const { authFetch } = useAuth();
  const isReduced = useReducedMotionPreference();
  const [feeds, setFeeds] = useState<IThreatFeed[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  // Import form state
  const [feedName, setFeedName] = useState('');
  const [feedDescription, setFeedDescription] = useState('');
  const [format, setFormat] = useState<'csv' | 'json' | 'stix'>('csv');
  const [rawPayload, setRawPayload] = useState('');
  const [defaultClassification, setDefaultClassification] =
    useState<IndicatorClassification>('malware');
  const [defaultSeverity, setDefaultSeverity] = useState<IndicatorSeverity>('high');
  const [defaultConfidence, setDefaultConfidence] = useState<number>(80);
  const [isImporting, setIsImporting] = useState(false);
  const [importResult, setImportResult] = useState<{
    added: number;
    updated: number;
    skipped: number;
    errors: number;
    errorSamples?: string[];
  } | null>(null);

  const loadFeeds = async () => {
    setIsLoading(true);
    try {
      const data = await getThreatFeeds(authFetch);
      setFeeds(data);
    } catch (err: any) {
      console.warn('Failed to load threat feeds:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadFeeds();
  }, []);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!feedName) {
      setFeedName(file.name.replace(/\.[^/.]+$/, ''));
    }

    if (file.name.endsWith('.csv')) {
      setFormat('csv');
    } else if (file.name.endsWith('.json') || file.name.endsWith('.stix')) {
      setFormat(file.name.endsWith('.stix') ? 'stix' : 'json');
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      const content = event.target?.result as string;
      setRawPayload(content);
    };
    reader.readAsText(file);
  };

  const handleImportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!feedName.trim()) {
      alert('Please enter a Feed Name.');
      return;
    }
    if (!rawPayload.trim()) {
      alert('Please provide payload data via file upload or paste.');
      return;
    }

    setIsImporting(true);
    setImportResult(null);

    const payload: ImportFeedPayload = {
      name: feedName.trim(),
      description: feedDescription.trim() || undefined,
      format,
      sourceType: 'file_upload',
      rawPayload,
      defaultClassification,
      defaultSeverity,
      defaultConfidence,
    };

    try {
      const res = await importThreatFeed(authFetch, payload);
      setImportResult(res.stats);
      setRawPayload('');
      loadFeeds();
      onImportComplete();
    } catch (err: any) {
      alert(err.message || 'Import failed');
    } finally {
      setIsImporting(false);
    }
  };

  const formatOptions = [
    { value: 'csv', label: 'CSV (Comma-Separated)' },
    { value: 'json', label: 'JSON Array' },
    { value: 'stix', label: 'STIX 2.1 Bundle' },
  ];

  const classificationOptions = [
    { value: 'malware', label: 'Malware' },
    { value: 'c2', label: 'Command & Control (C2)' },
    { value: 'phishing', label: 'Phishing' },
    { value: 'ransomware', label: 'Ransomware' },
    { value: 'scanner', label: 'Scanner / Recon' },
    { value: 'suspicious', label: 'Suspicious' },
  ];

  const severityOptions = [
    { value: 'critical', label: 'Critical' },
    { value: 'high', label: 'High' },
    { value: 'medium', label: 'Medium' },
    { value: 'low', label: 'Low' },
    { value: 'info', label: 'Info' },
  ];

  return (
    <div className="space-y-6">
      {/* Offline-First Feed Importer */}
      <div className="soc-card rounded-xl border border-[#4A111A]/20 dark:border-[#FFF0DC]/10 p-5 sm:p-6 shadow-xs space-y-4 select-none">
        <div>
          <h3 className="text-sm font-bold text-foreground flex items-center gap-2">
            <span className="w-7 h-7 rounded-lg flex items-center justify-center bg-primary/10 text-primary border border-[var(--line)]">
              <Upload className="h-3.5 w-3.5" />
            </span>
            Offline-First Local Threat Feed Importer
          </h3>
          <p className="text-xs text-muted-foreground mt-1">
            Ingest threat observables directly from local CSV, JSON arrays, or STIX 2.1 bundles with automatic deduplication.
          </p>
        </div>

        <AnimatePresence>
          {importResult && (
            <motion.div
              initial={isReduced ? { opacity: 1 } : { opacity: 0, y: -6, scale: 0.99 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={isReduced ? { opacity: 1 } : { opacity: 0, y: -6, scale: 0.99 }}
              className="p-4 rounded-xl border border-emerald-700/25 dark:border-[#2BD48D]/30 bg-emerald-700/10 dark:bg-[#2BD48D]/10 text-xs space-y-2"
            >
              <div className="flex items-center gap-2 text-emerald-800 dark:text-[#2BD48D] font-bold">
                <CheckCircle2 className="h-4 w-4" />
                <span>Import Run Completed Successfully</span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 font-mono text-[11px] pt-1">
                <div className="p-2 rounded-lg bg-surface-elevated/70 border border-border">
                  Added: <strong className="text-emerald-700 dark:text-[#2BD48D]"><AnimatedCounter value={importResult.added} /></strong>
                </div>
                <div className="p-2 rounded-lg bg-surface-elevated/70 border border-border">
                  Updated: <strong className="text-sky-700 dark:text-[#38BDF8]"><AnimatedCounter value={importResult.updated} /></strong>
                </div>
                <div className="p-2 rounded-lg bg-surface-elevated/70 border border-border">
                  Skipped: <strong className="text-muted-foreground"><AnimatedCounter value={importResult.skipped} /></strong>
                </div>
                <div className="p-2 rounded-lg bg-surface-elevated/70 border border-border">
                  Errors: <strong className="text-[#790B13] dark:text-[#FF8A98]"><AnimatedCounter value={importResult.errors} /></strong>
                </div>
              </div>
              {importResult.errorSamples && importResult.errorSamples.length > 0 && (
                <div className="text-[11px] text-[#790B13] dark:text-[#FF8A98] font-mono">
                  Samples: {importResult.errorSamples.slice(0, 3).join('; ')}
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>

        <form onSubmit={handleImportSubmit} className="space-y-4 text-xs font-mono">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="space-y-1.5 sm:col-span-2">
              <label className="font-sans font-semibold text-foreground">Feed Name *</label>
              <input
                type="text"
                required
                value={feedName}
                onChange={(e) => setFeedName(e.target.value)}
                placeholder="e.g. CISA-AA24-Known-Exploited-Vulnerabilities"
                className="w-full h-9 rounded-xl border border-border bg-background px-3 text-foreground focus:outline-none focus:ring-1 focus:ring-primary font-mono shadow-inner"
              />
            </div>

            <div className="space-y-1.5">
              <label className="font-sans font-semibold text-foreground">Data Format</label>
              <AnimatedSelect
                value={format}
                onChange={(val) => setFormat(val as any)}
                options={formatOptions}
                aria-label="Feed format"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="font-sans font-semibold text-foreground">Description (Optional)</label>
            <input
              type="text"
              value={feedDescription}
              onChange={(e) => setFeedDescription(e.target.value)}
              placeholder="e.g. Critical Ransomware and APT C2 IP/Domain feed from local incident triage"
              className="w-full h-9 rounded-xl border border-border bg-background px-3 text-foreground focus:outline-none focus:ring-1 focus:ring-primary font-mono shadow-inner"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="space-y-1.5">
              <label className="font-sans font-semibold text-foreground">Default Classification</label>
              <AnimatedSelect
                value={defaultClassification}
                onChange={(val) => setDefaultClassification(val as any)}
                options={classificationOptions}
                aria-label="Default classification"
              />
            </div>

            <div className="space-y-1.5">
              <label className="font-sans font-semibold text-foreground">Default Severity</label>
              <AnimatedSelect
                value={defaultSeverity}
                onChange={(val) => setDefaultSeverity(val as any)}
                options={severityOptions}
                aria-label="Default severity"
              />
            </div>

            <div className="space-y-1.5">
              <label className="font-sans font-semibold text-foreground">
                Default Confidence ({defaultConfidence}%)
              </label>
              <input
                type="range"
                min="0"
                max="100"
                value={defaultConfidence}
                onChange={(e) => setDefaultConfidence(Number(e.target.value))}
                className="w-full accent-primary h-9"
              />
            </div>
          </div>

          {/* File Upload Option */}
          <div className="space-y-1.5">
            <label className="font-sans font-semibold text-foreground">Upload Local Feed File</label>
            <div className="flex items-center gap-3">
              <input
                type="file"
                accept=".csv,.json,.stix,.txt"
                onChange={handleFileUpload}
                className="text-xs file:mr-3 file:py-1.5 file:px-3 file:rounded-xl file:border-0 file:text-xs file:font-semibold file:bg-surface-elevated file:text-foreground hover:file:bg-surface cursor-pointer"
              />
              <span className="text-muted-foreground text-[11px] font-sans">
                (Auto-detects format from .csv, .json, or .stix)
              </span>
            </div>
          </div>

          {/* Raw Payload Textarea */}
          <div className="space-y-1.5">
            <label className="font-sans font-semibold text-foreground flex items-center justify-between">
              <span>Feed Data Payload *</span>
              <span className="text-muted-foreground font-normal text-[11px]">
                {rawPayload.length} bytes loaded
              </span>
            </label>
            <textarea
              rows={6}
              value={rawPayload}
              onChange={(e) => setRawPayload(e.target.value)}
              placeholder={
                format === 'csv'
                  ? 'type,value,classification,severity\nipv4,198.51.100.22,c2,high\ndomain,malicious-c2.org,malware,critical'
                  : format === 'json'
                  ? '[{"type":"domain","value":"evil-beacon.ru","classification":"c2","severity":"critical"}]'
                  : '{"type":"bundle","objects":[{"type":"indicator","pattern":"[ipv4-addr:value = \'198.51.100.99\']"}]}'
              }
              className="w-full rounded-xl border border-border bg-background p-3 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary font-mono shadow-inner"
            />
          </div>

          <div className="flex justify-end">
            <motion.button
              whileTap={isReduced ? {} : { scale: 0.97 }}
              type="submit"
              disabled={isImporting || !rawPayload.trim() || !feedName.trim()}
              className="h-9 px-4 rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground font-semibold text-xs flex items-center gap-2 transition-colors disabled:opacity-50 shadow-sm cursor-pointer"
            >
              {isImporting ? (
                <>
                  <div className="h-3.5 w-3.5 border-2 border-primary-foreground border-t-transparent rounded-full animate-spin" />
                  <span>Processing Ingestion...</span>
                </>
              ) : (
                <>
                  <Upload className="h-3.5 w-3.5" />
                  <span>Execute Feed Ingestion</span>
                </>
              )}
            </motion.button>
          </div>
        </form>
      </div>

      {/* Configured Feeds Inventory & History */}
      <div className="soc-card rounded-xl border border-[#4A111A]/20 dark:border-[#FFF0DC]/10 overflow-hidden shadow-xs">
        <div className="p-4 border-b border-[#4A111A]/20 dark:border-[#FFF0DC]/[0.06] bg-[#0B090A]/[0.02] dark:bg-[#FFF0DC]/[0.02] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="w-6 h-6 rounded-lg flex items-center justify-center bg-[#4A111A]/10 text-[#4A111A] border border-[#4A111A]/20">
              <Rss className="h-3 w-3" />
            </span>
            <h4 className="text-xs font-bold font-sans uppercase tracking-wider text-foreground">
              Configured Threat Feeds (<AnimatedCounter value={feeds.length} />)
            </h4>
          </div>
          <motion.button
            whileTap={isReduced ? {} : { scale: 0.95 }}
            onClick={loadFeeds}
            className="p-1.5 rounded-lg border border-border bg-surface-elevated hover:bg-surface text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
            title="Refresh Feeds"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isLoading ? 'animate-spin text-primary' : ''}`} />
          </motion.button>
        </div>

        {feeds.length === 0 ? (
          <div className="p-8 text-center text-muted-foreground text-xs font-mono">
            No local threat feeds imported yet. Ingest your first feed above.
          </div>
        ) : (
          <div className="divide-y divide-[#4A111A]/15/60 dark:divide-[#FFF0DC]/[0.04] font-mono text-xs">
            {feeds.map((feed, idx) => (
              <motion.div
                key={feed._id}
                initial={isReduced ? { opacity: 1 } : { opacity: 0, y: 3 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.2, delay: idx * 0.03, ease: [0.16, 1, 0.3, 1] }}
                className="p-4 space-y-3 hover:bg-[#790B13]/[0.02] dark:hover:bg-[#FFF0DC]/[0.03] transition-colors"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-foreground text-sm font-sans flex items-center gap-1.5">
                        <FileCode className="h-4 w-4 text-muted-foreground" />
                        {feed.name}
                      </span>
                      <span className="px-2 py-0.5 rounded text-[10px] font-semibold uppercase bg-primary/10 text-primary border border-[var(--line)]">
                        {feed.format}
                      </span>
                      <span className="px-2 py-0.5 rounded text-[10px] font-semibold uppercase bg-muted text-muted-foreground">
                        {feed.status}
                      </span>
                    </div>
                    {feed.description && (
                      <p className="text-xs text-muted-foreground font-sans">{feed.description}</p>
                    )}
                  </div>

                  <div className="text-right sm:self-center">
                    <span className="text-foreground font-bold text-sm">
                      <AnimatedCounter value={feed.totalIndicators} />
                    </span>{' '}
                    <span className="text-muted-foreground text-[11px]">IOCs active</span>
                  </div>
                </div>

                {/* Import stats */}
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-muted-foreground pt-1 border-t border-[#4A111A]/20/40 dark:border-[#FFF0DC]/[0.04]">
                  <span>
                    Last Ingested:{' '}
                    <strong className="text-foreground">
                      {feed.lastImportedAt ? new Date(feed.lastImportedAt).toLocaleString() : 'Never'}
                    </strong>
                  </span>
                  {feed.lastImportStats && (
                    <span>
                      Last Run Stats: +{feed.lastImportStats.added} added, ~
                      {feed.lastImportStats.updated} updated, -{feed.lastImportStats.skipped} skipped
                    </span>
                  )}
                  <span>Runs recorded: {feed.importHistory?.length || 0}</span>
                </div>
              </motion.div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
