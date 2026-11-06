import React from 'react';
import {
  Activity,
  AlertTriangle,
  ShieldAlert,
  Server,
  ArrowUpRight,
  Clock,
  Filter,
} from 'lucide-react';

export const DashboardPage: React.FC = () => {
  return (
    <div className="space-y-6">
      {/* Top Banner / Headline */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border pb-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-foreground">
            Security Operations Overview
          </h1>
          <p className="text-xs text-muted-foreground mt-0.5">
            Real-time telemetry, threat detection pipeline, and active incident queue.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-sm border border-border bg-surface-elevated px-2.5 py-1 text-xs text-muted-foreground">
            <Clock className="h-3.5 w-3.5" />
            <span className="font-mono">Last 24 Hours</span>
          </span>
          <button className="flex items-center gap-1.5 rounded-sm border border-border bg-surface-elevated px-2.5 py-1 text-xs text-foreground hover:bg-muted transition-colors">
            <Filter className="h-3.5 w-3.5 text-muted-foreground" />
            <span>Filter</span>
          </button>
        </div>
      </div>

      {/* Metric Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Metric 1 */}
        <div className="rounded-lg border border-border bg-surface p-4 shadow-sm hover:border-muted-foreground/30 transition-colors">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
              Total Ingested Events
            </span>
            <div className="rounded p-1 bg-surface-elevated text-primary">
              <Activity className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl font-semibold font-mono tracking-tight text-foreground">
              1,248,590
            </span>
            <span className="flex items-center text-xs font-medium text-status-online">
              <ArrowUpRight className="h-3 w-3" />
              +12.4%
            </span>
          </div>
          <p className="mt-1 text-[11px] text-muted-foreground font-mono">
            Avg ingestion: 14.5 EPS
          </p>
        </div>

        {/* Metric 2 */}
        <div className="rounded-lg border border-border bg-surface p-4 shadow-sm hover:border-muted-foreground/30 transition-colors">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
              Active Alerts
            </span>
            <div className="rounded p-1 bg-surface-elevated text-severity-high">
              <AlertTriangle className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl font-semibold font-mono tracking-tight text-foreground">
              18
            </span>
            <span className="text-xs text-muted-foreground">
              3 unassigned
            </span>
          </div>
          <p className="mt-1 text-[11px] text-severity-high font-mono">
            3 High, 7 Medium, 8 Low
          </p>
        </div>

        {/* Metric 3 */}
        <div className="rounded-lg border border-border bg-surface p-4 shadow-sm hover:border-muted-foreground/30 transition-colors">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
              High Severity Incidents
            </span>
            <div className="rounded p-1 bg-surface-elevated text-severity-critical">
              <ShieldAlert className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl font-semibold font-mono tracking-tight text-severity-critical">
              2
            </span>
            <span className="text-xs text-muted-foreground">
              Active SLA
            </span>
          </div>
          <p className="mt-1 text-[11px] text-muted-foreground font-mono">
            SLA target: &lt; 15m response
          </p>
        </div>

        {/* Metric 4 */}
        <div className="rounded-lg border border-border bg-surface p-4 shadow-sm hover:border-muted-foreground/30 transition-colors">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
              Monitored Endpoints
            </span>
            <div className="rounded p-1 bg-surface-elevated text-status-online">
              <Server className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl font-semibold font-mono tracking-tight text-foreground">
              42 / 45
            </span>
            <span className="text-xs font-medium text-status-online">
              93.3% Online
            </span>
          </div>
          <p className="mt-1 text-[11px] text-muted-foreground font-mono">
            3 offline / unreachable
          </p>
        </div>
      </div>

      {/* Main Content Sections: Alert Queue & Telemetry Stream */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Alert Queue - 2 cols */}
        <div className="lg:col-span-2 rounded-lg border border-border bg-surface p-4 shadow-sm">
          <div className="flex items-center justify-between border-b border-border pb-3">
            <div>
              <h2 className="text-sm font-semibold text-foreground">
                Priority Alert Queue
              </h2>
              <p className="text-xs text-muted-foreground">
                Active alerts generated by detection rule engine requiring analyst triage.
              </p>
            </div>
            <span className="rounded-sm bg-surface-elevated px-2 py-0.5 text-[11px] font-mono text-muted-foreground border border-border">
              Live Queue
            </span>
          </div>

          <div className="mt-3 divide-y divide-border overflow-hidden">
            {/* Alert Row 1 */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between py-2.5 gap-2 hover:bg-surface-elevated/50 px-2 rounded-md transition-colors">
              <div className="flex items-start gap-3">
                <span className="mt-0.5 rounded-sm px-1.5 py-0.5 text-[10px] font-mono font-semibold uppercase bg-severity-critical/15 text-severity-critical border border-severity-critical/30">
                  Critical
                </span>
                <div>
                  <div className="text-xs font-medium text-foreground">
                    Potential Pass-the-Hash / LSASS Memory Access
                  </div>
                  <div className="text-[11px] text-muted-foreground font-mono mt-0.5">
                    Endpoint: <span className="text-foreground">WIN-SRV-DC01</span> | MITRE: <span className="text-primary">T1003.001</span>
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-3 text-right">
                <span className="text-[11px] font-mono text-muted-foreground">
                  3m ago
                </span>
                <button className="rounded border border-border bg-surface-elevated px-2 py-1 text-[11px] text-foreground hover:bg-muted font-medium transition-colors">
                  Investigate
                </button>
              </div>
            </div>

            {/* Alert Row 2 */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between py-2.5 gap-2 hover:bg-surface-elevated/50 px-2 rounded-md transition-colors">
              <div className="flex items-start gap-3">
                <span className="mt-0.5 rounded-sm px-1.5 py-0.5 text-[10px] font-mono font-semibold uppercase bg-severity-high/15 text-severity-high border border-severity-high/30">
                  High
                </span>
                <div>
                  <div className="text-xs font-medium text-foreground">
                    Multiple Failed Logons Followed by Success
                  </div>
                  <div className="text-[11px] text-muted-foreground font-mono mt-0.5">
                    Account: <span className="text-foreground">svc_backup</span> | Source: <span className="text-foreground font-mono">192.168.10.45</span>
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-3 text-right">
                <span className="text-[11px] font-mono text-muted-foreground">
                  14m ago
                </span>
                <button className="rounded border border-border bg-surface-elevated px-2 py-1 text-[11px] text-foreground hover:bg-muted font-medium transition-colors">
                  Investigate
                </button>
              </div>
            </div>

            {/* Alert Row 3 */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between py-2.5 gap-2 hover:bg-surface-elevated/50 px-2 rounded-md transition-colors">
              <div className="flex items-start gap-3">
                <span className="mt-0.5 rounded-sm px-1.5 py-0.5 text-[10px] font-mono font-semibold uppercase bg-severity-medium/15 text-severity-medium border border-severity-medium/30">
                  Medium
                </span>
                <div>
                  <div className="text-xs font-medium text-foreground">
                    Suspicious PowerShell Encoded Command Execution
                  </div>
                  <div className="text-[11px] text-muted-foreground font-mono mt-0.5">
                    Endpoint: <span className="text-foreground">WKSTN-FIN-08</span> | MITRE: <span className="text-primary">T1059.001</span>
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-3 text-right">
                <span className="text-[11px] font-mono text-muted-foreground">
                  38m ago
                </span>
                <button className="rounded border border-border bg-surface-elevated px-2 py-1 text-[11px] text-foreground hover:bg-muted font-medium transition-colors">
                  Investigate
                </button>
              </div>
            </div>

            {/* Alert Row 4 */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between py-2.5 gap-2 hover:bg-surface-elevated/50 px-2 rounded-md transition-colors">
              <div className="flex items-start gap-3">
                <span className="mt-0.5 rounded-sm px-1.5 py-0.5 text-[10px] font-mono font-semibold uppercase bg-severity-low/15 text-severity-low border border-severity-low/30">
                  Low
                </span>
                <div>
                  <div className="text-xs font-medium text-foreground">
                    New Windows Service Installed in Unusual Path
                  </div>
                  <div className="text-[11px] text-muted-foreground font-mono mt-0.5">
                    Endpoint: <span className="text-foreground">WIN-SRV-APP02</span> | Service: <span className="text-foreground">UpdaterSvc</span>
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-3 text-right">
                <span className="text-[11px] font-mono text-muted-foreground">
                  1h ago
                </span>
                <button className="rounded border border-border bg-surface-elevated px-2 py-1 text-[11px] text-foreground hover:bg-muted font-medium transition-colors">
                  Investigate
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Right Rail: System Ingestion & Health */}
        <div className="space-y-4">
          <div className="rounded-lg border border-border bg-surface p-4 shadow-sm">
            <h2 className="text-sm font-semibold text-foreground border-b border-border pb-2">
              Pipeline Health
            </h2>
            <div className="mt-3 space-y-3">
              <div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-muted-foreground">Backend API (Express)</span>
                  <span className="text-status-online font-mono font-medium">Ready :3000</span>
                </div>
                <div className="mt-1 h-1.5 w-full rounded-full bg-surface-elevated overflow-hidden">
                  <div className="h-full bg-status-online rounded-full w-full"></div>
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-muted-foreground">Detection Engine (FastAPI)</span>
                  <span className="text-status-online font-mono font-medium">Ready :8000</span>
                </div>
                <div className="mt-1 h-1.5 w-full rounded-full bg-surface-elevated overflow-hidden">
                  <div className="h-full bg-status-online rounded-full w-full"></div>
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-muted-foreground">Storage (MongoDB Community)</span>
                  <span className="text-muted-foreground font-mono font-medium">:27017</span>
                </div>
                <div className="mt-1 h-1.5 w-full rounded-full bg-surface-elevated overflow-hidden">
                  <div className="h-full bg-primary rounded-full w-4/5"></div>
                </div>
              </div>
            </div>
          </div>

          <div className="rounded-lg border border-border bg-surface p-4 shadow-sm">
            <h2 className="text-sm font-semibold text-foreground border-b border-border pb-2">
              MITRE ATT&CK Top Tactics
            </h2>
            <div className="mt-3 space-y-2 text-xs">
              <div className="flex justify-between items-center py-1">
                <span className="text-muted-foreground">TA0006 Credential Access</span>
                <span className="font-mono text-foreground font-semibold">41%</span>
              </div>
              <div className="flex justify-between items-center py-1">
                <span className="text-muted-foreground">TA0002 Execution</span>
                <span className="font-mono text-foreground font-semibold">27%</span>
              </div>
              <div className="flex justify-between items-center py-1">
                <span className="text-muted-foreground">TA0003 Persistence</span>
                <span className="font-mono text-foreground font-semibold">18%</span>
              </div>
              <div className="flex justify-between items-center py-1">
                <span className="text-muted-foreground">TA0005 Defense Evasion</span>
                <span className="font-mono text-foreground font-semibold">14%</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
