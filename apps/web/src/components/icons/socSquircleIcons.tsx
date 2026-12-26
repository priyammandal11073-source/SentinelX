import React from 'react';
import type { SentinelIcon, SentinelIconProps } from './iconBase';

/**
 * SentinelX Sample 1 — Segmented Color-Blocking Icons (Tile-Less, WCAG AAA 4-State)
 *
 * Pure transparent-background 2D vector geometry (NO background tile/squircle).
 * Separates outer silhouette tokens (--sx-sq-key, --sx-sq-plane-a/b/cap) from
 * inner overlay/cutout details (--sx-sq-detail) so every exclamation mark,
 * shield diamond, checkmark, server LED, metric bar, and bore stays razor-sharp
 * (10:1–17.7:1 contrast) across:
 *   - Light Mode non-selected (#FFF0DC)
 *   - Light Mode selected pill (#790B13)
 *   - Dark Mode non-selected (#171416 / #0B090A)
 *   - Dark Mode selected pill (#FFF0DC)
 */

function createSegmentedIcon(displayName: string, glyph: React.ReactNode): SentinelIcon {
  const IconComponent: SentinelIcon = ({
    size = 24,
    className = '',
    filled: _filled,
    strokeWidth: _strokeWidth,
    ...props
  }: SentinelIconProps) => (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 256 256"
      width={size}
      height={size}
      aria-hidden="true"
      className={className}
      {...props}
    >
      <g transform="translate(128 128) scale(1.52) translate(-128 -128)">{glyph}</g>
    </svg>
  );
  IconComponent.displayName = displayName;
  return IconComponent;
}

export const DashboardSquircleIcon = createSegmentedIcon(
  'DashboardSquircleIcon',
  <>
    <polygon points="62,76 76,62 120,62 62,120" fill="var(--sx-sq-key)" />
    <polygon points="120,62 120,120 62,120" fill="var(--sx-sq-plane-a)" />
    <polygon points="136,62 180,62 194,76 194,94 136,94" fill="var(--sx-sq-crimson)" />
    <polygon points="136,94 194,94 194,120 136,120" fill="var(--sx-sq-plane-b)" />
    <polygon points="62,136 92,136 92,194 76,194 62,180" fill="var(--sx-sq-plane-b)" />
    <polygon points="92,136 120,136 120,194 92,194" fill="var(--sx-sq-muted)" />
    <polygon points="165,135 165,195 135,165" fill="var(--sx-sq-crimson)" />
    <polygon points="165,135 195,165 165,195" fill="var(--sx-sq-key)" />
  </>
);

export const AlertsSquircleIcon = createSegmentedIcon(
  'AlertsSquircleIcon',
  <>
    <polygon points="128,58 128,168 56,174 114,72" fill="var(--sx-sq-plane-a)" />
    <polygon points="128,58 142,72 200,174 128,168" fill="var(--sx-sq-plane-b)" />
    <polygon points="56,174 128,168 200,174 188,188 68,188" fill="var(--sx-sq-dark)" />
    <polygon points="118,94 138,94 134,136 122,136" fill="var(--sx-sq-detail)" />
    <polygon points="128,144 138,154 128,164 118,154" fill="var(--sx-sq-detail)" />
  </>
);

export const IncidentsSquircleIcon = createSegmentedIcon(
  'IncidentsSquircleIcon',
  <>
    <path d="M 128 58 L 70 84 V 132 C 70 162 94 186 128 198 V 58 Z" fill="var(--sx-sq-plane-a)" />
    <path d="M 128 58 L 186 84 V 132 C 186 162 162 186 128 198 V 58 Z" fill="var(--sx-sq-plane-b)" />
    <polygon points="128,58 186,84 176,98 128,76 80,98 70,84" fill="var(--sx-sq-plane-cap)" />
    <polygon points="128,96 156,124 128,152 100,124" fill="var(--sx-sq-detail)" />
    <polygon points="121,160 135,160 132,176 124,176" fill="var(--sx-sq-detail)" />
  </>
);

