import type { SceneTransitionPreset } from '../sceneTransitions';

export type HudVariant =
  | 'radar'
  | 'alerts'
  | 'incidents'
  | 'events'
  | 'endpoints'
  | 'ingestion'
  | 'intel'
  | 'rules'
  | 'mitre'
  | 'playbooks'
  | 'reports'
  | 'admin'
  | 'audit'
  | 'settings';

export interface StorytellingSceneConfig {
  id: string;
  number: string;
  moduleKey: string;
  title: string;
  shortTitle: string;
  route: string;
  environmentLabel: string;
  description: string;
  capabilities: string[];
  /** Static poster fallback (kept as `illustration` for backward compatibility) */
  illustration: string;
  /** Looping 2D animated scene video clip */
  videoSrc: string;
  /** High-resolution WebP poster frame */
  posterSrc: string;
  /** Responsive object-position focal alignment */
  objectPosition: string;
  /** Unique GSAP + ScrollTrigger cinematic transition preset */
  transitionPreset: SceneTransitionPreset;
  illustrationAlt: string;
  hudVariant: HudVariant;
  align: 'left' | 'right';
  roleNote?: string;
}

export const HERO_SCENE_MEDIA = {
  videoSrc: '/scenes/scene-01-hero.mp4',
  posterSrc: '/scenes/scene-01-hero.webp',
  alt: 'SentinelX Security Operations City featuring modern illuminated office towers, central headquarters, moving traffic, and cybersecurity analysts working inside a glass-walled operations centre',
  objectPosition: 'object-center sm:object-[60%_38%]',
} as const;

