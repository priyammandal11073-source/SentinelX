import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AdministrationSquircleIcon,
  AlertsSquircleIcon,
  ArrowRight,
  DashboardSquircleIcon,
  DetectionRulesSquircleIcon,
  EndpointsSquircleIcon,
  EventsSquircleIcon,
  IncidentsSquircleIcon,
  LogSourcesSquircleIcon,
  MitreAttackSquircleIcon,
  PlaybooksSquircleIcon,
  ReportsSquircleIcon,
  SettingsSquircleIcon,
  ShieldCheck,
  ThreatIntelSquircleIcon,
  UiAuditSquircleIcon,
  X,
} from '../icons';
import type { ModulePreviewData, PreviewRow } from './data/previewData';

interface InteractiveSOCPreviewProps {
  data: ModulePreviewData;
  title: string;
  route: string;
  isDark: boolean;
  onNavigate: (path: string) => void;
}

const SIDEBAR_ITEMS = [
  { key: 'dashboard', icon: DashboardSquircleIcon, label: 'Dashboard' },
  { key: 'alerts', icon: AlertsSquircleIcon, label: 'Alerts' },
  { key: 'incidents', icon: IncidentsSquircleIcon, label: 'Incidents' },
  { key: 'events', icon: EventsSquircleIcon, label: 'Events' },
  { key: 'endpoints', icon: EndpointsSquircleIcon, label: 'Endpoints' },
  { key: 'log-sources', icon: LogSourcesSquircleIcon, label: 'Log Sources' },
  { key: 'threat-intel', icon: ThreatIntelSquircleIcon, label: 'Threat Intel' },
  { key: 'detection-rules', icon: DetectionRulesSquircleIcon, label: 'Rules' },
  { key: 'mitre-attack', icon: MitreAttackSquircleIcon, label: 'MITRE' },
  { key: 'playbooks', icon: PlaybooksSquircleIcon, label: 'Playbooks' },
  { key: 'reports', icon: ReportsSquircleIcon, label: 'Reports' },
  { key: 'admin', icon: AdministrationSquircleIcon, label: 'Admin' },
  { key: 'ui-audit', icon: UiAuditSquircleIcon, label: 'UI Audit' },
  { key: 'settings', icon: SettingsSquircleIcon, label: 'Settings' },
];

const BUCKET_LABELS = ['T-7', 'T-6', 'T-5', 'T-4', 'T-3', 'T-2', 'T-1', 'Now'];

function toneStyles(tone: PreviewRow['tone'], isDark: boolean): { badge: string; dot: string } {
  switch (tone) {
    case 'critical':
      return {
        badge: isDark
          ? 'bg-[#F2455A]/20 text-[#FF8A98]'
          : 'bg-[#790B13]/15 text-[#790B13]',
        dot: isDark ? 'bg-[#F2455A]' : 'bg-[#790B13]',
      };
    case 'high':
      return {
        badge: isDark
          ? 'bg-orange-500/20 text-orange-300'
          : 'bg-orange-700/15 text-orange-800',
        dot: isDark ? 'bg-orange-400' : 'bg-orange-600',
      };
    case 'medium':
      return {
        badge: isDark
          ? 'bg-[#F5B73B]/18 text-[#F5B73B]'
          : 'bg-amber-700/15 text-amber-800',
        dot: isDark ? 'bg-[#F5B73B]' : 'bg-amber-600',
      };
    case 'ok':
      return {
        badge: isDark
          ? 'bg-[#2BD48D]/18 text-[#2BD48D]'
          : 'bg-emerald-700/15 text-emerald-800',
        dot: isDark ? 'bg-[#2BD48D]' : 'bg-emerald-600',
      };
    default:
      return {
        badge: isDark
          ? 'bg-sky-500/18 text-sky-300'
          : 'bg-sky-700/15 text-sky-800',
        dot: isDark ? 'bg-sky-400' : 'bg-sky-600',
      };
  }
}

/**
 * Returns an 8-item slice of SIDEBAR_ITEMS that always contains the active module
 * so all 14 scenes (including Playbooks through Settings) highlight cleanly.
 */
