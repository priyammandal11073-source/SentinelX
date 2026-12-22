import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Bell,
  Database,
  FileText,
  Globe,
  Layers,
  Lock,
  Play,
  Search,
  Server,
  Shield,
  Terminal,
  X,
} from '../../icons';
import { useTheme } from '../../../context/ThemeContext';
import { useAuth } from '../../../context/AuthContext';
import { useRouter } from '../../../context/RouterContext';
import { BrandLogo } from '../../common/BrandLogo';
import { GlassPanel } from './GlassPanel';

export type ConsoleModuleId =
  | 'dashboard'
  | 'alerts'
  | 'incidents'
  | 'events'
  | 'endpoints'
  | 'log-sources'
  | 'threat-intel'
  | 'mitre-attack'
  | 'detection-rules'
  | 'playbooks'
  | 'reports';

type TimeWindow = '1h' | '6h' | '24h' | '7d' | '30d';
type AlertSeverity = 'ALL' | 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';

interface SampleAlert {
  id: string;
  title: string;
  ruleId: string;
  host: string;
  mitre: string;
  severity: Exclude<AlertSeverity, 'ALL'>;
  status: 'New' | 'Investigating' | 'Triaged';
  time: string;
  summary: string;
}

interface SampleEndpoint {
  id: string;
  hostname: string;
  os: string;
  ip: string;
  agent: string;
  status: 'Online' | 'Degraded' | 'Offline';
  alerts: number;
}

interface SidebarItem {
  id: ConsoleModuleId;
  label: string;
  route: string;
  group: 'Monitor' | 'Investigate' | 'Operate';
  icon: React.ComponentType<{ className?: string; strokeWidth?: number | string }>;
}

const SIDEBAR_ITEMS: SidebarItem[] = [
  { id: 'dashboard', label: 'Dashboard', route: '/dashboard', group: 'Monitor', icon: Layers },
  { id: 'alerts', label: 'Alerts', route: '/alerts', group: 'Monitor', icon: AlertTriangle },
  { id: 'incidents', label: 'Incidents', route: '/incidents', group: 'Monitor', icon: Shield },
  { id: 'events', label: 'Events', route: '/events', group: 'Investigate', icon: Activity },
  { id: 'endpoints', label: 'Endpoints', route: '/endpoints', group: 'Investigate', icon: Server },
  { id: 'log-sources', label: 'Log Sources', route: '/log-sources', group: 'Investigate', icon: Database },
  { id: 'threat-intel', label: 'Threat Intelligence', route: '/threat-intel', group: 'Investigate', icon: Globe },
  { id: 'mitre-attack', label: 'MITRE ATT&CK', route: '/mitre-attack', group: 'Investigate', icon: Lock },
  { id: 'detection-rules', label: 'Detection Rules', route: '/detection-rules', group: 'Investigate', icon: Terminal },
  { id: 'playbooks', label: 'Playbooks', route: '/playbooks', group: 'Operate', icon: Play },
  { id: 'reports', label: 'Reports', route: '/reports', group: 'Operate', icon: FileText },
];

const SAMPLE_ALERTS: SampleAlert[] = [
  {
    id: 'ALT-1042',
    title: 'LSASS memory access attempt',
    ruleId: 'SX-CRED-001',
    host: 'WIN-SRV-DC01',
    mitre: 'T1003.001',
    severity: 'CRITICAL',
    status: 'Investigating',
    time: '2m ago',
    summary: 'Unsigned process requested handle rights against lsass.exe on domain controller host.',
  },
  {
    id: 'ALT-1041',
    title: 'Encoded PowerShell execution',
    ruleId: 'SX-EXEC-014',
    host: 'SECENG-WS01',
    mitre: 'T1059.001',
    severity: 'HIGH',
    status: 'New',
    time: '11m ago',
    summary: 'Base64 encoded command line launched from parent user shell outside scheduled task window.',
  },
  {
    id: 'ALT-1038',
    title: 'Periodic outbound beacon pattern',
    ruleId: 'SX-NET-009',
    host: 'FIN-WS-04',
    mitre: 'T1071.001',
    severity: 'HIGH',
    status: 'Triaged',
    time: '28m ago',
    summary: 'Regular interval HTTPS requests detected toward an unclassified external destination.',
  },
  {
    id: 'ALT-1035',
    title: 'Internal subnet port sweep',
    ruleId: 'SX-DISC-003',
    host: 'LAB-NODE-02',
    mitre: 'T1046',
    severity: 'MEDIUM',
    status: 'New',
    time: '54m ago',
    summary: 'Multiple sequential TCP probes across local administrative ports within 15 seconds.',
  },
];

const SAMPLE_ENDPOINTS: SampleEndpoint[] = [
  { id: 'EP-01', hostname: 'WIN-SRV-DC01', os: 'Windows Server 2022', ip: '10.0.1.10', agent: 'v1.4.2', status: 'Online', alerts: 2 },
  { id: 'EP-02', hostname: 'SECENG-WS01', os: 'Windows 11 Pro', ip: '10.0.4.42', agent: 'v1.4.2', status: 'Online', alerts: 1 },
  { id: 'EP-03', hostname: 'FIN-WS-04', os: 'Windows 11 Pro', ip: '10.0.2.105', agent: 'v1.4.1', status: 'Degraded', alerts: 1 },
  { id: 'EP-04', hostname: 'LAB-NODE-02', os: 'Windows 11 Enterprise', ip: '10.0.4.99', agent: 'v1.4.2', status: 'Online', alerts: 0 },
];

