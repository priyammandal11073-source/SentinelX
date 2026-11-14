import React, { useState, useEffect } from 'react';
import {
  Rss,
  Upload,
  CheckCircle2,
  RefreshCw,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { getThreatFeeds, importThreatFeed } from '../../services/api';
import {
  IThreatFeed,
  ImportFeedPayload,
  IndicatorClassification,
  IndicatorSeverity,
} from '../../types/threatIntel';

interface ThreatFeedsTabProps {
  onImportComplete: () => void;
}

export const ThreatFeedsTab: React.FC<ThreatFeedsTabProps> = ({ onImportComplete }) => {
  const { authFetch } = useAuth();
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

  return (
    <div className="space-y-6">
      {/* Offline-First Feed Importer */}
      <div className="rounded-xl border border-border bg-card/60 backdrop-blur-md p-5 shadow-sm space-y-4">
        <div>
          <h3 className="text-sm font-bold text-foreground flex items-center gap-2">
            <Upload className="h-4 w-4 text-primary" />
            Offline-First Local Threat Feed Importer
          </h3>
          <p className="text-xs text-muted-foreground mt-0.5">
            Ingest threat observables directly from local CSV, JSON arrays, or STIX 2.1 bundles with automatic deduplication.
          </p>
        </div>

        {importResult && (
          <div className="p-4 rounded-xl border border-emerald-500/30 bg-emerald-500/10 dark:bg-emerald-950/20 text-xs space-y-2">
            <div className="flex items-center gap-2 text-emerald-400 font-bold">
              <CheckCircle2 className="h-4 w-4" />
              <span>Import Run Completed Successfully</span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 font-mono text-[11px] pt-1">
              <div className="p-2 rounded bg-background/50 border border-border">
                Added: <strong className="text-emerald-400">{importResult.added}</strong>
              </div>
              <div className="p-2 rounded bg-background/50 border border-border">
                Updated: <strong className="text-primary">{importResult.updated}</strong>
              </div>
              <div className="p-2 rounded bg-background/50 border border-border">
                Skipped: <strong className="text-muted-foreground">{importResult.skipped}</strong>
              </div>
              <div className="p-2 rounded bg-background/50 border border-border">
                Errors: <strong className="text-red-400">{importResult.errors}</strong>
              </div>
            </div>
            {importResult.errorSamples && importResult.errorSamples.length > 0 && (
              <div className="text-[11px] text-red-400 font-mono">
                Samples: {importResult.errorSamples.slice(0, 3).join('; ')}
              </div>
            )}
          </div>
        )}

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
                className="w-full h-9 rounded-lg border border-border bg-background px-3 text-foreground focus:outline-none focus:ring-1 focus:ring-primary font-mono"
              />
            </div>

            <div className="space-y-1.5">
              <label className="font-sans font-semibold text-foreground">Data Format</label>
              <select
                value={format}
                onChange={(e) => setFormat(e.target.value as any)}
                className="w-full h-9 rounded-lg border border-border bg-background px-2.5 text-foreground focus:outline-none focus:ring-1 focus:ring-primary font-sans"
              >
                <option value="csv">CSV (Comma-Separated)</option>
                <option value="json">JSON Array</option>
                <option value="stix">STIX 2.1 Bundle</option>
              </select>
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="font-sans font-semibold text-foreground">Description (Optional)</label>
            <input
              type="text"
              value={feedDescription}
              onChange={(e) => setFeedDescription(e.target.value)}
              placeholder="e.g. Critical Ransomware and APT C2 IP/Domain feed from local incident triage"
              className="w-full h-9 rounded-lg border border-border bg-background px-3 text-foreground focus:outline-none focus:ring-1 focus:ring-primary font-mono"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="space-y-1.5">
              <label className="font-sans font-semibold text-foreground">Default Classification</label>
              <select
                value={defaultClassification}
                onChange={(e) => setDefaultClassification(e.target.value as any)}
                className="w-full h-9 rounded-lg border border-border bg-background px-2.5 text-foreground focus:outline-none focus:ring-1 focus:ring-primary font-sans"
              >
                <option value="malware">Malware</option>
                <option value="c2">Command & Control (C2)</option>
                <option value="phishing">Phishing</option>
                <option value="ransomware">Ransomware</option>
                <option value="scanner">Scanner / Recon</option>
                <option value="suspicious">Suspicious</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="font-sans font-semibold text-foreground">Default Severity</label>
              <select
                value={defaultSeverity}
                onChange={(e) => setDefaultSeverity(e.target.value as any)}
                className="w-full h-9 rounded-lg border border-border bg-background px-2.5 text-foreground focus:outline-none focus:ring-1 focus:ring-primary font-sans"
              >
                <option value="critical">Critical</option>
                <option value="high">High</option>
                <option value="medium">Medium</option>
                <option value="low">Low</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="font-sans font-semibold text-foreground">
                Default Confidence: {defaultConfidence}%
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

          {/* File Upload or Raw Paste */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="font-sans font-semibold text-foreground">
                Upload File or Paste Payload Content
              </label>
              <label className="cursor-pointer inline-flex items-center gap-1.5 text-xs text-primary hover:underline">
                <Upload className="h-3.5 w-3.5" />
                <span>Browse File (.csv, .json, .stix)</span>
                <input
                  type="file"
                  accept=".csv,.json,.stix"
                  onChange={handleFileUpload}
                  className="hidden"
                />
              </label>
            </div>

            <textarea
              rows={5}
              required
              value={rawPayload}
              onChange={(e) => setRawPayload(e.target.value)}
              placeholder={
                format === 'csv'
                  ? 'type,value,classification,severity\nipv4,198.51.100.22,c2,high\ndomain,malicious-c2.org,malware,critical'
                  : format === 'json'
                  ? '[{"type":"domain","value":"evil-beacon.ru","classification":"c2","severity":"critical"}]'
                  : '{"type":"bundle","objects":[{"type":"indicator","pattern":"[ipv4-addr:value = \'198.51.100.99\']"}]}'
              }
              className="w-full rounded-lg border border-border bg-background p-3 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary font-mono shadow-inner"
            />
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={isImporting || !rawPayload.trim() || !feedName.trim()}
              className="h-9 px-4 rounded-lg bg-primary hover:bg-primary/90 text-primary-foreground font-semibold text-xs flex items-center gap-2 transition-colors disabled:opacity-50 shadow-sm active:scale-[0.98]"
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
            </button>
          </div>
        </form>
      </div>

      {/* Configured Feeds Inventory & History */}
      <div className="rounded-xl border border-border bg-card/60 backdrop-blur-md overflow-hidden shadow-sm">
        <div className="p-4 border-b border-border bg-muted/30 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Rss className="h-4 w-4 text-primary" />
            <h4 className="text-xs font-bold font-sans uppercase tracking-wider text-foreground">
              Configured Threat Feeds ({feeds.length})
            </h4>
          </div>
          <button
            onClick={loadFeeds}
            className="p-1.5 rounded-lg border border-border bg-background hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
            title="Refresh Feeds"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isLoading ? 'animate-spin' : ''}`} />
          </button>
        </div>

        {feeds.length === 0 ? (
          <div className="p-8 text-center text-muted-foreground text-xs font-mono">
            No local threat feeds imported yet. Ingest your first feed above.
          </div>
        ) : (
          <div className="divide-y divide-border/60 font-mono text-xs">
            {feeds.map((feed) => (
              <div key={feed._id} className="p-4 space-y-3 hover:bg-muted/20 transition-colors">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-foreground text-sm font-sans">{feed.name}</span>
                      <span className="px-2 py-0.5 rounded text-[10px] font-semibold uppercase bg-primary/10 text-primary border border-primary/20">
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
                      {feed.totalIndicators.toLocaleString()}
                    </span>{' '}
                    <span className="text-muted-foreground text-[11px]">IOCs active</span>
                  </div>
                </div>

                {/* Import stats */}
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-muted-foreground pt-1 border-t border-border/40">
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
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
