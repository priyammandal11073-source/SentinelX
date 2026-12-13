import { CameraKeyframe } from './CinematicCamera';

export type BeatId =
  | 'digital-world'
  | 'endpoints'
  | 'server-core'
  | 'threat-landscape'
  | 'detection'
  | 'threat-context'
  | 'investigation'
  | 'command-centre'
  | 'guardian';

export interface BeatHighlightItem {
  label: string;
  detail: string;
}

export interface ProductInsertConfig {
  title: string;
  route: string;
  image: string;
  alt: string;
  caption: string;
}

export interface StoryBeat {
  id: BeatId;
  index: string;
  navLabel: string;
  eyebrow: string;
  headline: string;
  body: string;
  image: string;
  imageAlt: string;
  contentSide: 'left' | 'right' | 'center';
  scrimSide: 'left' | 'right' | 'center';
  mediaLayout:
    | 'standard'
    | 'product-left'
    | 'product-right'
    | 'pipeline'
    | 'command-centre';
  camera: CameraKeyframe;
  highlights?: BeatHighlightItem[];
  productInsert?: ProductInsertConfig;
  primaryCta?: { label: string; to: string };
  secondaryCta?: { label: string; to: string };
  /** Show this beat as a top-level milestone in the compact desktop header */
  showInHeader?: boolean;
}

export interface PipelineStage {
  step: string;
  title: string;
  component: string;
  detail: string;
}

export interface SocModuleLink {
  id: string;
  name: string;
  route: string;
  group: 'Operations' | 'Detection & Triage' | 'Intelligence & Analysis';
  description: string;
}

export interface ProductPreviewTab {
  id: string;
  label: string;
  route: string;
  image: string;
  alt: string;
  caption: string;
}

export const INGESTION_PIPELINE_STEPS: PipelineStage[] = [
  {
    step: '01',
    title: 'Endpoint collection',
    component: 'SentinelX Agent',
    detail: 'Captures process, authentication, and host telemetry locally on enrolled Windows endpoints.',
  },
  {
    step: '02',
    title: 'Ingestion gateway',
    component: 'Node.js API (apps/api)',
    detail: 'Validates, authenticates, and receives incoming batches inside your local perimeter.',
  },
  {
    step: '03',
    title: 'Normalized storage',
    component: 'MongoDB event store',
    detail: 'Persists structured security events for fast search, filtering, and forensic review.',
  },
  {
    step: '04',
    title: 'Detection evaluation',
    component: 'Python detection service',
    detail: 'Evaluates events against active detection rules and emits triaged alerts with context.',
  },
];