const WINDOW_CURVES: Record<TimeWindow, { total: number[]; crit: number[]; alerts: number; incidents: number; eps: string }> = {
  '1h': { total: [18, 24, 21, 30, 27, 34, 29, 38], crit: [4, 6, 5, 8, 7, 9, 6, 10], alerts: 4, incidents: 1, eps: '14.2' },
  '6h': { total: [22, 28, 36, 31, 44, 39, 48, 42], crit: [5, 7, 9, 8, 12, 10, 13, 11], alerts: 11, incidents: 2, eps: '16.8' },
  '24h': { total: [20, 32, 46, 38, 54, 49, 42, 58], crit: [6, 9, 14, 11, 18, 15, 12, 19], alerts: 24, incidents: 3, eps: '18.4' },
  '7d': { total: [34, 41, 38, 52, 60, 48, 44, 51], crit: [8, 11, 9, 15, 18, 13, 11, 14], alerts: 86, incidents: 7, eps: '15.1' },
  '30d': { total: [40, 48, 44, 56, 62, 58, 50, 54], crit: [10, 12, 11, 14, 19, 16, 12, 15], alerts: 294, incidents: 14, eps: '14.9' },
};

const MODULE_SUMMARIES: Record<
  Exclude<ConsoleModuleId, 'dashboard' | 'alerts' | 'endpoints'>,
  { heading: string; subtitle: string; rows: { label: string; meta: string; status: string }[] }
> = {
  incidents: {
    heading: 'Incident Management',
    subtitle: 'Track linked alerts through investigation, containment, and closure.',
    rows: [
      { label: 'INC-204 — Credential access investigation', meta: 'WIN-SRV-DC01 • Linked to ALT-1042', status: 'Investigating' },
      { label: 'INC-203 — Encoded script triage', meta: 'SECENG-WS01 • Linked to ALT-1041', status: 'Open' },
      { label: 'INC-201 — Outbound beacon review', meta: 'FIN-WS-04 • Linked to ALT-1038', status: 'Contained' },
    ],
  },
  events: {
    heading: 'Security Events Explorer',
    subtitle: 'Search normalized endpoint telemetry ingested into MongoDB.',
    rows: [
      { label: 'process.start — powershell.exe', meta: 'SECENG-WS01 • Event ID 4688', status: 'Indexed' },
      { label: 'auth.logon — Kerberos ticket request', meta: 'WIN-SRV-DC01 • Event ID 4768', status: 'Indexed' },
      { label: 'network.connection — TCP 443 outbound', meta: 'FIN-WS-04 • Sysmon EID 3', status: 'Indexed' },
    ],
  },
  'log-sources': {
    heading: 'Log Sources',
    subtitle: 'Register and monitor local telemetry ingestion pipelines.',
    rows: [
      { label: 'Windows Security Event Log', meta: '4 enrolled hosts • Local agent feed', status: 'Active' },
      { label: 'Sysmon Process & Network', meta: '3 enrolled hosts • Structured JSON', status: 'Active' },
      { label: 'PowerShell Script Block Logging', meta: '4 enrolled hosts • EID 4104', status: 'Active' },
    ],
  },
  'threat-intel': {
    heading: 'Threat Intelligence',
    subtitle: 'Cross-reference indicators and adversary context during triage.',
    rows: [
      { label: 'Indicator lookup — hash / domain / IP', meta: 'Correlates directly with active alerts', status: 'Ready' },
      { label: 'Watchlist entries', meta: 'Local threat feeds stored on-premise', status: 'Active' },
      { label: 'Alert enrichment pipeline', meta: 'Attaches context inside investigation drawer', status: 'Active' },
    ],
  },
  'mitre-attack': {
    heading: 'MITRE ATT&CK Matrix',
    subtitle: 'Review tactic and technique coverage mapped to local detection rules.',
    rows: [
      { label: 'T1003.001 — OS Credential Dumping: LSASS Memory', meta: 'Credential Access • Rule SX-CRED-001', status: 'Covered' },
      { label: 'T1059.001 — Command Interpreter: PowerShell', meta: 'Execution • Rule SX-EXEC-014', status: 'Covered' },
      { label: 'T1071.001 — Application Layer Protocol: Web', meta: 'Command & Control • Rule SX-NET-009', status: 'Covered' },
    ],
  },
  'detection-rules': {
    heading: 'Detection Rules',
    subtitle: 'Author and manage deterministic rules evaluated by services/detection.',
    rows: [
      { label: 'SX-CRED-001 — LSASS memory access', meta: 'Severity: Critical • T1003.001', status: 'Enabled' },
      { label: 'SX-EXEC-014 — Encoded PowerShell flags', meta: 'Severity: High • T1059.001', status: 'Enabled' },
      { label: 'SX-NET-009 — Periodic outbound beaconing', meta: 'Severity: High • T1071.001', status: 'Enabled' },
    ],
  },
  playbooks: {
    heading: 'Response Playbooks',
    subtitle: 'Execute consistent, repeatable response workflows for active incidents.',
    rows: [
      { label: 'Host isolation checklist', meta: 'Triggered from critical endpoint alerts', status: 'Ready' },
      { label: 'Credential reset escalation', meta: 'Linked to T1003 / Kerberos detections', status: 'Ready' },
      { label: 'Evidence snapshot collection', meta: 'Captures process tree and event timeline', status: 'Ready' },
    ],
  },
  reports: {
    heading: 'Reports & Compliance',
    subtitle: 'Generate structured operational summaries from live SOC records.',
    rows: [
      { label: 'Daily SOC triage summary', meta: 'Alert volumes, status changes, and SLA notes', status: 'Available' },
      { label: 'Endpoint posture export', meta: 'Asset inventory and agent connectivity', status: 'Available' },
      { label: 'MITRE coverage snapshot', meta: 'Active rule mapping across tactics', status: 'Available' },
    ],
  },
};

