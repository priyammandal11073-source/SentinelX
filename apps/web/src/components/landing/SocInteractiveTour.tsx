import React, { useEffect, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  FileText,
  Globe,
  Layers,
  Lock,
  ShieldCheck,
  Terminal,
  Zap,
} from '../icons';
import { gsap, useGSAP, GSAP_EASE } from '../../lib/gsap';
import { AnimatedVectorHudOverlay } from './AnimatedVectorHudOverlay';

export interface SocPageSpec {
  id: string;
  route: string;
  group: 'Monitor' | 'Investigate' | 'Operate' | 'System';
  title: string;
  tagline: string;
  description: string;
  highlights: string[];
  bgImage: string;
  metrics: { label: string; value: string }[];
  rows: { col1: string; col2: string; col3: string; badge: string; tone: 'critical' | 'high' | 'medium' | 'ok' }[];
  icon: React.ComponentType<{ className?: string }>;
}

export const SOC_PAGES: SocPageSpec[] = [
  {
    id: 'dashboard',
    route: '/dashboard',
    group: 'Monitor',
    title: 'SOC Dashboard',
    tagline: 'Real-time operational command center.',
    description:
      'Monitors alert volume, active incidents, endpoint health, MITRE coverage, and ingestion throughput from one live overview so analysts spot spikes immediately.',
    highlights: ['Live KPI sparklines & EPS trend', 'Alert severity distribution donut', 'Active incident queue & host topology'],
    bgImage: '/soc-bg-monitor.jpg',
    metrics: [
      { label: 'Open Alerts', value: '24' },
      { label: 'Active Incidents', value: '6' },
      { label: 'Pipeline EPS', value: '42.8k' },
    ],
    rows: [
      { col1: 'INC-2041', col2: 'Credential stuffing burst', col3: 'IDP-EDGE-01', badge: 'Critical', tone: 'critical' },
      { col1: 'INC-2040', col2: 'Suspicious PowerShell chain', col3: 'WS-FIN-042', badge: 'High', tone: 'high' },
      { col1: 'INC-2039', col2: 'Anomalous egress volume', col3: 'SRV-API-03', badge: 'Medium', tone: 'medium' },
    ],
    icon: Activity,
  },
  {
    id: 'alerts',
    route: '/alerts',
    group: 'Monitor',
    title: 'Alerts Queue',
    tagline: 'Prioritized triage with full entity context.',
    description:
      'Filters, searches, and triages incoming security alerts with severity badges, status transitions, and instant inspection modals before escalating to incidents.',
    highlights: ['Multi-facet severity & status filters', 'One-click alert detail drawer', 'Fast triage status updates'],
    bgImage: '/soc-scene-alerts.jpg',
    metrics: [
      { label: 'Critical', value: '3' },
      { label: 'High', value: '9' },
      { label: 'Acknowledged', value: '12' },
    ],
    rows: [
      { col1: 'ALT-9482', col2: 'Encoded PowerShell execution', col3: 'WS-FIN-042', badge: 'Critical', tone: 'critical' },
      { col1: 'ALT-9481', col2: 'C2 beacon signature match', col3: 'SRV-API-03', badge: 'High', tone: 'high' },
      { col1: 'ALT-9480', col2: 'Repeated MFA push denied', col3: 'IDP-EDGE-01', badge: 'Medium', tone: 'medium' },
    ],
    icon: AlertTriangle,
  },
  {
    id: 'incidents',
    route: '/incidents',
    group: 'Monitor',
    title: 'Incidents',
    tagline: 'End-to-end case management & containment.',
    description:
      'Correlates related alerts into trackable cases with assigned responders, investigation timelines, containment actions, and resolution notes.',
    highlights: ['Linked alerts & affected hosts', 'Responder assignment & SLA tracking', 'Audit-ready timeline history'],
    bgImage: '/soc-scene-incidents.jpg',
    metrics: [
      { label: 'Investigating', value: '4' },
      { label: 'Contained', value: '2' },
      { label: 'Median MTTR', value: '38s' },
    ],
    rows: [
      { col1: 'INC-2041', col2: 'Identity brute-force campaign', col3: 'SOC Lead', badge: 'Investigating', tone: 'critical' },
      { col1: 'INC-2038', col2: 'Malicious macro execution', col3: 'IR Tier-2', badge: 'Contained', tone: 'ok' },
      { col1: 'INC-2037', col2: 'Privilege escalation attempt', col3: 'IR Tier-1', badge: 'High', tone: 'high' },
    ],
    icon: ShieldCheck,
  },
  {
    id: 'events',
    route: '/events',
    group: 'Investigate',
    title: 'Events Explorer',
    tagline: 'High-speed raw telemetry search.',
    description:
      'Queries normalized security events across endpoints, identity providers, and network sensors to reconstruct attacker movement step by step.',
    highlights: ['Structured event schema view', 'Host & process lineage filtering', 'Instant pivot from alerts'],
    bgImage: '/soc-bg-investigate.jpg',
    metrics: [
      { label: 'Indexed / 24h', value: '3.7M' },
      { label: 'Query Latency', value: '42ms' },
      { label: 'Active Streams', value: '18' },
    ],
    rows: [
      { col1: 'process_create', col2: 'powershell.exe -enc ...', col3: 'WS-FIN-042', badge: 'Alerted', tone: 'high' },
      { col1: 'net_connect', col2: '198.51.100.42:443', col3: 'SRV-API-03', badge: 'Flagged', tone: 'medium' },
      { col1: 'auth_login', col2: 'SSO token issued', col3: 'IDP-EDGE-01', badge: 'Normal', tone: 'ok' },
    ],
    icon: Terminal,
  },
  {
    id: 'endpoints',
    route: '/endpoints',
    group: 'Investigate',
    title: 'Endpoints & EDR',
    tagline: 'Live fleet inventory & host isolation.',
    description:
      'Tracks every managed workstation and server with agent health, OS metadata, active alerts, and one-click containment controls.',
    highlights: ['Real-time agent heartbeat status', 'OS & risk score inventory', 'Remote isolation workflow'],
    bgImage: '/soc-scene-endpoints.jpg',
    metrics: [
      { label: 'Online Hosts', value: '1,284' },
      { label: 'At Risk', value: '5' },
      { label: 'Isolated', value: '0' },
    ],
    rows: [
      { col1: 'WS-FIN-042', col2: 'Windows 11 · Agent 2.4', col3: 'Finance', badge: 'At Risk', tone: 'critical' },
      { col1: 'SRV-API-03', col2: 'Ubuntu 22.04 · Agent 2.4', col3: 'Production', badge: 'Healthy', tone: 'ok' },
      { col1: 'WS-DEV-118', col2: 'macOS 15 · Agent 2.4', col3: 'Engineering', badge: 'Healthy', tone: 'ok' },
    ],
    icon: Terminal,
  },
  {
    id: 'log-sources',
    route: '/log-sources',
    group: 'Investigate',
    title: 'Log Sources',
    tagline: 'Connector health & ingestion pipelines.',
    description:
      'Monitors every firewall, cloud audit stream, IdP, and syslog collector to verify events are arriving continuously with zero silent drops.',
    highlights: ['Connector status & lag tracking', 'EPS throughput per source', 'Parser health diagnostics'],
    bgImage: '/soc-scene-log-sources.jpg',
    metrics: [
      { label: 'Active Sources', value: '28' },
      { label: 'Degraded', value: '1' },
      { label: 'Drop Rate', value: '0.01%' },
    ],
    rows: [
      { col1: 'Windows Event Collector', col2: 'Syslog / TLS', col3: '18.2k EPS', badge: 'Online', tone: 'ok' },
      { col1: 'CloudTrail Audit', col2: 'REST Stream', col3: '11.4k EPS', badge: 'Online', tone: 'ok' },
      { col1: 'Branch Firewall FW-02', col2: 'UDP 514', col3: 'Delayed 4m', badge: 'Degraded', tone: 'high' },
    ],
    icon: Layers,
  },
  {
    id: 'threat-intel',
    route: '/threat-intel',
    group: 'Investigate',
    title: 'Threat Intelligence',
    tagline: 'IOC inventory & rapid enrichment.',
    description:
      'Centralizes malicious IPs, domains, URLs, and file hashes from curated feeds with quick lookup cards and automated alert enrichment.',
    highlights: ['Instant IOC quick lookup', 'Feed sync status & confidence scores', 'Recent enrichment activity feed'],
    bgImage: '/soc-scene-threat-intel.jpg',
    metrics: [
      { label: 'Tracked IOCs', value: '84.2k' },
      { label: 'Active Feeds', value: '7' },
      { label: 'Matches / 24h', value: '19' },
    ],
    rows: [
      { col1: '198.51.100.42', col2: 'C2 Infrastructure', col3: 'Feed: AbuseCH', badge: 'Malicious', tone: 'critical' },
      { col1: 'login-verify[.]net', col2: 'Phishing Domain', col3: 'Feed: OpenCTI', badge: 'High Risk', tone: 'high' },
      { col1: 'a4f9...d21c', col2: 'Dropped Payload Hash', col3: 'Internal Hunt', badge: 'Blocked', tone: 'ok' },
    ],
    icon: Globe,
  },
  {
    id: 'detection-rules',
    route: '/detection-rules',
    group: 'Investigate',
    title: 'Detection Rules',
    tagline: 'Customizable Sigma-style analytics.',
    description:
      'Author, tune, test, and enable detection logic across your telemetry streams while keeping false positives low and coverage transparent.',
    highlights: ['One-click enable / disable toggles', 'Severity & MITRE tactic tagging', 'Hit count & noise visibility'],
    bgImage: '/soc-scene-detection-rules.jpg',
    metrics: [
      { label: 'Active Rules', value: '186' },
      { label: 'Triggered / 24h', value: '42' },
      { label: 'Drafts', value: '9' },
    ],
    rows: [
      { col1: 'RULE-104', col2: 'Encoded PowerShell Spawn', col3: 'T1059.001', badge: 'Enabled', tone: 'ok' },
      { col1: 'RULE-219', col2: 'LSASS Memory Access', col3: 'T1003.001', badge: 'Enabled', tone: 'ok' },
      { col1: 'RULE-311', col2: 'Suspicious Cron Persistence', col3: 'T1053.003', badge: 'Tuning', tone: 'medium' },
    ],
    icon: ShieldCheck,
  },
  {
    id: 'mitre-attack',
    route: '/mitre-attack',
    group: 'Investigate',
    title: 'MITRE ATT&CK',
    tagline: 'Coverage matrix across adversary tactics.',
    description:
      'Visualizes which enterprise techniques are covered by active rules and recent detections so engineering teams prioritize blind spots first.',
    highlights: ['Tactic-by-tactic heatmap', 'Technique detection counts', 'Gap analysis for rule authoring'],
    bgImage: '/soc-scene-mitre-attack.jpg',
    metrics: [
      { label: 'Techniques Mapped', value: '142' },
      { label: 'Tactics Covered', value: '12 / 14' },
      { label: 'Coverage', value: '78%' },
    ],
    rows: [
      { col1: 'Execution', col2: 'T1059 · Command & Scripting', col3: '14 Rules', badge: 'Covered', tone: 'ok' },
      { col1: 'Credential Access', col2: 'T1003 · OS Credential Dumping', col3: '9 Rules', badge: 'Covered', tone: 'ok' },
      { col1: 'Exfiltration', col2: 'T1041 · Exfil Over C2', col3: '2 Rules', badge: 'Partial', tone: 'medium' },
    ],
    icon: Layers,
  },
  {
    id: 'playbooks',
    route: '/playbooks',
    group: 'Operate',
    title: 'SOAR Playbooks',
    tagline: 'Automated containment & response.',
    description:
      'Standardizes incident response with repeatable playbooks, manual trigger modals, dry-run checks, and complete execution audit trails.',
    highlights: ['Playbook inventory & triggers', 'Step-by-step execution drawer', 'Approval gates for high-risk actions'],
    bgImage: '/soc-bg-operate.jpg',
    metrics: [
      { label: 'Playbooks', value: '22' },
      { label: 'Runs / 24h', value: '64' },
      { label: 'Success Rate', value: '99.2%' },
    ],
    rows: [
      { col1: 'Isolate Compromised Host', col2: 'EDR Action', col3: '12 runs', badge: 'Success', tone: 'ok' },
      { col1: 'Revoke Risky SSO Session', col2: 'Identity Action', col3: '31 runs', badge: 'Success', tone: 'ok' },
      { col1: 'Block Malicious C2 IP', col2: 'Firewall Action', col3: '21 runs', badge: 'Running', tone: 'medium' },
    ],
    icon: Zap,
  },
  {
    id: 'reports',
    route: '/reports',
    group: 'Operate',
    title: 'Reports & Compliance',
    tagline: 'Board-ready exports & control matrices.',
    description:
      'Builds executive summaries, tracks compliance controls across SOC 2 / ISO 27001 / NIST, and maintains a searchable history of generated reports.',
    highlights: ['Compliance control matrix editor', 'Live report builder & preview', 'Scheduled PDF/CSV export history'],
    bgImage: '/soc-bg-system.jpg',
    metrics: [
      { label: 'Controls Passing', value: '94%' },
      { label: 'Reports / Month', value: '18' },
      { label: 'Frameworks', value: '3' },
    ],
    rows: [
      { col1: 'SOC 2 Type II', col2: 'CC7.2 Anomaly Monitoring', col3: 'Automated', badge: 'Passing', tone: 'ok' },
      { col1: 'ISO 27001', col2: 'A.12.4 Logging & Monitoring', col3: 'Automated', badge: 'Passing', tone: 'ok' },
      { col1: 'NIST CSF', col2: 'RS.MI-1 Incident Containment', col3: 'Review Due', badge: 'Attention', tone: 'medium' },
    ],
    icon: FileText,
  },
  {
    id: 'admin',
    route: '/admin',
    group: 'System',
    title: 'System Administration',
    tagline: 'RBAC, users, retention & system health.',
    description:
      'Manages analyst accounts, granular role permissions, retention purge policies, audit logs, and live backend health telemetry.',
    highlights: ['User directory & password resets', 'Role & permission matrix editor', 'Audit log explorer & retention'],
    bgImage: '/soc-bg-system.jpg',
    metrics: [
      { label: 'Active Analysts', value: '36' },
      { label: 'Roles Defined', value: '4' },
      { label: 'API Health', value: 'Healthy' },
    ],
    rows: [
      { col1: 'admin@sentinelx.local', col2: 'ADMIN', col3: 'MFA Enabled', badge: 'Active', tone: 'ok' },
      { col1: 'ir-lead@sentinelx.local', col2: 'INCIDENT_RESPONDER', col3: 'MFA Enabled', badge: 'Active', tone: 'ok' },
      { col1: 'analyst@sentinelx.local', col2: 'SECURITY_ANALYST', col3: 'Session Active', badge: 'Active', tone: 'ok' },
    ],
    icon: Lock,
  },
  {
    id: 'ui-audit',
    route: '/ui-audit',
    group: 'System',
    title: 'UI Audit & Repair',
    tagline: 'Automated visual QA & diff review.',
    description:
      'Tracks UI issues across routes and viewports, compares before/after evidence screenshots, and reviews repair proposals before shipping.',
    highlights: ['Issue overview & severity list', 'Interactive diff & evidence modal', 'Approve / reject repair history'],
    bgImage: '/soc-bg-investigate.jpg',
    metrics: [
      { label: 'Routes Audited', value: '14' },
      { label: 'Open Issues', value: '2' },
      { label: 'Pass Rate', value: '96%' },
    ],
    rows: [
      { col1: '/dashboard', col2: 'Desktop 1440px', col3: '0 regressions', badge: 'Passed', tone: 'ok' },
      { col1: '/alerts', col2: 'Mobile 390px', col3: 'Overflow check', badge: 'Review', tone: 'medium' },
      { col1: '/settings', col2: 'Dark / Light', col3: 'Contrast check', badge: 'Passed', tone: 'ok' },
    ],
    icon: CheckCircle2,
  },
  {
    id: 'settings',
    route: '/settings',
    group: 'System',
    title: 'Settings',
    tagline: 'Account security & workspace preferences.',
    description:
      'Lets analysts manage MFA/passkeys, profile photos, theme appearance, and motion preferences to tailor their SOC console.',
    highlights: ['Account security & WebAuthn', 'Dark / light theme switching', 'Motion preference controls'],
    bgImage: '/soc-scene-settings.jpg',
    metrics: [
      { label: 'Security Score', value: 'Strong' },
      { label: 'MFA Status', value: 'Enabled' },
      { label: 'Theme', value: 'Adaptive' },
    ],
    rows: [
      { col1: 'Passkey / WebAuthn', col2: 'Hardware key registered', col3: 'Last used today', badge: 'Active', tone: 'ok' },
      { col1: 'Session Timeout', col2: '30 minutes idle', col3: 'Policy enforced', badge: 'Active', tone: 'ok' },
      { col1: 'Reduced Motion', col2: 'Follows OS preference', col3: 'Accessible', badge: 'Synced', tone: 'ok' },
    ],
    icon: Lock,
  },
];