export const STORY_BEATS: StoryBeat[] = [
  {
    id: 'digital-world',
    index: '01',
    navLabel: 'Opening',
    eyebrow: 'SentinelX local SOC & SIEM',
    headline: 'Your Guardian in the Digital World',
    body: 'Modern infrastructure generates constant activity across workstations, servers, and local networks. SentinelX brings endpoint monitoring, threat detection, and disciplined incident investigation into one locally oriented security facility.',
    image: '/images/landing/scene-01-guardian.jpg',
    imageAlt:
      'Brutalist futuristic security facility at night with the SentinelX Guardian Fox watching calmly from the right side',
    contentSide: 'left',
    scrimSide: 'left',
    mediaLayout: 'standard',
    showInHeader: true,
    camera: {
      scale: [1.06, 1.0, 1.1],
      x: ['0%', '-1.4%', '-2.8%'],
      y: ['0%', '-0.8%', '-2.4%'],
      objectPosition: '76% center',
    },
    primaryCta: { label: 'Enter the SOC', to: '/dashboard' },
    secondaryCta: { label: 'Begin the journey', to: '#endpoints' },
  },
  {
    id: 'endpoints',
    index: '02',
    navLabel: 'Endpoints',
    eyebrow: '02 — Endpoint infrastructure',
    headline: 'Defense begins on every host',
    body: 'Visibility starts where work happens. Enrolled endpoints report status, operating system context, and host telemetry through the SentinelX Agent — keeping asset inventory grounded in real operational state.',
    image: '/images/landing/beat-02-workstations.jpg',
    imageAlt:
      'Quiet nocturnal enterprise workstation wing framed with dark charcoal desks, warm ivory edge lighting, and deep burgundy architectural walls',
    contentSide: 'left',
    scrimSide: 'left',
    mediaLayout: 'product-right',
    showInHeader: true,
    camera: {
      scale: [1.09, 1.02, 1.06],
      x: ['2.4%', '0.2%', '-2.0%'],
      y: ['1.8%', '0%', '-1.6%'],
      objectPosition: '72% center',
    },
    productInsert: {
      title: 'Endpoints & Asset Inventory',
      route: '/endpoints',
      image: '/images/landing/soc-endpoints.png',
      alt: 'Real SentinelX Endpoint Management and Asset Inventory interface listing enrolled hosts',
      caption: 'Live host status, OS metadata, agent presence, and alert counts.',
    },
    highlights: [
      {
        label: 'Native endpoint monitoring',
        detail: 'Track enrolled Windows hosts from one local inventory.',
      },
      {
        label: 'Clear connectivity states',
        detail: 'Distinguish online, degraded, and offline assets immediately.',
      },
    ],
  },
  {
    id: 'server-core',
    index: '03',
    navLabel: 'Telemetry',
    eyebrow: '03 — Server infrastructure & telemetry',
    headline: 'From raw signals to structured events',
    body: 'Behind every workstation sits a network of servers and registered log sources. Events travel continuously through the local ingestion gateway into structured MongoDB storage — ready for search, filtering, and real-time evaluation.',
    image: '/images/landing/scene-03-visibility.jpg',
    imageAlt:
      'Receding corridor of matte-black high-security server racks illuminated by restrained warm ivory ceiling strips and subtle burgundy indicators',
    contentSide: 'right',
    scrimSide: 'right',
    mediaLayout: 'pipeline',
    showInHeader: true,
    camera: {
      scale: [1.05, 1.0, 1.09],
      x: ['-2.2%', '0%', '1.8%'],
      y: ['1.6%', '0%', '-2.0%'],
      objectPosition: '28% center',
    },
  },
  {
    id: 'threat-landscape',
    index: '04',
    navLabel: 'Monitoring',
    eyebrow: '04 — Continuous monitoring',
    headline: 'Every threat leaves a trace',
    body: 'Adversary activity rarely appears as a single obvious alarm. It surfaces across process executions, authentication sequences, and quiet lateral connections. Continuous monitoring lets analysts spot subtle traces before impact.',
    image: '/images/landing/scene-02-threat-landscape.jpg',
    imageAlt:
      'Enterprise security operations center analysts monitoring curved displays bathed in restrained burgundy and warm ivory tones',
    contentSide: 'left',
    scrimSide: 'left',
    mediaLayout: 'product-right',
    camera: {
      scale: [1.1, 1.02, 1.05],
      x: ['2.0%', '0%', '-1.8%'],
      y: ['2.0%', '0%', '-1.8%'],
      objectPosition: '72% center',
    },
    productInsert: {
      title: 'Security Events Explorer',
      route: '/events',
      image: '/images/landing/soc-dashboard.png',
      alt: 'Interactive SentinelX Security Events Explorer preview',
      caption: 'Search normalized endpoint telemetry ingested into MongoDB.',
    },
    highlights: [
      {
        label: 'Searchable event history',
        detail: 'Inspect normalized events across time windows and hosts.',
      },
      {
        label: 'Early behavioral visibility',
        detail: 'Surface anomalies before isolated signals escalate into incidents.',
      },
    ],
  },
  {
    id: 'detection',
    index: '05',
    navLabel: 'Detection',
    eyebrow: '05 — Detection intelligence',
    headline: 'Turn security events into intelligence',
    body: 'Raw logs alone create noise. SentinelX runs a dedicated Python detection service that evaluates incoming event streams against authored detection rules to flag suspicious behavior deterministically.',
    image: '/images/landing/scene-04-intelligence.jpg',
    imageAlt:
      'Dark bronze threat intelligence briefing room with frosted dark-glass architectural display softly lit in deep burgundy and warm ivory',
    contentSide: 'right',
    scrimSide: 'right',
    mediaLayout: 'product-left',
    showInHeader: true,
    camera: {
      scale: [1.08, 1.0, 1.07],
      x: ['1.8%', '0%', '-1.6%'],
      y: ['1.8%', '0%', '-1.8%'],
      objectPosition: '70% center',
    },
    productInsert: {
      title: 'Detection Rules Engine',
      route: '/detection-rules',
      image: '/images/landing/soc-dashboard.png',
      alt: 'Interactive SentinelX Detection Rules Engine preview',
      caption: 'Deterministic rules evaluated by services/detection.',
    },
    highlights: [
      {
        label: 'Python detection engine',
        detail: 'Evaluates normalized event streams via services/detection.',
      },
      {
        label: 'Detection rule management',
        detail: 'Inspect, enable, and refine rules inside the SOC console.',
      },
      {
        label: 'Structured alert generation',
        detail: 'Assign severity and context directly when rules match.',
      },
    ],
  },
  {
    id: 'threat-context',
    index: '06',
    navLabel: 'Context',
    eyebrow: '06 — Threat context & MITRE ATT&CK',
    headline: 'Understand how adversaries operate',
    body: 'Individual alerts carry far more meaning inside a broader tactical picture. SentinelX pairs indicator lookup in Threat Intelligence with MITRE ATT&CK technique mapping so analysts see which tactics are active and where coverage exists.',
    image: '/images/landing/beat-07-threat-archive.jpg',
    imageAlt:
      'Quiet obsidian intelligence gallery overlooking misty pines at night with tall smoked-glass monolith displays and warm ivory window light',
    contentSide: 'left',
    scrimSide: 'left',
    mediaLayout: 'product-right',
    camera: {
      scale: [1.07, 1.0, 1.06],
      x: ['2.0%', '0%', '-1.4%'],
      y: ['1.6%', '0%', '-1.4%'],
      objectPosition: '72% center',
    },
    productInsert: {
      title: 'MITRE ATT&CK Matrix',
      route: '/mitre-attack',
      image: '/images/landing/soc-dashboard.png',
      alt: 'Interactive SentinelX MITRE ATT&CK Matrix preview',
      caption: 'Tactic and technique coverage mapped to local detection rules.',
    },
    highlights: [
      {
        label: 'Threat intelligence workspace',
        detail: 'Cross-reference indicators and suspicious context during triage.',
      },
      {
        label: 'MITRE ATT&CK matrix',
        detail: 'Review detection coverage mapped across adversary tactics and techniques.',
      },
    ],
  },
  {
    id: 'investigation',
    index: '07',
    navLabel: 'Investigation',
    eyebrow: '07 — Investigation & response',
    headline: 'Detect. Investigate. Respond',
    body: 'Move cleanly from incoming alert triage to structured incident records. Analysts filter by severity, status, assignee, and MITRE technique ID — keeping every investigative step auditable inside the workspace.',
    image: '/images/landing/scene-05-investigation.jpg',
    imageAlt:
      'Executive incident response war room with dark walnut table under warm ivory linear pendant and subtle burgundy wall glow',
    contentSide: 'right',
    scrimSide: 'right',
    mediaLayout: 'product-left',
    showInHeader: true,
    camera: {
      scale: [1.06, 1.0, 1.07],
      x: ['-2.0%', '0%', '1.6%'],
      y: ['1.8%', '0%', '-1.6%'],
      objectPosition: '28% center',
    },
    productInsert: {
      title: 'Detection Alerts Management',
      route: '/alerts',
      image: '/images/landing/soc-alerts.png',
      alt: 'Real SentinelX Detection Alerts Management view with severity filters, status workflow, and investigate actions',
      caption: 'Filter, acknowledge, assign, and investigate active alerts.',
    },
    highlights: [
      {
        label: 'Incident management',
        detail: 'Consolidate related alerts into tracked incident lifecycles.',
      },
      {
        label: 'Playbooks & reports',
        detail: 'Execute repeatable workflows and generate operational summaries.',
      },
    ],
  },
  {
    id: 'command-centre',
    index: '08',
    navLabel: 'Command Centre',
    eyebrow: '08 — The SentinelX command centre',
    headline: 'Built as a real operations console',
    body: 'Step inside the live application. Inspect genuine views of Dashboard, Alerts, and Endpoints, and navigate directly across all eleven implemented SentinelX SOC modules.',
    image: '/images/landing/scene-06-inside-backdrop.jpg',
    imageAlt:
      'Minimalist matte obsidian architectural plinth illuminated with a soft deep crimson burgundy horizon wash',
    contentSide: 'center',
    scrimSide: 'center',
    mediaLayout: 'command-centre',
    showInHeader: true,
    camera: {
      scale: [1.05, 1.0, 1.04],
      x: ['0%', '0%', '0%'],
      y: ['1.8%', '0%', '-1.4%'],
      objectPosition: 'center center',
    },
  },
  {
    id: 'guardian',
    index: '09',
    navLabel: 'Guardian',
    eyebrow: '09 — SentinelX',
    headline: 'Your Infrastructure. Your Intelligence. Your Guardian',
    body: 'Operate endpoint monitoring, event ingestion, detection engineering, threat intelligence, and incident response under your own roof — calm, local, and built for real security teams.',
    image: '/images/landing/scene-07-final-guardian.jpg',
    imageAlt:
      'Majestic Guardian Fox standing on a dark basalt terrace overlooking a distant security facility glowing warmly in the night mist',
    contentSide: 'left',
    scrimSide: 'left',
    mediaLayout: 'standard',
    camera: {
      scale: [1.08, 1.01, 1.0],
      x: ['1.6%', '0%', '-0.8%'],
      y: ['2.0%', '0%', '0%'],
      objectPosition: '76% center',
    },
    primaryCta: { label: 'Enter SentinelX', to: '/dashboard' },
    secondaryCta: { label: 'Analyst sign in', to: '/login' },
  },
];