export const EventsSquircleIcon = createSegmentedIcon(
  'EventsSquircleIcon',
  <>
    <polygon points="60,64 88,64 88,78 74,78 74,128 60,128" fill="var(--sx-sq-plane-a)" />
    <polygon points="60,128 74,128 74,178 88,178 88,192 60,192" fill="var(--sx-sq-plane-b)" />
    <polygon points="168,64 196,64 196,128 182,128 182,78 168,78" fill="var(--sx-sq-plane-b)" />
    <polygon points="182,128 196,128 196,192 168,192 168,178 182,178" fill="var(--sx-sq-plane-a)" />
    <polygon points="82,121 98,121 114,80 124,80 106,135 82,135" fill="var(--sx-sq-crimson)" />
    <polygon points="114,80 124,80 142,176 132,176" fill="var(--sx-sq-key)" />
    <polygon points="132,176 142,176 158,121 174,121 174,135 164,135 149,176" fill="var(--sx-sq-crimson)" />
  </>
);

export const EndpointsSquircleIcon = createSegmentedIcon(
  'EndpointsSquircleIcon',
  <>
    <polygon points="60,82 74,68 128,68 128,116 60,116" fill="var(--sx-sq-plane-a)" />
    <polygon points="128,68 182,68 196,82 196,116 128,116" fill="var(--sx-sq-plane-b)" />
    <rect x="80" y="86" width="34" height="12" fill="var(--sx-sq-detail)" />
    <rect x="150" y="86" width="26" height="12" fill="var(--sx-sq-detail)" />
    <polygon points="60,136 128,136 128,188 74,188 60,174" fill="var(--sx-sq-plane-b)" />
    <polygon points="128,136 196,136 196,174 182,188 128,188" fill="var(--sx-sq-plane-a)" />
    <rect x="80" y="156" width="38" height="12" fill="var(--sx-sq-detail)" />
    <polygon points="162,146 178,162 162,178 146,162" fill="var(--sx-sq-detail)" />
  </>
);

export const LogSourcesSquircleIcon = createSegmentedIcon(
  'LogSourcesSquircleIcon',
  <>
    <polygon points="60,76 74,62 146,62 146,98 60,98" fill="var(--sx-sq-plane-a)" />
    <polygon points="146,62 182,62 196,76 196,98 146,98" fill="var(--sx-sq-plane-b)" />
    <rect x="156" y="74" width="22" height="12" fill="var(--sx-sq-detail)" />
    <polygon points="60,110 112,110 112,146 60,146" fill="var(--sx-sq-plane-b)" />
    <polygon points="112,110 196,110 196,146 112,146" fill="var(--sx-sq-plane-a)" />
    <rect x="156" y="122" width="22" height="12" fill="var(--sx-sq-detail)" />
    <polygon points="60,158 146,158 146,194 74,194 60,180" fill="var(--sx-sq-plane-a)" />
    <polygon points="146,158 196,158 196,180 182,194 146,194" fill="var(--sx-sq-plane-b)" />
    <polygon points="167,164 179,176 167,188 155,176" fill="var(--sx-sq-detail)" />
  </>
);

export const ThreatIntelSquircleIcon = createSegmentedIcon(
  'ThreatIntelSquircleIcon',
  <>
    <polygon points="78,94 94,78 116,78 116,92 100,92 92,100 92,116 78,116" fill="var(--sx-sq-plane-a)" />
    <polygon points="140,78 162,78 178,94 178,116 164,116 164,100 156,92 140,92" fill="var(--sx-sq-plane-b)" />
    <polygon points="178,140 178,162 162,178 140,178 140,164 156,164 164,156 164,140" fill="var(--sx-sq-plane-a)" />
    <polygon points="116,178 94,178 78,162 78,140 92,140 92,156 100,164 116,164" fill="var(--sx-sq-plane-b)" />
    <rect x="122" y="58" width="12" height="30" fill="var(--sx-sq-key)" />
    <rect x="122" y="168" width="12" height="30" fill="var(--sx-sq-key)" />
    <rect x="58" y="122" width="30" height="12" fill="var(--sx-sq-key)" />
    <rect x="168" y="122" width="30" height="12" fill="var(--sx-sq-key)" />
    <polygon points="128,100 128,156 100,128" fill="var(--sx-sq-crimson)" />
    <polygon points="128,100 156,128 128,156" fill="var(--sx-sq-key)" />
  </>
);