function severityBadgeClass(sev: Exclude<AlertSeverity, 'ALL'>) {
  if (sev === 'CRITICAL') return 'bg-[#790B13]/70 text-[#FFF0DC] border-[#4A111A]/40';
  if (sev === 'HIGH') return 'bg-[#2B090E]/80 text-[#FFF0DC] border-[#FFF0DC]/25';
  if (sev === 'MEDIUM') return 'bg-[#171416]/80 text-[#FFF0DC] border-[#FFF0DC]/25';
  return 'bg-[#171416]/80 text-[#FFF0DC] border-[#FFF0DC]/16';
}

function buildSvgPath(values: number[], width: number, height: number, max: number) {
  const stepX = width / Math.max(1, values.length - 1);
  return values
    .map((v, i) => {
      const x = i * stepX;
      const y = height - (v / max) * (height - 12) - 6;
      return `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
    })
    .join(' ');
}

export interface InteractiveSocConsoleProps {
  activeModule: ConsoleModuleId;
  onSelectModule: (id: ConsoleModuleId) => void;
  isReduced: boolean;
  /** Compact embedded mode hides the full sidebar & quick-tab bar for inline story beats */
  embedded?: boolean;
  /** Optional custom header title shown in compact embedded mode */
  embeddedTitle?: string;
}

/**
 * InteractiveSocConsole — Live interactive preview of the SentinelX Command Centre.
 * Allows visitors to click sidebar modules, switch time windows, filter sample alerts,
 * inspect endpoint records, and open the selected real application route.
 */
export const InteractiveSocConsole: React.FC<InteractiveSocConsoleProps> = ({
  activeModule,
  onSelectModule,
  isReduced,
  embedded = false,
  embeddedTitle,
}) => {
  const { theme } = useTheme();
  const { isAuthenticated } = useAuth();
  const { navigate } = useRouter();
  const isDark = theme === 'dark';

  const [timeWindow, setTimeWindow] = useState<TimeWindow>('24h');
  const [searchQuery, setSearchQuery] = useState('');
  const [severityFilter, setSeverityFilter] = useState<AlertSeverity>('ALL');
  const [selectedAlert, setSelectedAlert] = useState<SampleAlert | null>(null);
  const [endpointStatusFilter, setEndpointStatusFilter] = useState<'ALL' | 'Online' | 'Degraded' | 'Offline'>('ALL');
  const [selectedEndpoint, setSelectedEndpoint] = useState<SampleEndpoint | null>(null);

  const activeItem = SIDEBAR_ITEMS.find((s) => s.id === activeModule) || SIDEBAR_ITEMS[0];
  const curveData = WINDOW_CURVES[timeWindow];

  const filteredAlerts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return SAMPLE_ALERTS.filter((a) => {
      const sevOk = severityFilter === 'ALL' || a.severity === severityFilter;
      const qOk =
        !q ||
        a.title.toLowerCase().includes(q) ||
        a.host.toLowerCase().includes(q) ||
        a.mitre.toLowerCase().includes(q) ||
        a.ruleId.toLowerCase().includes(q);
      return sevOk && qOk;
    });
  }, [searchQuery, severityFilter]);

  const filteredEndpoints = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return SAMPLE_ENDPOINTS.filter((ep) => {
      const stOk = endpointStatusFilter === 'ALL' || ep.status === endpointStatusFilter;
      const qOk = !q || ep.hostname.toLowerCase().includes(q) || ep.os.toLowerCase().includes(q) || ep.ip.includes(q);
      return stOk && qOk;
    });
  }, [searchQuery, endpointStatusFilter]);

  const openRealRoute = (route: string) => {
    navigate(isAuthenticated ? route : '/login');
  };

  const handleModuleClick = (id: ConsoleModuleId) => {
    onSelectModule(id);
    setSelectedAlert(null);
    setSelectedEndpoint(null);
  };

  const quickTabs: { id: ConsoleModuleId; label: string }[] = [
    { id: 'dashboard', label: 'Dashboard' },
    { id: 'alerts', label: 'Alerts' },
    { id: 'endpoints', label: 'Endpoints' },
  ];

  const groups: SidebarItem['group'][] = ['Monitor', 'Investigate', 'Operate'];

  return (
    <GlassPanel variant="frame" padded={false} className="overflow-hidden">
      {/* Window Chrome Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 sm:px-5 py-3 bg-[var(--sx-landing-charcoal)]/90">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="flex items-center gap-2" aria-hidden="true">
            <span className="h-3 w-3 rounded-full bg-[#FF5F57] ring-1 ring-inset ring-black/15" />
            <span className="h-3 w-3 rounded-full bg-[#FEBC2E] ring-1 ring-inset ring-black/15" />
            <span className="h-3 w-3 rounded-full bg-[#28C840] ring-1 ring-inset ring-black/15" />
          </div>
          <span className="ml-2 inline-flex items-center gap-1.5 text-[11px] font-mono text-[var(--sx-landing-taupe)] truncate">
            <Lock className="h-3 w-3 shrink-0 text-[var(--sx-landing-rose-ink)]" />
            {embedded && embeddedTitle ? embeddedTitle : `sentinelx.local${activeItem.route}`}
          </span>
          <span className="hidden sm:inline-flex items-center text-[11px] font-mono text-[var(--sx-landing-taupe)]/80">
            · sample data
          </span>
        </div>

        {/* Quick Primary Tabs (full Command Centre only) */}
        {!embedded ? (
          <div
            role="tablist"
            aria-label="SentinelX console primary views"
            className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#FFF0DC]/[0.05]"
          >
            {quickTabs.map((tab) => {
              const selected = tab.id === activeModule;
              return (
                <button
                  key={tab.id}
                  id={`preview-tab-${tab.id}`}
                  role="tab"
                  type="button"
                  aria-selected={selected}
                  aria-controls={`preview-panel-${tab.id}`}
                  onClick={() => handleModuleClick(tab.id)}
                  className={`relative px-3 py-1 rounded-lg text-xs font-medium transition-colors duration-200 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--sx-landing-ring)] ${
                    selected
                      ? 'text-[#FFF0DC]'
                      : 'text-[var(--sx-landing-ivory-soft)]/78 hover:text-[var(--sx-landing-ivory)]'
                  }`}
                >
                  {selected && (
                    <motion.span
                      layoutId="sx-console-active-tab"
                      transition={{ type: 'spring', stiffness: 460, damping: 36 }}
                      className="absolute inset-0 rounded-lg bg-[var(--sx-landing-burgundy)]"
                      aria-hidden="true"
                    />
                  )}
                  <span className="relative z-10">{tab.label}</span>
                </button>
              );
            })}
          </div>
        ) : (
          <button
            type="button"
            onClick={() => openRealRoute(activeItem.route)}
            className="inline-flex items-center gap-1 shrink-0 text-[11px] font-medium text-[var(--sx-landing-rose-ink)] hover:text-[var(--sx-landing-ivory)] transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--sx-landing-ivory)] rounded-sm"
          >
            <span>Inspect</span>
            <ArrowRight className="h-3 w-3" />
          </button>
        )}
      </div>

      {/* Interactive App Shell */}
      <div
        className={`grid grid-cols-1 bg-[var(--sx-landing-charcoal-deep)] ${
          embedded ? 'min-h-[360px]' : 'lg:grid-cols-12 min-h-[540px]'
        }`}
      >
        {/* Left Sidebar (full Command Centre only) */}
        {!embedded && (
        <aside className="hidden lg:flex lg:col-span-3 flex-col bg-[var(--sx-landing-charcoal)]/75 p-3.5">
          <div className="flex items-center gap-2.5 px-2 pb-4 mb-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[var(--sx-landing-burgundy-dark)]/85">
              <BrandLogo variant="icon" theme={isDark ? 'dark' : 'light'} size={15} priority={false} />
            </span>
            <span className="text-sm font-semibold tracking-tight text-[var(--sx-landing-ivory)]">
              Sentinel<span className="text-[var(--sx-landing-rose-ink)]">X</span>
            </span>
            <span className="ml-auto rounded border border-[#FFF0DC]/12 px-1.5 py-0.5 text-[11px] font-mono text-[var(--sx-landing-taupe)]">
              SOC
            </span>
          </div>

          <div className="flex-1 space-y-4 overflow-y-auto pr-0.5">
            {groups.map((grp) => (
              <div key={grp} className="space-y-1">
                <div className="px-2.5 text-[11px] font-mono text-[var(--sx-landing-taupe)]/80">
                  {grp}
                </div>
                {SIDEBAR_ITEMS.filter((item) => item.group === grp).map((item) => {
                  const Icon = item.icon;
                  const isActive = item.id === activeModule;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleModuleClick(item.id)}
                      className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs transition-colors duration-150 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--sx-landing-ring)] ${
                        isActive
                          ? 'bg-[var(--sx-landing-burgundy)] text-[#FFF0DC] font-medium'
                          : 'text-[var(--sx-landing-ivory-soft)]/78 hover:text-[var(--sx-landing-ivory)] hover:bg-[var(--sx-landing-surface)]'
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5 shrink-0 opacity-85" strokeWidth={1.6} />
                      <span className="truncate">{item.label}</span>
                    </button>
                  );
                })}
              </div>
            ))}
          </div>

          <div className="mt-3 pt-3 px-2 flex items-center justify-between text-[11px] font-mono text-[var(--sx-landing-taupe)]">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-1.5 w-1.5 rounded-full bg-[#4A111A]" />
              SOC engine
            </span>
            <span className="tabular-nums">{curveData.eps} EPS</span>
          </div>
        </aside>
        )}

        {/* Main Interactive Content Pane */}
        <div className={`${embedded ? '' : 'lg:col-span-9'} flex flex-col min-w-0`}>
          {/* Embedded Topbar */}
          <div className="flex flex-wrap items-center justify-between gap-3 px-4 sm:px-5 py-3 bg-[var(--sx-landing-charcoal)]/50">
            <div className="text-xs font-mono text-[var(--sx-landing-taupe)]">
              {activeItem.group} /{' '}
              <span className="text-[var(--sx-landing-ivory)] font-medium">
                {activeItem.label}
              </span>
            </div>

            <div className="flex items-center gap-2.5 flex-1 max-w-xs">
              <div className="relative w-full">
                <Search className="pointer-events-none h-3.5 w-3.5 text-[var(--sx-landing-taupe)] absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Filter alerts, hosts, rules"
                  aria-label="Filter interactive console preview"
                  className="w-full h-8 pl-8 pr-3 rounded-lg bg-[var(--sx-landing-surface)] border-0 text-xs text-[var(--sx-landing-ivory)] placeholder:text-[var(--sx-landing-taupe)]/70 focus:outline-none focus-visible:ring-1 focus-visible:ring-[var(--sx-landing-ring)]"
                />
              </div>
              <button
                type="button"
                onClick={() => handleModuleClick('alerts')}
                aria-label="Open sample alerts"
                className="relative h-8 w-8 shrink-0 flex items-center justify-center rounded-lg border-0 bg-[#FFF0DC]/[0.055] hover:bg-[#FFF0DC]/[0.1] text-[var(--sx-landing-ivory-soft)] hover:text-[var(--sx-landing-ivory)] cursor-pointer transition-colors"
              >
                <Bell className="h-3.5 w-3.5" />
                <span className="h-1.5 w-1.5 rounded-full bg-[var(--sx-landing-rose-ink)] absolute top-1.5 right-1.5" />
              </button>
            </div>
          </div>

          {/* Mobile Horizontal Module Strip (full Command Centre only) */}
          {!embedded && (
          <div className="flex lg:hidden gap-1.5 overflow-x-auto px-4 py-2 border-b border-[#FFF0DC]/8 bg-[#171416]">
            {SIDEBAR_ITEMS.map((item) => {
              const active = item.id === activeModule;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleModuleClick(item.id)}
                  className={`shrink-0 px-2.5 py-1 rounded-lg text-[11px] font-medium cursor-pointer ${
                    active
                      ? 'bg-[var(--sx-landing-burgundy)] text-[var(--sx-landing-ivory)]'
                      : 'text-[var(--sx-landing-ivory-soft)]/75 bg-[#171416] border border-[#FFF0DC]/10'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>
          )}

          {/* Active View Panel */}
          <div
            id={embedded ? `embedded-panel-${activeModule}` : `preview-panel-${activeModule}`}
            role={embedded ? undefined : 'tabpanel'}
            aria-labelledby={
              !embedded && quickTabs.some((t) => t.id === activeModule)
                ? `preview-tab-${activeModule}`
                : undefined
            }
            className="flex-1 p-4 sm:p-5 overflow-hidden"
          >
            <AnimatePresence mode="wait">
              <motion.div
                key={activeModule}
                initial={isReduced ? { opacity: 0 } : { opacity: 0, y: 8 }}
                animate={isReduced ? { opacity: 1 } : { opacity: 1, y: 0 }}
                exit={isReduced ? { opacity: 0 } : { opacity: 0, y: -6 }}
                transition={{ duration: isReduced ? 0.12 : 0.2, ease: [0.23, 1, 0.32, 1] }}
                className="h-full space-y-4"
              >
                {/* DASHBOARD VIEW */}
                {activeModule === 'dashboard' && (
                  <>
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <h3 className="text-lg font-semibold text-[var(--sx-landing-ivory)]">
                          Security Operations Console
                        </h3>
                        <p className="text-xs text-[var(--sx-landing-ivory-soft)]/72">
                          Sample telemetry view — switch time windows or click any panel to inspect.
                        </p>
                      </div>
                      <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#FFF0DC]/[0.05]">
                        {(['1h', '6h', '24h', '7d', '30d'] as TimeWindow[]).map((w) => (
                          <button
                            key={w}
                            type="button"
                            onClick={() => setTimeWindow(w)}
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-mono tabular-nums cursor-pointer transition-colors ${
                              timeWindow === w
                                ? 'bg-[var(--sx-landing-ivory)] text-[var(--sx-landing-charcoal)] font-medium'
                                : 'text-[var(--sx-landing-ivory-soft)]/72 hover:text-[var(--sx-landing-ivory)]'
                            }`}
                          >
                            {w}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* KPI Cards */}
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                      {[
                        { label: 'Sample alerts', value: curveData.alerts, hint: `${timeWindow} window`, target: 'alerts' as ConsoleModuleId },
                        { label: 'Active incidents', value: curveData.incidents, hint: 'Click to inspect', target: 'incidents' as ConsoleModuleId },
                        { label: 'Monitored hosts', value: SAMPLE_ENDPOINTS.length, hint: '3 online, 1 degraded', target: 'endpoints' as ConsoleModuleId },
                        { label: 'Ingest rate', value: `${curveData.eps} EPS`, hint: 'Local pipeline', target: 'log-sources' as ConsoleModuleId },
                      ].map((kpi) => (
                        <button
                          key={kpi.label}
                          type="button"
                          onClick={() => handleModuleClick(kpi.target)}
                          className="text-left rounded-xl border-0 bg-[var(--sx-landing-surface)] hover:bg-[var(--sx-landing-glass-burgundy)] hover:-translate-y-0.5 p-4 transition-[transform,background-color] duration-200 cursor-pointer active:translate-y-0 active:scale-[0.985]"
                        >
                          <div className="text-[11px] text-[var(--sx-landing-taupe)]">{kpi.label}</div>
                          <div className="mt-1.5 text-2xl font-semibold tabular-nums text-[var(--sx-landing-ivory)]">
                            {kpi.value}
                          </div>
                          <div className="mt-1 text-[11px] text-[var(--sx-landing-ivory-soft)]/65">
                            {kpi.hint}
                          </div>
                        </button>
                      ))}
                    </div>

                    {/* Interactive Chart & Affected Hosts */}
                    <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
                      <div className="md:col-span-7 rounded-xl border-0 bg-[var(--sx-landing-surface)] p-4">
                        <div className="flex items-center justify-between mb-3">
                          <span className="text-xs font-medium text-[var(--sx-landing-ivory)]">
                            Threat activity &amp; ingestion curve ({timeWindow})
                          </span>
                          <button
                            type="button"
                            onClick={() => handleModuleClick('alerts')}
                            className="text-[11px] text-[var(--sx-landing-rose-ink)] hover:text-[var(--sx-landing-ivory)] cursor-pointer"
                          >
                            View alerts →
                          </button>
                        </div>
                        <svg viewBox="0 0 360 120" className="w-full h-32" role="img" aria-label="Sample ingestion and critical alert curve">
                          <defs>
                            <linearGradient id="sxCurveTotal" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="0%" stopColor="#790B13" stopOpacity="0.45" />
                              <stop offset="100%" stopColor="#790B13" stopOpacity="0.02" />
                            </linearGradient>
                          </defs>
                          <line x1="0" y1="30" x2="360" y2="30" stroke="#FFF0DC" strokeOpacity="0.06" />
                          <line x1="0" y1="60" x2="360" y2="60" stroke="#FFF0DC" strokeOpacity="0.06" />
                          <line x1="0" y1="90" x2="360" y2="90" stroke="#FFF0DC" strokeOpacity="0.06" />
                          <path
                            d={`${buildSvgPath(curveData.total, 360, 114, 70)} L 360 120 L 0 120 Z`}
                            fill="url(#sxCurveTotal)"
                          />
                          <path
                            d={buildSvgPath(curveData.total, 360, 114, 70)}
                            fill="none"
                            stroke="#4A111A"
                            strokeWidth="2"
                          />
                          <path
                            d={buildSvgPath(curveData.crit, 360, 114, 70)}
                            fill="none"
                            stroke="#FFF0DC"
                            strokeOpacity="0.7"
                            strokeWidth="1.5"
                            strokeDasharray="4 3"
                          />
                        </svg>
                        <div className="mt-2 flex items-center gap-4 text-[11px] font-mono text-[var(--sx-landing-taupe)]">
                          <span className="inline-flex items-center gap-1.5">
                            <span className="h-[2px] w-3 bg-[var(--sx-landing-rose-ink)]" /> Total events
                          </span>
                          <span className="inline-flex items-center gap-1.5">
                            <span className="h-[2px] w-3 bg-[var(--sx-landing-ivory)]/70" /> Critical/High
                          </span>
                        </div>
                      </div>

                      <div className="md:col-span-5 rounded-xl border-0 bg-[var(--sx-landing-surface)] p-4 space-y-2.5">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-medium text-[var(--sx-landing-ivory)]">
                            Top affected endpoints
                          </span>
                          <button
                            type="button"
                            onClick={() => handleModuleClick('endpoints')}
                            className="text-[11px] text-[var(--sx-landing-rose-ink)] hover:text-[var(--sx-landing-ivory)] cursor-pointer"
                          >
                            Endpoints →
                          </button>
                        </div>
                        <div className="space-y-1.5">
                          {SAMPLE_ENDPOINTS.slice(0, 3).map((ep) => (
                            <button
                              key={ep.id}
                              type="button"
                              onClick={() => {
                                handleModuleClick('endpoints');
                                setSelectedEndpoint(ep);
                              }}
                              className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg border-0 bg-[var(--sx-landing-charcoal)]/75 hover:bg-[var(--sx-landing-glass-burgundy)] text-left cursor-pointer transition-colors"
                            >
                              <div className="min-w-0">
                                <div className="text-xs font-mono text-[var(--sx-landing-ivory)] truncate">
                                  {ep.hostname}
                                </div>
                                <div className="text-[11px] text-[var(--sx-landing-taupe)] truncate">
                                  {ep.ip}
                                </div>
                              </div>
                              <span className="text-[11px] font-mono tabular-nums text-[var(--sx-landing-rose-ink)]">
                                {ep.alerts} alerts
                              </span>
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  </>
                )}

                {/* ALERTS VIEW */}
                {activeModule === 'alerts' && (
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <h3 className="text-lg font-semibold text-[var(--sx-landing-ivory)]">
                          Alerts Management
                        </h3>
                        <p className="text-xs text-[var(--sx-landing-ivory-soft)]/72">
                          Filter by severity or select any alert row to inspect its triage summary.
                        </p>
                      </div>
                      <div className="flex flex-wrap gap-1">
                        {(['ALL', 'CRITICAL', 'HIGH', 'MEDIUM', 'LOW'] as AlertSeverity[]).map((sev) => (
                          <button
                            key={sev}
                            type="button"
                            onClick={() => setSeverityFilter(sev)}
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-mono cursor-pointer transition-colors ${
                              severityFilter === sev
                                ? 'bg-[var(--sx-landing-burgundy)] text-[#FFF0DC]'
                                : 'bg-[var(--sx-landing-surface)] text-[var(--sx-landing-taupe)] hover:text-[var(--sx-landing-ivory)]'
                            }`}
                          >
                            {sev === 'ALL' ? 'All' : sev.charAt(0) + sev.slice(1).toLowerCase()}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
                      <div className={`${selectedAlert ? 'md:col-span-7' : 'md:col-span-12'} rounded-xl border-0 bg-[var(--sx-landing-surface)] p-1.5 overflow-hidden`}>
                        {filteredAlerts.length === 0 ? (
                          <div className="p-8 text-center text-xs text-[var(--sx-landing-taupe)]">
                            No sample alerts match this filter.
                          </div>
                        ) : (
                          <div className="space-y-1">
                            {filteredAlerts.map((alert) => (
                              <button
                                key={alert.id}
                                type="button"
                                onClick={() => setSelectedAlert(alert)}
                                className={`w-full text-left rounded-lg px-3.5 py-3 flex items-center justify-between gap-3 cursor-pointer transition-colors ${
                                  selectedAlert?.id === alert.id
                                    ? 'bg-[#2B090E]/68'
                                    : 'hover:bg-[#FFF0DC]/[0.045]'
                                }`}
                              >
                                <div className="min-w-0">
                                  <div className="flex items-center gap-2">
                                    <span className={`px-1.5 py-0.5 rounded border text-[11px] font-mono ${severityBadgeClass(alert.severity)}`}>
                                      {alert.severity}
                                    </span>
                                    <span className="text-xs font-medium text-[var(--sx-landing-ivory)] truncate">
                                      {alert.title}
                                    </span>
                                  </div>
                                  <div className="mt-1 text-[11px] font-mono text-[var(--sx-landing-taupe)]">
                                    {alert.host} • {alert.mitre} • {alert.time}
                                  </div>
                                </div>
                                <span className="text-[11px] text-[var(--sx-landing-ivory-soft)]/75 shrink-0">
                                  {alert.status}
                                </span>
                              </button>
                            ))}
                          </div>
                        )}
                      </div>

                      {selectedAlert && (
                        <div className="md:col-span-5 rounded-xl border-0 bg-[var(--sx-landing-charcoal)]/90 p-4 space-y-3 shadow-[var(--sx-landing-shadow)]">
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <div className="text-[11px] font-mono text-[var(--sx-landing-rose-ink)]">
                                {selectedAlert.id} • {selectedAlert.ruleId}
                              </div>
                              <h4 className="mt-1 text-sm font-semibold text-[var(--sx-landing-ivory)]">
                                {selectedAlert.title}
                              </h4>
                            </div>
                            <button
                              type="button"
                              onClick={() => setSelectedAlert(null)}
                              aria-label="Close alert details"
                              className="p-1 text-[var(--sx-landing-taupe)] hover:text-[var(--sx-landing-ivory)] cursor-pointer"
                            >
                              <X className="h-4 w-4" />
                            </button>
                          </div>
                          <p className="text-xs leading-relaxed text-[var(--sx-landing-ivory-soft)]/82">
                            {selectedAlert.summary}
                          </p>
                          <div className="grid grid-cols-2 gap-2 pt-2 border-t border-[#FFF0DC]/8 text-[11px] font-mono">
                            <div>
                              <div className="text-[var(--sx-landing-taupe)]">Host</div>
                              <div className="text-[var(--sx-landing-ivory)]">{selectedAlert.host}</div>
                            </div>
                            <div>
                              <div className="text-[var(--sx-landing-taupe)]">MITRE ATT&amp;CK</div>
                              <div className="text-[var(--sx-landing-ivory)]">{selectedAlert.mitre}</div>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => openRealRoute('/alerts')}
                            className="w-full h-9 rounded-lg bg-[var(--sx-landing-burgundy)] hover:bg-[var(--sx-landing-burgundy-hover)] text-xs font-medium text-[#FFF0DC] cursor-pointer transition-colors"
                          >
                            Open live Alerts module
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* ENDPOINTS VIEW */}
                {activeModule === 'endpoints' && (
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <h3 className="text-lg font-semibold text-[var(--sx-landing-ivory)]">
                          Endpoint Inventory &amp; Fleet Telemetry
                        </h3>
                        <p className="text-xs text-[var(--sx-landing-ivory-soft)]/72">
                          Filter enrolled hosts by connectivity status or click a host for details.
                        </p>
                      </div>
                      <div className="flex gap-1">
                        {(['ALL', 'Online', 'Degraded', 'Offline'] as const).map((st) => (
                          <button
                            key={st}
                            type="button"
                            onClick={() => setEndpointStatusFilter(st)}
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-mono cursor-pointer transition-colors ${
                              endpointStatusFilter === st
                                ? 'bg-[var(--sx-landing-burgundy)] text-[#FFF0DC]'
                                : 'bg-[var(--sx-landing-surface)] text-[var(--sx-landing-taupe)] hover:text-[var(--sx-landing-ivory)]'
                            }`}
                          >
                            {st === 'ALL' ? 'All' : st}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="rounded-xl border-0 bg-[var(--sx-landing-surface)] overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead className="text-[11px] font-mono text-[var(--sx-landing-taupe)]">
                          <tr>
                            <th className="px-4 py-3 font-medium">Hostname</th>
                            <th className="px-4 py-3 font-medium">Platform</th>
                            <th className="px-4 py-3 font-medium">IP</th>
                            <th className="px-4 py-3 font-medium">Status</th>
                            <th className="px-4 py-3 font-medium text-right">Alerts</th>
                          </tr>
                        </thead>
                        <tbody>
                          {filteredEndpoints.map((ep) => (
                            <tr
                              key={ep.id}
                              onClick={() => setSelectedEndpoint(ep)}
                              className={`cursor-pointer transition-colors ${
                                selectedEndpoint?.id === ep.id
                                  ? 'bg-[#2B090E]/50'
                                  : 'hover:bg-[#FFF0DC]/[0.03]'
                              }`}
                            >
                              <td className="px-4 py-3 font-mono text-[var(--sx-landing-ivory)]">{ep.hostname}</td>
                              <td className="px-4 py-3 text-[var(--sx-landing-ivory-soft)]/80">{ep.os}</td>
                              <td className="px-4 py-3 font-mono text-[var(--sx-landing-taupe)]">{ep.ip}</td>
                              <td className="px-4 py-3">
                                <span className={`inline-flex items-center gap-1.5 text-[11px] font-mono ${
                                  ep.status === 'Online'
                                    ? isDark ? 'text-[#FFF0DC]' : 'text-[#4A111A]'
                                    : ep.status === 'Degraded'
                                    ? isDark ? 'text-[#FFF0DC]' : 'text-[#4A111A]'
                                    : 'text-[var(--sx-landing-rose-ink)]'
                                }`}>
                                  <span className="h-1.5 w-1.5 rounded-full bg-current" />
                                  {ep.status}
                                </span>
                              </td>
                              <td className="px-4 py-3 text-right font-mono tabular-nums text-[var(--sx-landing-ivory)]">{ep.alerts}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    {selectedEndpoint && (
                      <div className="rounded-xl border-0 bg-[#171416]/92 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
                        <div className="text-xs">
                          <span className="font-mono text-[var(--sx-landing-ivory)] font-medium">{selectedEndpoint.hostname}</span>
                          <span className="mx-2 text-[var(--sx-landing-taupe)]">•</span>
                          <span className="text-[var(--sx-landing-ivory-soft)]/80">
                            SentinelX Agent {selectedEndpoint.agent} • {selectedEndpoint.os}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => openRealRoute('/endpoints')}
                          className="text-xs font-medium text-[var(--sx-landing-rose-ink)] hover:text-[var(--sx-landing-ivory)] cursor-pointer"
                        >
                          Inspect live host →
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {/* ALL OTHER 8 REAL MODULES */}
                {activeModule !== 'dashboard' &&
                  activeModule !== 'alerts' &&
                  activeModule !== 'endpoints' && (() => {
                    const info = MODULE_SUMMARIES[activeModule];
                    return (
                      <div className="space-y-4">
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div>
                            <h3 className="text-lg font-semibold text-[var(--sx-landing-ivory)]">
                              {info.heading}
                            </h3>
                            <p className="text-xs text-[var(--sx-landing-ivory-soft)]/74 mt-0.5">
                              {info.subtitle}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => openRealRoute(activeItem.route)}
                            className="inline-flex items-center gap-1.5 px-3.5 h-8 rounded-lg bg-[var(--sx-landing-burgundy)] hover:bg-[var(--sx-landing-burgundy-hover)] text-xs font-medium text-[#FFF0DC] cursor-pointer transition-colors"
                          >
                            <span>Open {activeItem.label}</span>
                            <ArrowRight className="h-3.5 w-3.5" />
                          </button>
                        </div>

                        <div className="rounded-xl border-0 bg-[var(--sx-landing-surface)] p-1.5 space-y-1 overflow-hidden">
                          {info.rows.map((row) => (
                            <div
                              key={row.label}
                              className="flex flex-wrap items-center justify-between gap-3 rounded-lg px-3.5 py-3 hover:bg-[#FFF0DC]/[0.045] transition-colors"
                            >
                              <div className="min-w-0">
                                <div className="text-xs font-medium text-[var(--sx-landing-ivory)]">
                                  {row.label}
                                </div>
                                <div className="mt-0.5 text-[11px] font-mono text-[var(--sx-landing-taupe)]">
                                  {row.meta}
                                </div>
                              </div>
                              <span className="rounded-md border border-[#FFF0DC]/12 bg-[#2B090E]/45 px-2 py-0.5 text-[11px] font-mono text-[var(--sx-landing-ivory-soft)]">
                                {row.status}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    );
                  })()}
              </motion.div>
            </AnimatePresence>
          </div>
        </div>
      </div>

      {/* Footer Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-5 py-3 bg-[var(--sx-landing-charcoal)]/90">
        <p className="text-xs text-[var(--sx-landing-ivory-soft)]/78">
          Interactive preview using sample records. Sign in to inspect live infrastructure telemetry.
        </p>
        <button
          type="button"
          onClick={() => openRealRoute(activeItem.route)}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--sx-landing-ivory)] hover:text-[var(--sx-landing-rose-ink)] transition-colors shrink-0 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--sx-landing-ivory)] rounded-sm"
        >
          <span>Open {activeItem.label}</span>
          <ArrowRight className="h-3.5 w-3.5" />
        </button>
      </div>
    </GlassPanel>
  );
};
