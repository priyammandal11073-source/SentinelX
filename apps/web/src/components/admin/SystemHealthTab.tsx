import React from 'react';
import {
  Server,
  Database,
  Cpu,
  HardDrive,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Clock,
  Layers,
} from '../icons';
import { SystemHealthData } from '../../types/admin';

interface SystemHealthTabProps {
  health: SystemHealthData | null;
  onRefresh: () => void;
  isLoading: boolean;
}

export const SystemHealthTab: React.FC<SystemHealthTabProps> = ({
  health,
  onRefresh,
  isLoading,
}) => {
  if (!health) {
    return (
      <div className="p-12 text-center text-muted-foreground flex flex-col items-center justify-center gap-2">
        <div className="h-6 w-6 border-2 border-primary border-t-transparent rounded-full animate-spin" />
        <span>Collecting system diagnostics...</span>
      </div>
    );
  }

  const isDbConnected = health.database.status === 'CONNECTED';
  const isDetectionOnline = health.detection_engine.status === 'ONLINE';

  const heapPercent = Math.min(
    100,
    Math.round((health.api.memory.heap_used_mb / health.api.memory.heap_total_mb) * 100) || 0
  );

  return (
    <div className="space-y-6">
      {/* Diagnostics Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-xl border border-border bg-card shadow-sm">
        <div>
          <h3 className="text-sm font-bold text-foreground">Infrastructure Diagnostics & Health</h3>
          <p className="text-xs text-muted-foreground">
            Real-time status of backend API process, database clusters, detection microservice, and storage.
          </p>
        </div>

        <button
          onClick={onRefresh}
          disabled={isLoading}
          className="h-9 px-3.5 rounded-lg border border-border bg-card hover:bg-muted text-foreground text-xs font-semibold flex items-center gap-1.5 transition-colors shadow-sm self-start sm:self-auto"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${isLoading ? 'animate-spin' : ''}`} />
          <span>Refresh Diagnostics</span>
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* API Server Node Process Card */}
        <div className="p-5 rounded-xl border border-border bg-card shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-lg bg-primary/10 text-primary">
                <Server className="h-5 w-5" />
              </div>
              <div>
                <h4 className="text-sm font-bold text-foreground">API Server Process</h4>
                <p className="text-xs text-muted-foreground">Node.js Express Application Core</p>
              </div>
            </div>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md font-mono text-xs font-bold bg-emerald-700/12 text-emerald-800 dark:bg-[#2BD48D]/15 dark:text-[#2BD48D] border border-emerald-700/25 dark:border-[#2BD48D]/30">
              <span className="h-2 w-2 rounded-full bg-emerald-600 dark:bg-[#2BD48D]" />
              {health.api.status}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3 text-xs pt-2">
            <div className="p-3 rounded-lg border border-border bg-background">
              <div className="text-muted-foreground text-[11px] flex items-center gap-1">
                <Clock className="h-3 w-3" /> Uptime
              </div>
              <div className="font-mono font-bold text-foreground text-sm mt-0.5">
                {health.api.uptime_formatted}
              </div>
              <div className="text-[10px] text-muted-foreground mt-0.5">
                {health.api.uptime_seconds.toLocaleString()} seconds
              </div>
            </div>

            <div className="p-3 rounded-lg border border-border bg-background">
              <div className="text-muted-foreground text-[11px] flex items-center gap-1">
                <Cpu className="h-3 w-3" /> Node Runtime
              </div>
              <div className="font-mono font-bold text-foreground text-sm mt-0.5">
                {health.api.node_version}
              </div>
              <div className="text-[10px] text-muted-foreground capitalize mt-0.5">
                {health.api.environment} mode
              </div>
            </div>
          </div>

          {/* Memory Allocation */}
          <div className="p-3 rounded-lg border border-border bg-background space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-muted-foreground">V8 Heap Allocation:</span>
              <span className="font-mono font-bold text-foreground">
                {health.api.memory.heap_used_mb} MB / {health.api.memory.heap_total_mb} MB ({heapPercent}%)
              </span>
            </div>
            <div className="w-full h-2 rounded-md bg-muted overflow-hidden">
              <div
                className={`h-full rounded-md transition-all duration-500 ${heapPercent > 80 ? 'bg-[#790B13] dark:bg-[#F2455A]' : heapPercent > 60 ? 'bg-amber-600 dark:bg-[#F5B73B]' : 'bg-emerald-600 dark:bg-[#2BD48D]'
                  }`}
                style={{ width: `${heapPercent}%` }}
              />
            </div>
            <div className="flex items-center justify-between text-[11px] text-muted-foreground pt-1">
              <span>Resident Set (RSS): {health.api.memory.rss_mb} MB</span>
              <span>External: {health.api.memory.external_mb} MB</span>
            </div>
          </div>
        </div>

        {/* Python Detection Engine Card */}
        <div className="p-5 rounded-xl border border-border bg-card shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-lg bg-[#4A111A]/10 text-[#4A111A]">
                <Cpu className="h-5 w-5" />
              </div>
              <div>
                <h4 className="text-sm font-bold text-foreground">Python Detection Engine</h4>
                <p className="text-xs text-muted-foreground">FastAPI Detection Microservice</p>
              </div>
            </div>

            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md font-mono text-xs font-bold border ${isDetectionOnline
                  ? 'bg-emerald-700/12 text-emerald-800 dark:bg-[#2BD48D]/15 dark:text-[#2BD48D] border-emerald-700/25 dark:border-[#2BD48D]/30'
                  : 'bg-[#790B13]/12 text-[#790B13] dark:bg-[#F2455A]/18 dark:text-[#FF8A98] border-[#790B13]/25 dark:border-[#F2455A]/30'
                }`}
            >
              {isDetectionOnline ? (
                <>
                  <CheckCircle2 className="h-3.5 w-3.5" /> ONLINE
                </>
              ) : (
                <>
                  <XCircle className="h-3.5 w-3.5" /> OFFLINE
                </>
              )}
            </span>
          </div>

          <div className="p-3.5 rounded-lg border border-border bg-background space-y-2 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">Service Endpoint:</span>
              <span className="font-mono text-foreground">{health.detection_engine.endpoint}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">Ping Latency:</span>
              <span className="font-mono font-bold text-foreground">
                {health.detection_engine.latency_ms} ms
              </span>
            </div>
            {health.detection_engine.error && (
              <div className="pt-2 border-t border-border text-[11px] text-destructive flex items-center gap-1.5">
                <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                <span>{health.detection_engine.error}</span>
              </div>
            )}
          </div>

          {/* Report & Export Storage */}
          <div className="p-3.5 rounded-lg border border-border bg-background space-y-2 text-xs">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <HardDrive className="h-4 w-4 text-primary" />
                <span className="font-semibold text-foreground">Local Reports & Export Storage</span>
              </div>
              <span className="font-mono font-bold text-foreground">
                {health.storage.total_size_mb} MB
              </span>
            </div>
            <div className="flex items-center justify-between text-[11px] text-muted-foreground">
              <span>Directory Status: {health.storage.reports_directory_exists ? 'Active' : 'Missing'}</span>
              <span>Total Cached Files: {health.storage.file_count}</span>
            </div>
          </div>
        </div>
      </div>

      {/* MongoDB Database State & Collection Counts */}
      <div className="p-5 rounded-xl border border-border bg-card shadow-sm space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-lg bg-[#4A111A]/10 text-[#4A111A]">
              <Database className="h-5 w-5" />
            </div>
            <div>
              <h4 className="text-sm font-bold text-foreground">MongoDB Primary Database</h4>
              <p className="text-xs text-muted-foreground">
                Connected to {health.database.name} @ {health.database.host}
              </p>
            </div>
          </div>

          <span
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md font-mono text-xs font-bold border ${isDbConnected
                ? 'bg-emerald-700/12 text-emerald-800 dark:bg-[#2BD48D]/15 dark:text-[#2BD48D] border-emerald-700/25 dark:border-[#2BD48D]/30'
                : 'bg-[#790B13]/12 text-[#790B13] dark:bg-[#F2455A]/18 dark:text-[#FF8A98] border-[#790B13]/25 dark:border-[#F2455A]/30'
              }`}
          >
            {isDbConnected ? (
              <>
                <span className="h-2 w-2 rounded-full bg-emerald-600 dark:bg-[#2BD48D]" /> CONNECTED
              </>
            ) : (
              <>
                <XCircle className="h-3.5 w-3.5" /> DISCONNECTED
              </>
            )}
          </span>
        </div>

        {/* Collection Metric Counts Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 pt-2">
          {Object.entries(health.database.collections).map(([col, count]) => (
            <div key={col} className="p-3 rounded-lg border border-border bg-background">
              <div className="flex items-center gap-1 text-[11px] text-muted-foreground font-semibold capitalize">
                <Layers className="h-3 w-3 text-primary" />
                <span>{col.replace('_', ' ')}</span>
              </div>
              <div className="font-mono font-bold text-foreground text-lg mt-1">
                {count.toLocaleString()}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