// Backward-compatible alias so any external imports continue working cleanly
export const LANDING_SCENES = STORY_BEATS;
export type SceneId = BeatId;
export type SceneConfig = StoryBeat;

export const PRODUCT_PREVIEW_TABS: ProductPreviewTab[] = [
  {
    id: 'dashboard',
    label: 'Dashboard',
    route: '/dashboard',
    image: '/images/landing/soc-dashboard.png',
    alt: 'Real SentinelX Security Operations Overview dashboard showing ingested events, active alerts, critical detections, endpoints, and host topology',
    caption: 'Live Security Operations Overview — telemetry KPIs, active triage queue, and host topology.',
  },
  {
    id: 'alerts',
    label: 'Alerts',
    route: '/alerts',
    image: '/images/landing/soc-alerts.png',
    alt: 'Real SentinelX Detection Alerts Management view with severity filters, status workflow, and investigation actions',
    caption: 'Detection Alerts Management — structured severity filtering, status tracking, and direct investigation.',
  },
  {
    id: 'endpoints',
    label: 'Endpoints',
    route: '/endpoints',
    image: '/images/landing/soc-endpoints.png',
    alt: 'Real SentinelX Endpoint Management and Asset Inventory table listing monitored hosts and connectivity status',
    caption: 'Endpoint Management & Asset Inventory — centralized visibility across enrolled infrastructure hosts.',
  },
];