export const MitreAttackSquircleIcon = createSegmentedIcon(
  'MitreAttackSquircleIcon',
  <>
    <polygon points="64,76 76,64 102,64 102,102 64,102" fill="var(--sx-sq-plane-a)" />
    <rect x="109" y="64" width="38" height="38" fill="var(--sx-sq-plane-b)" />
    <polygon points="154,64 180,64 192,76 192,102 154,102" fill="var(--sx-sq-crimson)" />
    <rect x="64" y="109" width="38" height="38" fill="var(--sx-sq-plane-b)" />
    <polygon points="128,106 150,128 128,150 106,128" fill="var(--sx-sq-key)" />
    <rect x="154" y="109" width="38" height="38" fill="var(--sx-sq-plane-a)" />
    <polygon points="64,154 102,154 102,192 76,192 64,180" fill="var(--sx-sq-crimson)" />
    <rect x="109" y="154" width="38" height="38" fill="var(--sx-sq-muted)" />
    <polygon points="154,154 192,154 192,180 180,192 154,192" fill="var(--sx-sq-plane-b)" />
  </>
);

export const DetectionRulesSquircleIcon = createSegmentedIcon(
  'DetectionRulesSquircleIcon',
  <>
    <rect x="98" y="58" width="12" height="20" fill="var(--sx-sq-key)" />
    <rect x="146" y="58" width="12" height="20" fill="var(--sx-sq-key)" />
    <rect x="98" y="178" width="12" height="20" fill="var(--sx-sq-key)" />
    <rect x="146" y="178" width="12" height="20" fill="var(--sx-sq-key)" />
    <rect x="58" y="98" width="20" height="12" fill="var(--sx-sq-key)" />
    <rect x="58" y="146" width="20" height="12" fill="var(--sx-sq-key)" />
    <rect x="178" y="98" width="20" height="12" fill="var(--sx-sq-key)" />
    <rect x="178" y="146" width="20" height="12" fill="var(--sx-sq-key)" />
    <polygon points="78,90 90,78 178,78 78,178" fill="var(--sx-sq-plane-a)" />
    <polygon points="178,78 178,166 166,178 78,178" fill="var(--sx-sq-plane-b)" />
    <polygon points="128,98 158,128 128,158 98,128" fill="var(--sx-sq-detail)" />
  </>
);

export const PlaybooksSquircleIcon = createSegmentedIcon(
  'PlaybooksSquircleIcon',
  <>
    <rect x="106" y="86" width="44" height="12" fill="var(--sx-sq-key)" />
    <polygon points="122,98 134,98 134,158 150,158 150,170 122,170" fill="var(--sx-sq-key)" />
    <polygon points="62,76 74,64 110,64 110,116 62,116" fill="var(--sx-sq-plane-a)" />
    <polygon points="62,92 110,92 110,116 62,116" fill="var(--sx-sq-plane-b)" />
    <polygon points="146,64 182,64 194,76 194,116 146,116" fill="var(--sx-sq-plane-a)" />
    <polygon points="170,76 184,90 170,104 156,90" fill="var(--sx-sq-detail)" />
    <polygon points="146,140 194,140 194,180 182,192 146,192" fill="var(--sx-sq-plane-b)" />
    <polygon points="170,152 184,166 170,180 156,166" fill="var(--sx-sq-detail)" />
  </>
);

export const ReportsSquircleIcon = createSegmentedIcon(
  'ReportsSquircleIcon',
  <>
    <polygon points="70,60 144,60 144,196 70,196" fill="var(--sx-sq-plane-a)" />
    <polygon points="144,60 148,60 186,98 186,196 144,196" fill="var(--sx-sq-plane-b)" />
    <polygon points="144,60 186,98 144,98" fill="var(--sx-sq-plane-cap)" />
    <rect x="88" y="134" width="16" height="40" fill="var(--sx-sq-detail)" />
    <rect x="120" y="108" width="16" height="66" fill="var(--sx-sq-detail)" />
    <rect x="152" y="146" width="16" height="28" fill="var(--sx-sq-detail)" />
  </>
);