function getVisibleSidebarItems(activeKey: string) {
  const windowSize = 8;
  const activeIdx = SIDEBAR_ITEMS.findIndex((item) => item.key === activeKey);
  if (activeIdx === -1) return SIDEBAR_ITEMS.slice(0, windowSize);
  const maxStart = SIDEBAR_ITEMS.length - windowSize;
  const start = Math.max(0, Math.min(maxStart, activeIdx - Math.floor(windowSize / 2)));
  return SIDEBAR_ITEMS.slice(start, start + windowSize);
}

export const InteractiveSOCPreview: React.FC<InteractiveSOCPreviewProps> = ({
  data,
  title,
  route,
  isDark,
  onNavigate,
}) => {
  const [selectedId, setSelectedId] = useState<string | null>(data.rows[0]?.id ?? null);
  const [hoveredBarIdx, setHoveredBarIdx] = useState<number | null>(null);

  const selectedRow = data.rows.find((r) => r.id === selectedId) ?? null;

  const { peakBar, avgBar, visibleSidebar } = useMemo(() => {
    const peak = Math.max(...data.bars, 1);
    const avg = Math.round(data.bars.reduce((acc, v) => acc + v, 0) / Math.max(1, data.bars.length));
    return {
      peakBar: peak,
      avgBar: avg,
      visibleSidebar: getVisibleSidebarItems(data.moduleKey),
    };
  }, [data.bars, data.moduleKey]);

  const activeBarValue = hoveredBarIdx !== null ? data.bars[hoveredBarIdx] : null;
  const activeBarBucket =
    hoveredBarIdx !== null ? BUCKET_LABELS[hoveredBarIdx] ?? `B${hoveredBarIdx + 1}` : null;

  const surface = isDark ? 'sx-glass-preview text-[#FFF0DC]' : 'sx-glass-preview text-[#790B13]';
  const muted = isDark ? 'text-[#FFF0DC]' : 'text-[#2B090E]/75';
  const cardBg = isDark
    ? 'bg-[#FFF0DC]/[0.055] shadow-[0_6px_18px_-8px_rgba(11,9,10,0.5)]'
    : 'bg-[#FFF0DC]/92 shadow-[0_6px_18px_-8px_rgba(43,9,14,0.12)]';

  return (
    <div className={`overflow-hidden rounded-3xl transition-colors ${surface}`}>
      {/* Window Chrome Bar — borderless tonal separation */}
      <div
        className={`flex items-center justify-between gap-3 px-4 py-2.5 ${
          isDark ? 'bg-[#0B090A]/55' : 'bg-[#FFF0DC]/85'
        }`}
      >
        {/* Left: Window dots + recessed address capsule */}
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <div className="flex shrink-0 items-center gap-2" aria-hidden="true">
            <span className="h-3 w-3 rounded-full bg-[#FF5F57] ring-1 ring-inset ring-black/15" />
            <span className="h-3 w-3 rounded-full bg-[#FEBC2E] ring-1 ring-inset ring-black/15" />
            <span className="h-3 w-3 rounded-full bg-[#28C840] ring-1 ring-inset ring-black/15" />
          </div>
          <div
            className={`flex min-w-0 max-w-[260px] items-center gap-1.5 rounded-lg px-2.5 py-1 ${
              isDark ? 'bg-[#FFF0DC]/[0.07]' : 'bg-[#FFF0DC]/90'
            }`}
          >
            <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-[#790B13] dark:text-[#FFF0DC]/80" strokeWidth={1.5} />
            <span className={`truncate font-mono text-[11px] leading-none ${muted}`}>
              sentinelx://{data.routeLabel.replace(/^\//, '')}
            </span>
          </div>
        </div>

        {/* Right: Synced status pill */}
        <div className="flex shrink-0 items-center gap-2">
          <span
            className={`hidden rounded-md px-2 py-0.5 font-mono text-[10px] leading-none sm:inline-flex ${
              isDark ? 'bg-[#FFF0DC]/[0.07]' : 'bg-[#790B13]/[0.07]'
            } ${muted}`}
          >
            Live Preview
          </span>
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 font-mono text-[10px] font-medium leading-none ${
              isDark
                ? 'bg-[#2BD48D]/18 text-[#2BD48D]'
                : 'bg-emerald-700/15 text-emerald-800'
            }`}
          >
            <span className={`h-1.5 w-1.5 rounded-full ${isDark ? 'bg-[#2BD48D]' : 'bg-emerald-600'}`} />
            Synced
          </span>
        </div>
      </div>

      {/* Main Miniature App Shell */}
      <div className="flex">
        {/* Mini Navigation Sidebar — borderless tonal separation */}
        <aside
          className={`hidden w-12 shrink-0 flex-col items-center justify-between py-3 sm:flex ${
            isDark ? 'bg-[#0B090A]/45' : 'bg-[#FFF0DC]/70'
          }`}
          aria-label={`${title} module sidebar`}
        >
          <div className="flex flex-col items-center gap-1.5">
            {visibleSidebar.map(({ key, icon: Icon, label }) => {
              const active = key === data.moduleKey;
              return (
                <div
                  key={key}
                  title={label}
                  aria-hidden="true"
                  style={
                    active
                      ? ({
                          '--sx-sq-key': '#FFF0DC',
                          '--sx-sq-crimson': 'rgba(255, 240, 220, 0.90)',
                          '--sx-sq-muted': 'rgba(255, 240, 220, 0.72)',
                          '--sx-sq-dark': 'rgba(255, 240, 220, 0.56)',
                          '--sx-sq-plane-a': '#FFF0DC',
                          '--sx-sq-plane-b': 'rgba(255, 240, 220, 0.76)',
                          '--sx-sq-plane-cap': '#FFF0DC',
                          '--sx-sq-detail': '#790B13',
                          '--sx-sq-detail-accent': '#790B13',
                          '--sx-icon-accent': '#FFF0DC',
                        } as React.CSSProperties)
                      : undefined
                  }
                  className={`relative flex h-7 w-7 items-center justify-center rounded-lg transition-colors ${
                    active
                      ? 'bg-[#790B13] text-[#FFF0DC] shadow-sm shadow-[#790B13]/40'
                      : isDark
                        ? 'text-[#FFF0DC]/65'
                        : 'text-[#171416]/70'
                  }`}
                >
                  {active && (
                    <span className="absolute -left-2.5 h-3.5 w-0.5 rounded-r bg-[#790B13] dark:bg-[#790B13]" />
                  )}
                  <Icon className="h-4 w-4" />
                </div>
              );
            })}
          </div>
          <span
            aria-hidden="true"
            className={`h-1.5 w-1.5 rounded-full ${isDark ? 'bg-[#FFF0DC]/25' : 'bg-[#171416]/20'}`}
          />
        </aside>

        {/* Workspace Content */}
        <div className="flex min-w-0 flex-1 flex-col">
          <div className="flex flex-1 flex-col gap-3 p-4">
            {/* Sub-header: Module Name & Record Count */}
            <div className="flex items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-2">
                <h3 className="truncate text-xs font-semibold tracking-tight sm:text-[13px]">{title}</h3>
                <span
                  className={`hidden rounded-md px-1.5 py-0.5 font-mono text-[10px] leading-none sm:inline-flex ${
                    isDark ? 'bg-[#FFF0DC]/8 text-[#FFF0DC]' : 'bg-[#790B13]/8 text-[#790B13]/75'
                  }`}
                >
                  {data.rows.length} items
                </span>
              </div>
              <span className={`shrink-0 font-mono text-[10px] tabular-nums ${muted}`}>
                {data.routeLabel}
              </span>
            </div>

            {/* KPI Row — uniform height & baseline */}
            <div className="grid grid-cols-3 gap-2.5">
              {data.kpis.map((kpi) => (
                <div
                  key={kpi.label}
                  className={`flex flex-col justify-between rounded-2xl px-3 py-2.5 ${cardBg}`}
                >
                  <div className={`truncate text-[10px] font-medium leading-tight ${muted}`}>
                    {kpi.label}
                  </div>
                  <div className="mt-1.5 flex items-baseline justify-between gap-1.5">
                    <span className="truncate font-mono text-sm font-semibold leading-none tabular-nums sm:text-base">
                      {kpi.value}
                    </span>
                  </div>
                  {kpi.delta && (
                    <div className="mt-1 truncate font-mono text-[10px] font-medium leading-none tabular-nums text-[#790B13] dark:text-[#FFF0DC]/80">
                      {kpi.delta}
                    </div>
                  )}
                </div>
              ))}
            </div>

            {/* Telemetry Bar Chart with gridlines & hover readout */}
            <div className={`rounded-2xl px-3.5 py-2.5 ${cardBg}`}>
              <div className="mb-2 flex items-center justify-between gap-2">
                <span className={`truncate text-[11px] font-medium ${muted}`}>{data.chartLabel}</span>
                <span className="shrink-0 font-mono text-[10px] font-medium tabular-nums text-[#790B13] dark:text-[#FFF0DC]">
                  {activeBarValue !== null
                    ? `${activeBarBucket}: ${activeBarValue}%`
                    : `Peak ${peakBar}% · Avg ${avgBar}%`}
                </span>
              </div>

              <div className="relative flex h-12 items-end gap-1.5 pt-1">
                {/* Subtle 3-tier horizontal reference grid */}
                <div
                  aria-hidden="true"
                  className={`pointer-events-none absolute inset-x-0 top-1/4 border-t border-dashed ${
                    isDark ? 'border-[#FFF0DC]/8' : 'border-[#171416]/8'
                  }`}
                />
                <div
                  aria-hidden="true"
                  className={`pointer-events-none absolute inset-x-0 top-1/2 border-t border-dashed ${
                    isDark ? 'border-[#FFF0DC]/10' : 'border-[#171416]/10'
                  }`}
                />
                <div
                  aria-hidden="true"
                  className={`pointer-events-none absolute inset-x-0 top-3/4 border-t border-dashed ${
                    isDark ? 'border-[#FFF0DC]/8' : 'border-[#171416]/8'
                  }`}
                />

                {data.bars.map((height, idx) => {
                  const isPeak = height === peakBar;
                  const isHovered = hoveredBarIdx === idx;
                  return (
                    <div
                      key={idx}
                      onMouseEnter={() => setHoveredBarIdx(idx)}
                      onMouseLeave={() => setHoveredBarIdx(null)}
                      className="relative z-10 flex h-full flex-1 items-end"
                    >
                      <div
                        className={`w-full rounded-t transition-[transform,background-color] duration-150 ease-out origin-bottom ${
                          isHovered ? 'scale-y-[1.06] bg-[#790B13]' : isPeak ? 'bg-[#790B13]' : isDark ? 'bg-[#4A111A]' : 'bg-[#4A111A]/45'
                        }`}
                        style={{ height: `${Math.max(18, height)}%` }}
                      />
                    </div>
                  );
                })}
              </div>

              {/* Aligned X-axis micro-ticks */}
              <div className="mt-1.5 flex items-center gap-1.5" aria-hidden="true">
                {data.bars.map((_, idx) => (
                  <span
                    key={idx}
                    className={`flex-1 text-center font-mono text-[9px] leading-none tabular-nums ${
                      hoveredBarIdx === idx
                        ? 'font-semibold text-[#790B13] dark:text-[#FFF0DC]'
                        : isDark
                          ? 'text-[#FFF0DC]/50'
                          : 'text-[#790B13]/50'
                    }`}
                  >
                    {BUCKET_LABELS[idx] ?? `B${idx + 1}`}
                  </span>
                ))}
              </div>
            </div>

            {/* Interactive Data Table — borderless tonal rows */}
            <div className={`overflow-hidden rounded-2xl ${cardBg}`}>
              <div
                className={`grid grid-cols-[minmax(0,1fr)_6.25rem_5.25rem] items-center gap-2 px-3.5 py-2 text-[10px] font-medium sm:grid-cols-[minmax(0,1fr)_7rem_6rem] ${
                  isDark ? 'bg-[#FFF0DC]/[0.04]' : 'bg-[#790B13]/[0.045]'
                } ${muted}`}
              >
                <span className="truncate">{data.columns[0]}</span>
                <span className="truncate">{data.columns[1]}</span>
                <span className="truncate text-right">{data.columns[2]}</span>
              </div>

              <div className="flex flex-col gap-0.5 p-1">
                {data.rows.map((row) => {
                  const isSelected = row.id === selectedId;
                  const tone = toneStyles(row.tone, isDark);
                  return (
                    <button
                      key={row.id}
                      type="button"
                      aria-pressed={isSelected}
                      onClick={() => setSelectedId(isSelected ? null : row.id)}
                      className={`sx-pressable relative grid w-full grid-cols-[minmax(0,1fr)_6.25rem_5.25rem] items-center gap-2 rounded-xl px-2.5 py-2 text-left text-xs sm:grid-cols-[minmax(0,1fr)_7rem_6rem] ${
                        isSelected
                          ? isDark
                            ? 'bg-[#790B13]/28'
                            : 'bg-[#790B13]/10'
                          : isDark
                            ? 'hover:bg-[#FFF0DC]/[0.05]'
                            : 'hover:bg-[#790B13]/[0.04]'
                      }`}
                    >
                      {isSelected && (
                        <motion.span
                          layoutId={`sx-preview-row-indicator-${data.moduleKey}`}
                          transition={{ type: 'spring', stiffness: 460, damping: 34 }}
                          aria-hidden="true"
                          className="absolute inset-y-1.5 left-0.5 w-0.5 rounded-full bg-[#790B13]"
                        />
                      )}
                      <div className="min-w-0 pr-1">
                        <div className="truncate font-medium leading-snug">{row.primary}</div>
                        <div className={`mt-0.5 truncate font-mono text-[10px] leading-tight tabular-nums ${muted}`}>
                          {row.secondary}
                        </div>
                      </div>
                      <div className="flex items-center">
                        <span
                          className={`inline-flex max-w-full items-center gap-1.5 truncate rounded-md px-2 py-0.5 text-[10px] font-medium leading-none ${tone.badge}`}
                        >
                          <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${tone.dot}`} />
                          <span className="truncate">{row.status}</span>
                        </span>
                      </div>
                      <div className={`truncate text-right font-mono text-[10px] leading-none tabular-nums ${muted}`}>
                        {row.meta}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Structured Row Inspector */}
            <AnimatePresence mode="wait" initial={false}>
            {selectedRow ? (
              <motion.div
                key={selectedRow.id}
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -3 }}
                transition={{ duration: 0.16, ease: [0.23, 1, 0.32, 1] }}
                className={`rounded-2xl px-3.5 py-3 text-xs ${cardBg}`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`rounded-md px-1.5 py-0.5 font-mono text-[10px] font-medium leading-none tabular-nums ${
                          isDark
                            ? 'bg-[#790B13] text-[#FFF0DC]'
                            : 'bg-[#790B13]/14 text-[#790B13]'
                        }`}
                      >
                        {selectedRow.id}
                      </span>
                      <span className="truncate font-medium leading-snug">{selectedRow.primary}</span>
                    </div>
                    <p className={`sx-prose-pretty mt-1.5 text-[11px] leading-relaxed ${muted}`}>
                      {selectedRow.detail}
                    </p>
                    <div className="mt-2 flex flex-wrap items-center gap-1.5">
                      {selectedRow.tags.map((tag) => (
                        <span
                          key={tag}
                          className={`rounded-md px-1.5 py-0.5 font-mono text-[9px] leading-none ${
                            isDark ? 'bg-[#FFF0DC]/[0.07]' : 'bg-[#790B13]/[0.07]'
                          } ${muted}`}
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedId(null)}
                    aria-label="Close inspection details"
                    className={`sx-pressable -mr-1 -mt-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${
                      isDark ? 'hover:bg-[#FFF0DC]/10' : 'hover:bg-[#790B13]/10'
                    }`}
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              </motion.div>
            ) : (
              <motion.div
                key="empty-inspector"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.14 }}
                className={`flex items-center justify-center rounded-2xl px-3.5 py-2.5 font-mono text-[10px] ${
                  isDark ? 'bg-[#FFF0DC]/[0.035]' : 'bg-[#790B13]/[0.04]'
                } ${muted}`}
              >
                Select any row above to inspect telemetry details
              </motion.div>
            )}
            </AnimatePresence>
          </div>

          {/* Aligned Console Footer Bar — borderless tonal base */}
          <div
            className={`flex items-center justify-between gap-3 px-4 py-2.5 ${
              isDark ? 'bg-[#0B090A]/45' : 'bg-[#FFF0DC]/70'
            }`}
          >
            <span className={`truncate font-mono text-[10px] ${muted}`}>
              Interactive demonstration · Click rows to inspect
            </span>
            <button
              type="button"
              onClick={() => onNavigate(route)}
              className="sx-pressable-primary inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold"
            >
              Open in SentinelX
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