export const IMPLEMENTED_SOC_MODULES: SocModuleLink[] = [
  {
    id: 'dashboard',
    name: 'Dashboard',
    route: '/dashboard',
    group: 'Operations',
    description: 'Operational overview, telemetry pulse, and host topology.',
  },
  {
    id: 'events',
    name: 'Events',
    route: '/events',
    group: 'Operations',
    description: 'Structured security event explorer and ingestion feed.',
  },
  {
    id: 'endpoints',
    name: 'Endpoints',
    route: '/endpoints',
    group: 'Operations',
    description: 'Monitored host inventory and agent status tracking.',
  },
  {
    id: 'log-sources',
    name: 'Log Sources',
    route: '/log-sources',
    group: 'Operations',
    description: 'Telemetry source onboarding and ingestion management.',
  },
  {
    id: 'detection-rules',
    name: 'Detection Rules',
    route: '/detection-rules',
    group: 'Detection & Triage',
    description: 'Rule management and detection engine configuration.',
  },
  {
    id: 'alerts',
    name: 'Alerts',
    route: '/alerts',
    group: 'Detection & Triage',
    description: 'Severity-based alert triage, assignment, and investigation.',
  },
  {
    id: 'incidents',
    name: 'Incidents',
    route: '/incidents',
    group: 'Detection & Triage',
    description: 'Tracked incident lifecycle and escalation records.',
  },
  {
    id: 'threat-intel',
    name: 'Threat Intelligence',
    route: '/threat-intel',
    group: 'Intelligence & Analysis',
    description: 'Indicator lookups and adversary context enrichment.',
  },
  {
    id: 'mitre-attack',
    name: 'MITRE ATT&CK',
    route: '/mitre-attack',
    group: 'Intelligence & Analysis',
    description: 'Tactic and technique coverage aligned to detections.',
  },
  {
    id: 'playbooks',
    name: 'Playbooks',
    route: '/playbooks',
    group: 'Intelligence & Analysis',
    description: 'Repeatable automated and analyst-guided response steps.',
  },
  {
    id: 'reports',
    name: 'Reports',
    route: '/reports',
    group: 'Intelligence & Analysis',
    description: 'Operational reporting and compliance documentation.',
  },
];