export const AdministrationSquircleIcon = createSegmentedIcon(
  'AdministrationSquircleIcon',
  <>
    <polygon points="104,64 104,116 78,90" fill="var(--sx-sq-crimson)" />
    <polygon points="104,64 130,90 104,116" fill="var(--sx-sq-key)" />
    <polygon points="60,192 60,152 78,134 104,134 104,192" fill="var(--sx-sq-plane-a)" />
    <polygon points="104,134 130,134 148,152 148,192 104,192" fill="var(--sx-sq-plane-b)" />
    <polygon points="158,72 184,96 158,120 148,110 164,96 148,82" fill="var(--sx-sq-key)" />
    <polygon points="158,138 180,138 196,154 196,192 158,192" fill="var(--sx-sq-plane-a)" />
  </>
);

export const UiAuditSquircleIcon = createSegmentedIcon(
  'UiAuditSquircleIcon',
  <>
    <path d="M 128 58 L 70 84 V 132 C 70 162 94 186 128 198 V 58 Z" fill="var(--sx-sq-plane-a)" />
    <path d="M 128 58 L 186 84 V 132 C 186 162 162 186 128 198 V 58 Z" fill="var(--sx-sq-plane-b)" />
    <polygon points="128,58 186,84 176,98 128,76 80,98 70,84" fill="var(--sx-sq-plane-cap)" />
    <polygon points="90,130 102,118 118,134 154,98 166,110 118,158" fill="var(--sx-sq-detail)" />
  </>
);

export const SettingsSquircleIcon = createSegmentedIcon(
  'SettingsSquircleIcon',
  <>
    <rect x="116" y="58" width="24" height="26" fill="var(--sx-sq-key)" />
    <rect x="116" y="172" width="24" height="26" fill="var(--sx-sq-key)" />
    <rect x="58" y="116" width="26" height="24" fill="var(--sx-sq-key)" />
    <rect x="172" y="116" width="26" height="24" fill="var(--sx-sq-key)" />
    <polygon points="76,88 88,76 106,94 94,106" fill="var(--sx-sq-key)" />
    <polygon points="168,76 180,88 162,106 150,94" fill="var(--sx-sq-key)" />
    <polygon points="162,150 180,168 168,180 150,162" fill="var(--sx-sq-key)" />
    <polygon points="94,150 106,162 88,180 76,168" fill="var(--sx-sq-key)" />
    <polygon points="106,80 150,80 163,93 93,163 80,150 80,106" fill="var(--sx-sq-plane-a)" />
    <polygon points="163,93 176,106 176,150 150,176 106,176 93,163" fill="var(--sx-sq-plane-b)" />
    <polygon points="128,102 154,128 128,154 102,128" fill="var(--sx-sq-detail)" />
  </>
);

export const SidebarCollapseSquircleIcon = createSegmentedIcon(
  'SidebarCollapseSquircleIcon',
  <>
    {/* Docked Left Rail */}
    <polygon points="60,76 74,62 108,62 108,86 60,86" fill="var(--sx-sq-plane-cap)" />
    <rect x="60" y="86" width="48" height="54" fill="var(--sx-sq-plane-a)" />
    <polygon points="60,140 108,140 108,194 74,194 60,180" fill="var(--sx-sq-plane-b)" />
    <rect x="72" y="107" width="24" height="12" fill="var(--sx-sq-detail)" />
    <rect x="72" y="160" width="20" height="12" fill="var(--sx-sq-detail)" />
    {/* Right Workspace Panel (45-deg faceted split + left collapse chevron cutout) */}
    <polygon points="122,62 182,62 196,76 122,150" fill="var(--sx-sq-plane-a)" />
    <polygon points="196,76 196,180 182,194 122,194 122,150" fill="var(--sx-sq-plane-b)" />
    <polygon points="134,128 166,96 178,108 158,128 178,148 166,160" fill="var(--sx-sq-detail)" />
  </>
);