export const STORYTELLING_SCENES: StorytellingSceneConfig[] = [
  {
    id: 'scene-dashboard',
    number: '01',
    moduleKey: 'dashboard',
    title: 'Dashboard',
    shortTitle: 'Dashboard',
    route: '/dashboard',
    environmentLabel: 'Security Command Centre',
    description:
      'A unified operational nerve center delivering real-time situational awareness across alerts, active incidents, endpoint health, and ingestion throughput.',
    capabilities: [
      'Real-time KPI telemetry and MTTD/MTTR tracking',
      'Live threat activity and severity distribution charts',
      'End-to-end ingestion pipeline health monitoring',
      'Recent analyst actions and prioritized incident feed',
    ],
    illustration: '/scenes/scene-02-dashboard.webp',
    videoSrc: '/scenes/scene-02-dashboard.mp4',
    posterSrc: '/scenes/scene-02-dashboard.webp',
    objectPosition: 'object-center',
    transitionPreset: 'monitor-dive',
    illustrationAlt: 'Illustrated cybersecurity command centre with analysts typing at workstations and a senior analyst reviewing live monitoring displays',
    hudVariant: 'radar',
    align: 'left',
  },
  {
    id: 'scene-alerts',
    number: '02',
    moduleKey: 'alerts',
    title: 'Alerts',
    shortTitle: 'Alerts',
    route: '/alerts',
    environmentLabel: 'Threat Monitoring Facility',
    description:
      'Cut through alert fatigue with pre-enriched, severity-ranked signals ready for rapid triage, deduplication, and escalation into active investigations.',
    capabilities: [
      'Automatic severity classification and triage queues',
      'Inline filtering by status, host, and detection rule',
      'One-click escalation from alert to full incident',
      'Structured inspection panel with host and IOC context',
    ],
    illustration: '/scenes/scene-03-alerts.webp',
    videoSrc: '/scenes/scene-03-alerts.mp4',
    posterSrc: '/scenes/scene-03-alerts.webp',
    objectPosition: 'object-center',
    transitionPreset: 'door-wipe-left',
    illustrationAlt: 'Illustrated threat monitoring room with analysts investigating alerts in front of a scanning radar wall',
    hudVariant: 'alerts',
    align: 'right',
  },
  {
    id: 'scene-incidents',
    number: '03',
    moduleKey: 'incidents',
    title: 'Incidents',
    shortTitle: 'Incidents',
    route: '/incidents',
    environmentLabel: 'Incident Response Office',
    description:
      'Coordinate high-priority investigations with unified timelines, evidence correlation, ownership assignment, and auditable containment tracking.',
    capabilities: [
      'Collaborative incident lifecycle from triage to closure',
      'Correlated alert, host, and artifact evidence boards',
      'SLA tracking and escalation status indicators',
      'Direct pivot into automated containment playbooks',
    ],
    illustration: '/scenes/scene-04-incidents.webp',
    videoSrc: '/scenes/scene-04-incidents.mp4',
    posterSrc: '/scenes/scene-04-incidents.webp',
    objectPosition: 'object-center',
    transitionPreset: 'war-room-iris',
    illustrationAlt: 'Illustrated incident response office with a team leader pointing at an incident timeline display while responders collaborate at laptops',
    hudVariant: 'incidents',
    align: 'left',
  },
  {
    id: 'scene-events',
    number: '04',
    moduleKey: 'events',
    title: 'Events',
    shortTitle: 'Events',
    route: '/events',
    environmentLabel: 'Security Event Monitoring Centre',
    description:
      'Explore high-volume normalized security telemetry across endpoints, authentication systems, and network sensors with sub-second filtering.',
    capabilities: [
      'Normalized schema across heterogeneous log streams',
      'Interactive classification and time-range slicing',
      'Raw payload inspection with extracted entity tags',
      'Direct correlation links to triggered detection rules',
    ],
    illustration: '/scenes/scene-05-events.webp',
    videoSrc: '/scenes/scene-05-events.mp4',
    posterSrc: '/scenes/scene-05-events.webp',
    objectPosition: 'object-center',
    transitionPreset: 'corridor-pan',
    illustrationAlt: 'Illustrated security event monitoring centre with analysts inspecting streaming telemetry consoles and a colleague walking past a glass corridor',
    hudVariant: 'events',
    align: 'right',
  },
  {
    id: 'scene-endpoints',
    number: '05',
    moduleKey: 'endpoints',
    title: 'Endpoints',
    shortTitle: 'Endpoints',
    route: '/endpoints',
    environmentLabel: 'Connected Device Environment',
    description:
      'Maintain continuous visibility over workstations, servers, and laptops with live agent health monitoring, process inspection, and rapid containment.',
    capabilities: [
      'Live agent heartbeat and connectivity health status',
      'OS version, IP address, and last-seen inventory',
      'Quick isolation and response command tracking',
      'Host-scoped alert history and risk posture view',
    ],
    illustration: '/scenes/scene-06-endpoints.webp',
    videoSrc: '/scenes/scene-06-endpoints.mp4',
    posterSrc: '/scenes/scene-06-endpoints.webp',
    objectPosition: 'object-center',
    transitionPreset: 'diagonal-unmask',
    illustrationAlt: 'Illustrated connected device office where a cybersecurity engineer inspects an endpoint laptop beside desktop workstations and a glowing network cabinet',
    hudVariant: 'endpoints',
    align: 'left',
  },
  {
    id: 'scene-log-sources',
    number: '06',
    moduleKey: 'log-sources',
    title: 'Log Sources',
    shortTitle: 'Log Sources',
    route: '/log-sources',
    environmentLabel: 'Server & Data Ingestion Facility',
    description:
      'Monitor every collector, syslog receiver, and cloud connector feeding SentinelX to guarantee uninterrupted visibility with zero silent drops.',
    capabilities: [
      'Connector health status and throughput metrics',
      'Protocol, parser, and ingestion rate visibility',
      'Stale or degraded source alerting thresholds',
      'Source-level event volume trend inspection',
    ],
    illustration: '/scenes/scene-07-log-sources.webp',
    videoSrc: '/scenes/scene-07-log-sources.mp4',
    posterSrc: '/scenes/scene-07-log-sources.webp',
    objectPosition: 'object-center',
    transitionPreset: 'server-dolly',
    illustrationAlt: 'Illustrated server and data ingestion facility with engineers inspecting blinking server racks and network patch cables',
    hudVariant: 'ingestion',
    align: 'right',
  },
  {
    id: 'scene-threat-intel',
    number: '07',
    moduleKey: 'threat-intel',
    title: 'Threat Intelligence',
    shortTitle: 'Threat Intel',
    route: '/threat-intel',
    environmentLabel: 'Intelligence Research Laboratory',
    description:
      'Enrich investigations with curated indicators of compromise, threat actor profiles, and relationship graphs connecting IPs, domains, and hashes.',
    capabilities: [
      'Unified IOC inventory with confidence scoring',
      'Cross-referencing against live telemetry and alerts',
      'Indicator relationship and campaign attribution',
      'Feed freshness and source reliability tracking',
    ],
    illustration: '/scenes/scene-08-threat-intel.webp',
    videoSrc: '/scenes/scene-08-threat-intel.mp4',
    posterSrc: '/scenes/scene-08-threat-intel.webp',
    objectPosition: 'object-center',
    transitionPreset: 'map-aperture',
    illustrationAlt: 'Illustrated threat intelligence research laboratory with researchers analyzing a glowing global threat map and relationship graphs',
    hudVariant: 'intel',
    align: 'left',
  },
  {
    id: 'scene-detection-rules',
    number: '08',
    moduleKey: 'detection-rules',
    title: 'Detection Rules',
    shortTitle: 'Detection Rules',
    route: '/detection-rules',
    environmentLabel: 'Detection Engineering Laboratory',
    description:
      'Author, tune, test, and toggle correlation rules with transparent logic, severity mappings, and execution performance tracking.',
    capabilities: [
      'Structured rule inventory with enable/disable controls',
      'Category tagging and MITRE ATT&CK technique links',
      'Dry-run testing against historical telemetry samples',
      'Match volume and false-positive rate monitoring',
    ],
    illustration: '/scenes/scene-09-detection-rules.webp',
    videoSrc: '/scenes/scene-09-detection-rules.mp4',
    posterSrc: '/scenes/scene-09-detection-rules.webp',
    objectPosition: 'object-center',
    transitionPreset: 'terminal-curtain',
    illustrationAlt: 'Illustrated detection engineering laboratory with security engineers writing and reviewing detection rules alongside live pass/fail test monitors',
    hudVariant: 'rules',
    align: 'right',
  },
  {
    id: 'scene-mitre-attack',
    number: '09',
    moduleKey: 'mitre-attack',
    title: 'MITRE ATT&CK',
    shortTitle: 'MITRE ATT&CK',
    route: '/mitre-attack',
    environmentLabel: 'Adversary Analysis Centre',
    description:
      'Visualize detection coverage across adversary tactics and techniques to prioritize engineering investments and uncover defensive blind spots.',
    capabilities: [
      'Interactive tactic-to-technique coverage matrix',
      'Drill-down linking techniques to active rules and alerts',
      'Coverage gap highlighting for detection roadmaps',
      'Standardized ATT&CK IDs and tactic classifications',
    ],
    illustration: '/scenes/scene-10-mitre-attack.webp',
    videoSrc: '/scenes/scene-10-mitre-attack.mp4',
    posterSrc: '/scenes/scene-10-mitre-attack.webp',
    objectPosition: 'object-center',
    transitionPreset: 'matrix-pan',
    illustrationAlt: 'Illustrated adversary analysis centre with a researcher pointing to a glowing MITRE ATT&CK matrix wall and digital threat table',
    hudVariant: 'mitre',
    align: 'left',
  },
  {
    id: 'scene-playbooks',
    number: '10',
    moduleKey: 'playbooks',
    title: 'Playbooks',
    shortTitle: 'Playbooks',
    route: '/playbooks',
    environmentLabel: 'Security Automation Centre',
    description:
      'Automate repeatable triage, enrichment, and containment workflows with deterministic execution steps, approval gates, and full run history.',
    capabilities: [
      'Sequential automated response workflow visibility',
      'Human-in-the-loop approval and dry-run modes',
      'Execution duration, outcome, and error tracking',
      'Direct triggering from active incidents and alerts',
    ],
    illustration: '/scenes/scene-11-playbooks.webp',
    videoSrc: '/scenes/scene-11-playbooks.mp4',
    posterSrc: '/scenes/scene-11-playbooks.webp',
    objectPosition: 'object-center',
    transitionPreset: 'pipeline-wipe-right',
    illustrationAlt: 'Illustrated security automation centre with engineers orchestrating live automated workflow pipelines on touchscreens and wall monitors',
    hudVariant: 'playbooks',
    align: 'right',
  },
  {
    id: 'scene-reports',
    number: '11',
    moduleKey: 'reports',
    title: 'Reports & Compliance',
    shortTitle: 'Reports',
    route: '/reports',
    environmentLabel: 'Security Analytics Office',
    description:
      'Generate executive briefings and audit-ready compliance packages mapped to SOC 2, ISO 27001, and NIST frameworks without manual assembly.',
    capabilities: [
      'Automated compliance posture and control summaries',
      'Executive KPI snapshots covering MTTD, MTTR, and SLA',
      'Scheduled and on-demand report generation history',
      'Framework-mapped evidence traceability',
    ],
    illustration: '/scenes/scene-12-reports.webp',
    videoSrc: '/scenes/scene-12-reports.mp4',
    posterSrc: '/scenes/scene-12-reports.webp',
    objectPosition: 'object-center',
    transitionPreset: 'window-parallax',
    illustrationAlt: 'Illustrated security analytics office with analysts reviewing compliance dashboards, KPI gauges, and audit binders',
    hudVariant: 'reports',
    align: 'left',
  },
  {
    id: 'scene-admin',
    number: '12',
    moduleKey: 'admin',
    title: 'System Administration',
    shortTitle: 'System Admin',
    route: '/admin',
    environmentLabel: 'Infrastructure Control Centre',
    description:
      'Manage users, fine-grained RBAC roles, data retention policies, and platform health with a tamper-evident administrative audit log.',
    capabilities: [
      'Role-based access control and user directory management',
      'Immutable administrative audit log explorer',
      'Data retention policy controls and storage health',
      'Service uptime and cluster diagnostics overview',
    ],
    illustration: '/scenes/scene-13-admin.webp',
    videoSrc: '/scenes/scene-13-admin.mp4',
    posterSrc: '/scenes/scene-13-admin.webp',
    objectPosition: 'object-center',
    transitionPreset: 'console-pullback',
    illustrationAlt: 'Illustrated infrastructure control centre with system administrators operating consoles beside blinking glass-enclosed server racks',
    hudVariant: 'admin',
    align: 'right',
    roleNote: 'Admin role required',
  },
  {
    id: 'scene-ui-audit',
    number: '13',
    moduleKey: 'ui-audit',
    title: 'UI Audit & Repair',
    shortTitle: 'UI Audit',
    route: '/ui-audit',
    environmentLabel: 'Engineering Workshop',
    description:
      'Continuously inspect interface quality, accessibility compliance, responsive layouts, and visual regressions with structured repair workflows.',
    capabilities: [
      'Automated route and viewport diagnostic checks',
      'Categorized issue inventory with severity ranking',
      'Trackable repair plan status and verification logs',
      'Integrated quality gates for frontend releases',
    ],
    illustration: '/scenes/scene-14-ui-audit.webp',
    videoSrc: '/scenes/scene-14-ui-audit.mp4',
    posterSrc: '/scenes/scene-14-ui-audit.webp',
    objectPosition: 'object-center',
    transitionPreset: 'viewport-expand',
    illustrationAlt: 'Illustrated software engineering workshop with frontend engineers inspecting responsive wireframes and accessibility checks on dual monitors',
    hudVariant: 'audit',
    align: 'left',
    roleNote: 'SOC Manager role required',
  },
  {
    id: 'scene-settings',
    number: '14',
    moduleKey: 'settings',
    title: 'Settings',
    shortTitle: 'Settings',
    route: '/settings',
    environmentLabel: 'SentinelX Configuration Centre',
    description:
      'Tailor workspace preferences, theme polarity, motion sensitivity, notification rules, and analyst security settings in one clean surface.',
    capabilities: [
      'Dark and light theme polarity with smooth transitions',
      'Accessibility and reduced-motion preference controls',
      'Alert notification and digest channel configuration',
      'Account security, MFA, and session preferences',
    ],
    illustration: '/scenes/scene-15-settings.webp',
    videoSrc: '/scenes/scene-15-settings.mp4',
    posterSrc: '/scenes/scene-15-settings.webp',
    objectPosition: 'object-center',
    transitionPreset: 'horizon-glide',
    illustrationAlt: 'Illustrated SentinelX configuration centre with administrators adjusting workspace toggles and illuminated security control panels',
    hudVariant: 'settings',
    align: 'right',
  },
];