interface PageScreenshotCardProps {
  page: SocPageSpec;
  isDark: boolean;
  onNavigate: (route: string) => void;
}

const PageScreenshotCard: React.FC<PageScreenshotCardProps> = ({ page, isDark, onNavigate }) => {
  const [activeRowIdx, setActiveRowIdx] = useState(0);
  const border = isDark ? 'border-[#4A111A]' : 'border-[#4A111A]/25';
  const muted = isDark ? 'text-[#FFF0DC]/70' : 'text-[#171416]/70';
  const panelBg = isDark ? 'bg-[#171416]/90 backdrop-blur-xl' : 'bg-[#FFF0DC]/92 backdrop-blur-xl';
  const Icon = page.icon;

  const badgeClass = (tone: SocPageSpec['rows'][number]['tone']) => {
    if (tone === 'critical') return 'bg-[#790B13]/15 text-[#790B13]';
    if (tone === 'high') return 'bg-[#4A111A]/15 text-[#4A111A]';
    if (tone === 'medium') return 'bg-[#4A111A]/15 text-[#4A111A]';
    return 'bg-[#4A111A]/15 text-[#4A111A]';
  };

  return (
    <div className={`overflow-hidden rounded-2xl border shadow-2xl ${border} ${panelBg}`}>
      {/* Mock Browser Chrome */}
      <div className={`flex items-center justify-between border-b px-4 py-2.5 ${border}`}>
        <div className="flex items-center gap-2">
          <span className="h-3 w-3 rounded-full bg-[#FF5F57] ring-1 ring-inset ring-black/15" />
          <span className="h-3 w-3 rounded-full bg-[#FEBC2E] ring-1 ring-inset ring-black/15" />
          <span className="h-3 w-3 rounded-full bg-[#28C840] ring-1 ring-inset ring-black/15" />
          <span className={`ml-2 font-mono text-[11px] ${muted}`}>sentinelx.local{page.route}</span>
        </div>
        <button
          type="button"
          onClick={() => onNavigate(page.route)}
          className="inline-flex items-center gap-1 rounded-md bg-[#790B13]/15 px-2 py-0.5 font-mono text-[10px] font-semibold text-[#790B13] hover:bg-[#790B13] hover:text-[#FFF0DC] dark:text-[#790B13]"
        >
          <Icon className="h-3 w-3" />
          OPEN LIVE
        </button>
      </div>

      {/* Screenshot Inner App Frame (Sidebar + Main View) */}
      <div className="grid sm:grid-cols-12">
        {/* Mini Sidebar Preview */}
        <div className={`hidden border-r p-3 sm:col-span-3 sm:flex sm:flex-col sm:gap-1.5 ${border} ${isDark ? 'bg-[#0B090A]/25' : 'bg-[#171416]/[0.03]'}`}>
          <div className={`mb-1 px-1.5 font-mono text-[9px] font-semibold uppercase tracking-wider ${muted}`}>
            SentinelX
          </div>
          {['Overview', page.title.split(' ')[0], 'Timeline', 'Exports'].map((label, i) => (
            <div
              key={label}
              className={`rounded-md px-2 py-1.5 text-[10px] font-medium ${
                i === 1
                  ? 'bg-[#790B13] text-[#FFF0DC]'
                  : isDark
                    ? 'text-[#FFF0DC]/70'
                    : 'text-[#171416]/70'
              }`}
            >
              {label}
            </div>
          ))}
          <div className="mt-auto pt-4">
            <div className={`text-[9px] ${muted}`}>Pipeline Health</div>
            <div className="mt-1 flex items-end gap-0.5">
              {[45, 70, 55, 88, 72, 95, 80].map((h, i) => (
                <span
                  key={i}
                  className="w-1.5 rounded-t bg-[#790B13]/80"
                  style={{ height: `${Math.round(h * 0.22)}px` }}
                />
              ))}
            </div>
          </div>
        </div>

        {/* Main Interactive Content */}
        <div className="space-y-3.5 p-4 sm:col-span-9">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <div className="text-sm font-bold leading-tight">{page.title}</div>
              <p className={`mt-0.5 text-[11px] ${muted}`}>{page.tagline}</p>
            </div>
            <span className="inline-flex items-center gap-1 rounded-full bg-[#4A111A]/15 px-2 py-0.5 text-[9px] font-semibold text-[#4A111A]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#4A111A]" />
              Live Sync
            </span>
          </div>

          <div className="grid grid-cols-3 gap-2">
            {page.metrics.map((m) => (
              <div
                key={m.label}
                className={`rounded-xl border p-2.5 ${border} ${
                  isDark ? 'bg-[#FFF0DC]/[0.05]' : 'bg-[#FFF0DC]/85'
                }`}
              >
                <div className={`text-[10px] ${muted}`}>{m.label}</div>
                <div className="mt-0.5 font-mono text-base font-bold">{m.value}</div>
              </div>
            ))}
          </div>

          <div className={`overflow-hidden rounded-xl border ${border}`}>
            {page.rows.map((row, idx) => {
              const isSelected = activeRowIdx === idx;
              return (
                <button
                  key={row.col1}
                  type="button"
                  onClick={() => setActiveRowIdx(idx)}
                  className={`flex w-full items-center justify-between gap-2 border-b px-3 py-2.5 text-left text-xs transition-colors last:border-b-0 ${border} ${
                    isSelected
                      ? isDark
                        ? 'bg-[#790B13]/30'
                        : 'bg-[#790B13]/10'
                      : isDark
                        ? 'hover:bg-[#FFF0DC]/[0.06]'
                        : 'hover:bg-[#171416]/[0.04]'
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <span className="shrink-0 font-mono text-[10px] font-semibold opacity-85">{row.col1}</span>
                    <span className="truncate font-medium">{row.col2}</span>
                  </div>
                  <span className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${badgeClass(row.tone)}`}>
                    {row.badge}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Interactive Selected Row Detail Strip */}
          {page.rows[activeRowIdx] && (
            <div className={`flex items-center justify-between gap-3 rounded-lg border px-3 py-2 text-[11px] ${border} ${isDark ? 'bg-[#790B13]/15' : 'bg-[#790B13]/[0.07]'}`}>
              <div className="min-w-0 truncate">
                <span className="font-mono font-semibold text-[#790B13] dark:text-[#790B13]">
                  {page.rows[activeRowIdx].col1}
                </span>{' '}
                · {page.rows[activeRowIdx].col3}
              </div>
              <button
                type="button"
                onClick={() => onNavigate(page.route)}
                className="shrink-0 font-semibold text-[#790B13] hover:underline dark:text-[#790B13]"
              >
                Inspect →
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

interface SocInteractiveTourProps {
  isDark: boolean;
  onNavigate: (route: string) => void;
}

/**
 * 14 Full-Screen Scrollytelling Scenes
 *
 * Each SOC page occupies its own full-screen section (`min-h-screen`), showing
 * only that single page and its explanation at a time. As you scroll, the
 * full-screen background automatically blurs out and the next scene's
 * background de-blurs smoothly into view.
 */
export const SocInteractiveTour: React.FC<SocInteractiveTourProps> = ({ isDark, onNavigate }) => {
  const [activeIdx, setActiveIdx] = useState(0);
  const [tourVisible, setTourVisible] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const sceneRefs = useRef<(HTMLElement | null)[]>([]);

  // Track whether the tour container is on screen + which single scene is active
  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined' || !rootRef.current) return;

    const visibilityObserver = new IntersectionObserver(
      (entries) => {
        setTourVisible(entries[0]?.isIntersecting ?? false);
      },
      { threshold: 0.02 }
    );
    visibilityObserver.observe(rootRef.current);

    const sceneObserver = new IntersectionObserver(
      (entries) => {
        const best = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
        if (!best) return;
        const idx = Number(best.target.getAttribute('data-scene-index'));
        if (!Number.isNaN(idx)) {
          setActiveIdx(idx);
        }
      },
      {
        rootMargin: '-25% 0px -25% 0px',
        threshold: [0.2, 0.45, 0.7],
      }
    );

    sceneRefs.current.forEach((el) => {
      if (el) sceneObserver.observe(el);
    });

    return () => {
      visibilityObserver.disconnect();
      sceneObserver.disconnect();
    };
  }, []);

  useGSAP(
    () => {
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      gsap.utils.toArray<HTMLElement>('.sx-scene-content').forEach((el) => {
        gsap.from(el, {
          y: 30,
          opacity: 0,
          duration: 0.7,
          ease: GSAP_EASE.emphasized,
          clearProps: 'transform,opacity',
          scrollTrigger: {
            trigger: el,
            start: 'top 78%',
            once: true,
          },
        });
      });
    },
    { scope: rootRef }
  );

  const muted = isDark ? 'text-[#FFF0DC]/70' : 'text-[#171416]/70';

  return (
    <div ref={rootRef} className="relative">
      {/* Full-Screen Character Vector Scenes + Aligned Live Animated Vector HUD */}
      <div
        className={`pointer-events-none fixed inset-0 z-0 transition-opacity duration-500 ${
          tourVisible ? 'opacity-100' : 'opacity-0'
        }`}
        aria-hidden="true"
      >
        {SOC_PAGES.map((page, idx) => {
          const isCurrent = idx === activeIdx;
          return (
            <img
              key={page.id}
              src={page.bgImage}
              alt=""
              className={`absolute inset-0 h-full w-full object-cover object-center transition-all duration-700 ease-out ${
                isDark ? '' : 'invert'
              }`}
              style={{
                opacity: isCurrent ? (isDark ? 0.78 : 0.36) : 0,
                filter: isCurrent ? 'blur(2.5px) brightness(1.14) saturate(1.12)' : 'blur(22px)',
                transform: isCurrent ? 'scale(1)' : 'scale(1.04)',
              }}
            />
          );
        })}
        <div
          className="absolute inset-0"
          style={{
            background: isDark
              ? 'radial-gradient(ellipse at 50% 50%, rgba(23, 20, 22, 0.28) 0%, rgba(23, 20, 22, 0.58) 100%)'
              : 'radial-gradient(ellipse at 50% 50%, rgba(255, 240, 220, 0.48) 0%, rgba(255, 240, 220, 0.74) 100%)',
          }}
        />
        <AnimatedVectorHudOverlay isDark={isDark} variant={activeIdx} />
      </div>

      {/* Subtle Fixed Scene Progress Rail (Right Edge) */}
      <div
        className={`fixed right-4 top-1/2 z-30 hidden -translate-y-1/2 flex-col gap-2 transition-opacity duration-300 lg:flex ${
          tourVisible ? 'opacity-100' : 'pointer-events-none opacity-0'
        }`}
        aria-label="SOC scene navigation"
      >
        {SOC_PAGES.map((page, idx) => {
          const isCurrent = idx === activeIdx;
          return (
            <button
              key={page.id}
              type="button"
              title={page.title}
              aria-label={`Jump to ${page.title}`}
              onClick={() => sceneRefs.current[idx]?.scrollIntoView({ behavior: 'smooth', block: 'center' })}
              className={`h-2 rounded-full transition-all duration-300 ${
                isCurrent ? 'w-2 bg-[#790B13] ring-2 ring-[#790B13]/40' : 'w-2 bg-current/25 hover:bg-current/60'
              }`}
            />
          );
        })}
      </div>

      {/* 14 Full-Screen Single-Page Scenes */}
      <div className="relative z-10">
        {SOC_PAGES.map((page, idx) => {
          const isReversed = idx % 2 === 1;
          const Icon = page.icon;

          return (
            <section
              key={page.id}
              data-scene-index={idx}
              ref={(el) => {
                sceneRefs.current[idx] = el;
              }}
              className="flex min-h-screen items-center py-20"
            >
              <div className="sx-scene-content mx-auto grid w-full max-w-7xl items-center gap-10 px-6 lg:grid-cols-12 lg:gap-14">
                {/* Explanation Column */}
                <div className={`lg:col-span-5 ${isReversed ? 'lg:order-2' : 'lg:order-1'}`}>
                  <div className="inline-flex items-center gap-2 rounded-full bg-[#790B13]/20 px-3 py-1 font-mono text-xs font-semibold text-[#790B13] dark:text-[#790B13]">
                    <Icon className="h-3.5 w-3.5" />
                    <span>
                      {String(idx + 1).padStart(2, '0')} / {SOC_PAGES.length} · {page.group}
                    </span>
                  </div>
                  <h3 className="mt-4 text-3xl font-bold tracking-tight sm:text-4xl">{page.title}</h3>
                  <p className="mt-2 text-base font-medium text-[#790B13] dark:text-[#790B13]">{page.tagline}</p>
                  <p className={`mt-4 text-base leading-relaxed ${muted}`}>{page.description}</p>

                  <ul className="mt-6 space-y-2.5">
                    {page.highlights.map((h) => (
                      <li key={h} className="flex items-center gap-2.5 text-sm font-medium">
                        <CheckCircle2 className="h-4 w-4 shrink-0 text-[#790B13] dark:text-[#790B13]" />
                        <span>{h}</span>
                      </li>
                    ))}
                  </ul>

                  <div className="mt-8 flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      onClick={() => onNavigate(page.route)}
                      className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#790B13] px-5 text-sm font-semibold text-[#FFF0DC] shadow-lg shadow-[#790B13]/25 transition-colors hover:bg-[#790B13]"
                    >
                      Open {page.title}
                      <ArrowRight className="h-4 w-4" />
                    </button>
                    <span className={`font-mono text-xs ${muted}`}>{page.route}</span>
                  </div>
                </div>

                {/* Single Interactive Screenshot for This Scene */}
                <div className={`lg:col-span-7 ${isReversed ? 'lg:order-1' : 'lg:order-2'}`}>
                  <PageScreenshotCard page={page} isDark={isDark} onNavigate={onNavigate} />
                </div>
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
};