export const MenuSquircleIcon = createSegmentedIcon(
  'MenuSquircleIcon',
  <>
    <polygon points="60,82 74,68 100,68 100,96 60,96" fill="var(--sx-sq-plane-cap)" />
    <polygon points="100,68 182,68 196,82 196,96 100,96" fill="var(--sx-sq-plane-a)" />
    <rect x="60" y="114" width="90" height="28" fill="var(--sx-sq-plane-b)" />
    <rect x="150" y="114" width="46" height="28" fill="var(--sx-sq-plane-a)" />
    <polygon points="60,160 112,160 112,188 74,188 60,174" fill="var(--sx-sq-plane-a)" />
    <polygon points="112,160 196,160 196,174 182,188 112,188" fill="var(--sx-sq-plane-b)" />
  </>
);

export const SearchSquircleIcon = createSegmentedIcon(
  'SearchSquircleIcon',
  <>
    {/* Octagonal faceted lens */}
    <polygon points="84,60 134,60 158,84 158,92 92,158 84,158 60,134 60,84" fill="var(--sx-sq-plane-a)" />
    <polygon points="158,92 158,134 134,158 92,158" fill="var(--sx-sq-plane-b)" />
    <polygon points="94,84 124,84 134,94 134,124 124,134 94,134 84,124 84,94" fill="var(--sx-sq-detail)" />
    {/* Diagonal collar & grip */}
    <polygon points="138,154 154,138 172,156 156,172" fill="var(--sx-sq-plane-cap)" />
    <polygon points="156,172 172,156 196,180 180,196" fill="var(--sx-sq-key)" />
  </>
);

export const HelpCircleSquircleIcon = createSegmentedIcon(
  'HelpCircleSquircleIcon',
  <>
    <polygon points="96,60 128,60 128,196 96,196 60,160 60,96" fill="var(--sx-sq-plane-a)" />
    <polygon points="128,60 160,60 196,96 196,160 160,196 128,196" fill="var(--sx-sq-plane-b)" />
    <polygon points="96,60 160,60 174,74 82,74" fill="var(--sx-sq-plane-cap)" />
    <polygon points="100,86 156,86 156,126 136,138 136,146 120,146 120,124 138,116 138,104 118,104 118,112 100,112" fill="var(--sx-sq-detail)" />
    <polygon points="128,154 140,166 128,178 116,166" fill="var(--sx-sq-detail)" />
  </>
);

export const SunSquircleIcon = createSegmentedIcon(
  'SunSquircleIcon',
  <>
    {/* Cardinal rays */}
    <rect x="120" y="56" width="16" height="24" fill="var(--sx-sq-key)" />
    <rect x="120" y="176" width="16" height="24" fill="var(--sx-sq-key)" />
    <rect x="56" y="120" width="24" height="16" fill="var(--sx-sq-key)" />
    <rect x="176" y="120" width="24" height="16" fill="var(--sx-sq-key)" />
    {/* Diagonal rays */}
    <polygon points="74,84 84,74 100,90 90,100" fill="var(--sx-sq-plane-a)" />
    <polygon points="172,74 182,84 166,100 156,90" fill="var(--sx-sq-plane-a)" />
    <polygon points="166,156 182,172 172,182 156,166" fill="var(--sx-sq-plane-b)" />
    <polygon points="90,156 100,166 84,182 74,172" fill="var(--sx-sq-plane-b)" />
    {/* Faceted solar core */}
    <polygon points="110,90 146,90 166,110 110,166 90,146 90,110" fill="var(--sx-sq-plane-a)" />
    <polygon points="166,110 166,146 146,166 110,166" fill="var(--sx-sq-plane-b)" />
    <polygon points="128,110 146,128 128,146 110,128" fill="var(--sx-sq-detail)" />
  </>
);

export const MoonSquircleIcon = createSegmentedIcon(
  'MoonSquircleIcon',
  <>
    {/* Faceted crescent */}
    <polygon points="138,60 96,60 64,92 64,132 104,132 104,104 126,82" fill="var(--sx-sq-plane-a)" />
    <polygon points="64,132 64,164 96,196 160,196 192,164 192,134 156,134 142,148 118,148 104,132" fill="var(--sx-sq-plane-b)" />
    {/* Companion diamond stars */}
    <polygon points="164,70 180,86 164,102 148,86" fill="var(--sx-sq-key)" />
    <polygon points="184,106 194,116 184,126 174,116" fill="var(--sx-sq-plane-cap)" />
  </>
);

export const BellSquircleIcon = createSegmentedIcon(
  'BellSquircleIcon',
  <>
    <rect x="114" y="58" width="28" height="16" fill="var(--sx-sq-plane-cap)" />
    <polygon points="128,74 96,74 78,92 78,140 60,158 60,172 128,172" fill="var(--sx-sq-plane-a)" />
    <polygon points="128,74 160,74 178,92 178,140 196,158 196,172 128,172" fill="var(--sx-sq-plane-b)" />
    <polygon points="120,104 136,104 132,146 124,146" fill="var(--sx-sq-detail)" />
    <polygon points="108,180 148,180 138,198 118,198" fill="var(--sx-sq-key)" />
  </>
);

export const ChevronDownSquircleIcon = createSegmentedIcon(
  'ChevronDownSquircleIcon',
  <>
    <polygon points="66,108 88,86 128,126 128,170" fill="var(--sx-sq-plane-a)" />
    <polygon points="190,108 168,86 128,126 128,170" fill="var(--sx-sq-plane-b)" />
  </>
);

export const LogOutSquircleIcon = createSegmentedIcon(
  'LogOutSquircleIcon',
  <>
    {/* Docked door frame */}
    <polygon points="60,76 74,62 124,62 124,84 60,84" fill="var(--sx-sq-plane-cap)" />
    <polygon points="60,84 124,84 124,106 86,106 86,150 124,150 124,172 60,172" fill="var(--sx-sq-plane-a)" />
    <polygon points="60,172 124,172 124,194 74,194 60,180" fill="var(--sx-sq-plane-b)" />
    {/* Right-pointing exit arrow */}
    <polygon points="106,118 158,118 158,94 196,128 106,128" fill="var(--sx-sq-key)" />
    <polygon points="106,128 196,128 158,162 158,138 106,138" fill="var(--sx-sq-plane-a)" />
  </>
);

export const TerminalSquircleIcon = createSegmentedIcon(
  'TerminalSquircleIcon',
  <>
    <polygon points="60,80 74,66 182,66 196,80 196,96 60,96" fill="var(--sx-sq-plane-cap)" />
    <polygon points="60,96 128,96 128,190 74,190 60,176" fill="var(--sx-sq-plane-a)" />
    <polygon points="128,96 196,96 196,176 182,190 128,190" fill="var(--sx-sq-plane-b)" />
    <polygon points="84,118 96,106 126,136 96,166 84,154 102,136" fill="var(--sx-sq-detail)" />
    <rect x="130" y="154" width="44" height="12" fill="var(--sx-sq-detail)" />
  </>
);

export const CameraSquircleIcon = createSegmentedIcon(
  'CameraSquircleIcon',
  <>
    <polygon points="98,62 158,62 168,80 88,80" fill="var(--sx-sq-plane-cap)" />
    <polygon points="60,94 74,80 128,80 128,188 74,188 60,174" fill="var(--sx-sq-plane-a)" />
    <polygon points="128,80 182,80 196,94 196,174 182,188 128,188" fill="var(--sx-sq-plane-b)" />
    <polygon points="112,102 144,102 160,118 160,150 144,166 112,166 96,150 96,118" fill="var(--sx-sq-detail)" />
    <polygon points="128,118 144,134 128,150 112,134" fill="var(--sx-sq-key)" />
    <rect x="166" y="96" width="14" height="10" fill="var(--sx-sq-detail)" />
  </>
);

export const HomeSquircleIcon = createSegmentedIcon(
  'HomeSquircleIcon',
  <>
    {/* 45-deg faceted gable roof */}
    <polygon points="128,58 128,86 72,142 58,128" fill="var(--sx-sq-plane-cap)" />
    <polygon points="128,58 198,128 184,142 128,86" fill="var(--sx-sq-key)" />
    {/* Faceted walls with transparent chamfered portal */}
    <polygon points="76,138 128,86 128,144 118,144 110,152 110,194 88,194 76,182" fill="var(--sx-sq-plane-a)" />
    <polygon points="128,86 180,138 180,182 168,194 146,194 146,152 138,144 128,144" fill="var(--sx-sq-plane-b)" />
  </>
);

export const PlatformSquircleIcon = createSegmentedIcon(
  'PlatformSquircleIcon',
  <>
    {/* Top isometric platform plate */}
    <polygon points="128,60 128,124 58,92" fill="var(--sx-sq-key)" />
    <polygon points="128,60 198,92 128,124" fill="var(--sx-sq-plane-a)" />
    {/* Middle stacked tier */}
    <polygon points="58,110 128,142 128,160 58,128" fill="var(--sx-sq-plane-a)" />
    <polygon points="128,142 198,110 198,128 128,160" fill="var(--sx-sq-plane-b)" />
    {/* Bottom foundation tier */}
    <polygon points="58,146 128,178 128,196 58,164" fill="var(--sx-sq-crimson)" />
    <polygon points="128,178 198,146 198,164 128,196" fill="var(--sx-sq-plane-cap)" />
  </>
);

export const ArchitectureSquircleIcon = createSegmentedIcon(
  'ArchitectureSquircleIcon',
  <>
    {/* Interconnect bus */}
    <rect x="120" y="102" width="16" height="32" fill="var(--sx-sq-key)" />
    <rect x="82" y="122" width="92" height="16" fill="var(--sx-sq-key)" />
    <rect x="82" y="134" width="16" height="22" fill="var(--sx-sq-key)" />
    <rect x="158" y="134" width="16" height="22" fill="var(--sx-sq-key)" />
    {/* Root control node */}
    <polygon points="96,70 108,58 128,58 128,104 96,104" fill="var(--sx-sq-plane-a)" />
    <polygon points="128,58 148,58 160,70 160,104 128,104" fill="var(--sx-sq-plane-b)" />
    {/* Lower-left infrastructure node */}
    <polygon points="58,152 116,152 116,174 58,174" fill="var(--sx-sq-crimson)" />
    <polygon points="58,174 116,174 116,196 70,196 58,184" fill="var(--sx-sq-plane-b)" />
    {/* Lower-right infrastructure node */}
    <polygon points="140,152 198,152 198,174 140,174" fill="var(--sx-sq-plane-a)" />
    <polygon points="140,174 198,174 198,184 186,196 140,196" fill="var(--sx-sq-plane-cap)" />
  </>
);

export const InfoSquircleIcon = createSegmentedIcon(
  'InfoSquircleIcon',
  <>
    <polygon
      points="96,60 128,60 128,82 116,94 128,106 128,118 118,118 118,170 128,170 128,196 96,196 60,160 60,96"
      fill="var(--sx-sq-plane-a)"
    />
    <polygon
      points="128,60 160,60 196,96 196,160 160,196 128,196 128,170 138,170 138,118 128,118 128,106 140,94 128,82"
      fill="var(--sx-sq-plane-b)"
    />
    <polygon points="96,60 160,60 174,74 82,74" fill="var(--sx-sq-plane-cap)" />
  </>
);

export const SENTINEL_SQUIRCLE_ICONS: Record<string, SentinelIcon> = {
  'dashboard': DashboardSquircleIcon,
  'alerts': AlertsSquircleIcon,
  'incidents': IncidentsSquircleIcon,
  'events': EventsSquircleIcon,
  'endpoints': EndpointsSquircleIcon,
  'log-sources': LogSourcesSquircleIcon,
  'threat-intel': ThreatIntelSquircleIcon,
  'mitre-attack': MitreAttackSquircleIcon,
  'detection-rules': DetectionRulesSquircleIcon,
  'playbooks': PlaybooksSquircleIcon,
  'reports': ReportsSquircleIcon,
  'admin': AdministrationSquircleIcon,
  'ui-audit': UiAuditSquircleIcon,
  'settings': SettingsSquircleIcon,
};
