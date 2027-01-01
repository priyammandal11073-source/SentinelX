import React, { useEffect, useMemo, useState } from 'react';
import { Server, Laptop, Shield, Radio, Terminal, AlertTriangle } from '../icons';
import { IEndpoint } from '../../types/endpoint';

export interface TopologyNode {
  id: string;
  endpointId: string;
  name: string;
  role: string;
  ip: string;
  os: string;
  status: 'healthy' | 'warning' | 'critical';
  rawStatus: string;
  alertCount: number;
  lastSeenAt?: string;
  queueDepth?: number;
  socketX: number;
  socketY: number;
  cardX: number;
  cardY: number;
  cardWidth: number;
  cardHeight: number;
  pathD: string;
}

const NODE_SLOTS = [
  {
    socketX: 250,
    socketY: 149,
    cardX: 35,
    cardY: 120,
    cardWidth: 215,
    cardHeight: 58,
    pathD: 'M 250 149 C 320 155, 360 195, 400 240',
  },
  {
    socketX: 550,
    socketY: 154,
    cardX: 550,
    cardY: 125,
    cardWidth: 215,
    cardHeight: 58,
    pathD: 'M 550 154 C 490 160, 445 195, 400 240',
  },
  {
    socketX: 250,
    socketY: 349,
    cardX: 35,
    cardY: 320,
    cardWidth: 215,
    cardHeight: 58,
    pathD: 'M 250 349 C 310 330, 360 280, 400 240',
  },
  {
    socketX: 550,
    socketY: 349,
    cardX: 550,
    cardY: 320,
    cardWidth: 215,
    cardHeight: 58,
    pathD: 'M 550 349 C 490 330, 440 285, 400 240',
  },
];

function mapEndpointToNode(ep: IEndpoint, slotIndex: number): TopologyNode {
  const slot = NODE_SLOTS[slotIndex % NODE_SLOTS.length];
  const primaryIface =
    ep.network_interfaces && ep.network_interfaces.length > 0 ? ep.network_interfaces[0] : null;
  const ip =
    primaryIface?.ipv4 && primaryIface.ipv4.length > 0 ? primaryIface.ipv4[0] : 'Unassigned';
  const rawStatus = ep.computed_status || ep.active_agent?.status || 'OFFLINE';
  const alertCount = ep.alert_count ?? 0;

  let status: 'healthy' | 'warning' | 'critical' = 'healthy';
  if (rawStatus === 'OFFLINE' || rawStatus === 'REVOKED' || alertCount > 0) {
    status = 'critical';
  } else if (rawStatus === 'DEGRADED' || rawStatus === 'DISABLED') {
    status = 'warning';
  }

  return {
    id: ep.hostname || ep.endpoint_id,
    endpointId: ep.endpoint_id,
    name: ep.hostname || ep.endpoint_id,
    role: ep.environment || ep.os_family || 'Endpoint',
    ip,
    os: ep.os_details?.platform || ep.os_family || 'Unknown OS',
    status,
    rawStatus,
    alertCount,
    lastSeenAt: ep.last_seen_at,
    queueDepth: ep.active_agent?.health?.spool_queue_depth,
    ...slot,
  };
}

export interface HostTopologyWidgetProps {
  endpoints?: IEndpoint[];
  pipelineEps?: number | null;
  onSelectHost?: (hostId: string) => void;
  className?: string;
}

export const HostTopologyWidget: React.FC<HostTopologyWidgetProps> = ({
  endpoints = [],
  pipelineEps = null,
  onSelectHost,
  className = '',
}) => {
  const nodes = useMemo<TopologyNode[]>(
    () => endpoints.slice(0, NODE_SLOTS.length).map((ep, idx) => mapEndpointToNode(ep, idx)),
    [endpoints]
  );

  const [selectedHostId, setSelectedHostId] = useState<string>('');

  useEffect(() => {
    if (nodes.length === 0) {
      setSelectedHostId('');
      return;
    }
    if (!nodes.some((n) => n.id === selectedHostId)) {
      setSelectedHostId(nodes[0].id);
    }
  }, [nodes, selectedHostId]);

  const selectedNode = nodes.find((n) => n.id === selectedHostId) || nodes[0] || null;
  const criticalAlertNode = nodes.find((n) => n.alertCount > 0) || null;

  const epsDisplay =
    pipelineEps === null || pipelineEps === undefined
      ? '— EPS'
      : `${Number.isInteger(pipelineEps) ? pipelineEps.toLocaleString() : pipelineEps.toFixed(1)} EPS`;

  const handleNodeClick = (nodeId: string) => {
    setSelectedHostId(nodeId);
    if (onSelectHost) onSelectHost(nodeId);
  };

  if (nodes.length === 0) {
    return (
      <div
        className={`rounded-2xl border border-[var(--line)] bg-[var(--card)] p-6 sm:p-8 shadow-sm text-center space-y-2.5 ${className}`}
      >
        <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--card-subtle)] text-muted-foreground border border-[var(--line)]">
          <Radio className="h-5 w-5" strokeWidth={1.75} />
        </div>
        <h4 className="text-sm font-semibold text-foreground">No Enrolled Endpoints in Mesh</h4>
        <p className="text-xs text-muted-foreground font-mono max-w-md mx-auto">
          Enroll a Windows or Linux telemetry agent to visualize live host adjacency, sensor connectivity, and detection bus routing.
        </p>
        {onSelectHost && (
          <button
            type="button"
            onClick={() => onSelectHost('')}
            className="mt-2 h-8 px-3.5 rounded-lg border border-[var(--line)] bg-[var(--card-subtle)] hover:bg-[var(--card)] text-xs font-mono font-medium text-foreground transition-colors cursor-pointer"
          >
            Open Endpoint Inventory
          </button>
        )}
      </div>
    );
  }

  return (
    <div
      className={`rounded-2xl border border-[var(--line)] bg-[var(--card)] p-4 sm:p-5 shadow-sm overflow-hidden relative ${className}`}
    >
      {/* Top Header Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-3.5 border-b border-[var(--line)] gap-2 text-xs">
        <div className="flex items-center gap-2.5">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-[var(--card-subtle)] text-foreground border border-[var(--line)]">
            <Radio className="h-3.5 w-3.5" strokeWidth={1.75} />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-semibold text-foreground">Host Topology &amp; Event Bus</span>
              <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[#4A111A]/10 text-[#4A111A] dark:text-[#FFF0DC] border border-[#4A111A]/20">
                Live Mesh
              </span>
            </div>
            <p className="text-[11px] text-muted-foreground font-mono">
              {endpoints.length} Enrolled Endpoint{endpoints.length === 1 ? '' : 's'} • Zero WAN Egress
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 font-mono text-[11px]">
          <div className="flex items-center gap-1.5 text-emerald-700 dark:text-[#2BD48D]">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-600 dark:bg-[#2BD48D]" />
            <span>Detection Core Active</span>
          </div>
          <span className="text-muted-foreground">|</span>
          <span className="text-foreground font-semibold tabular-nums">{epsDisplay}</span>
        </div>
      </div>

      {/* Main SVG Vector Canvas */}
      <div className="relative w-full aspect-[800/480] my-2 select-none">
        <svg
          viewBox="0 0 800 480"
          className="w-full h-full overflow-visible"
          preserveAspectRatio="xMidYMid meet"
        >
          <defs>
            <radialGradient id="widget-core-glow" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#4A111A" stopOpacity="0.30" />
              <stop offset="60%" stopColor="#4A111A" stopOpacity="0.10" />
              <stop offset="100%" stopColor="#171416" stopOpacity="0" />
            </radialGradient>
          </defs>

          {/* Concentric Ambient Radar Rings from (400, 240) */}
          <circle cx="400" cy="240" r="210" stroke="currentColor" strokeWidth="0.8" strokeDasharray="3 6" className="text-[#FFF0DC]/10 dark:text-[#FFF0DC]/5" fill="none" />
          <circle cx="400" cy="240" r="140" stroke="currentColor" strokeWidth="0.8" strokeDasharray="4 6" className="text-[#FFF0DC]/10 dark:text-[#FFF0DC]/5" fill="none" />
          <circle cx="400" cy="240" r="75" stroke="currentColor" strokeWidth="1" className="text-[#FFF0DC]/15 dark:text-[#FFF0DC]/10" fill="url(#widget-core-glow)" />

          {/* Connection Branches (Permanently Anchored to Detection Core at 400, 240) */}
          {nodes.map((node) => {
            const isSelected = selectedNode?.id === node.id;
            const isCritical = node.status === 'critical';

            return (
              <g key={`branch-${node.endpointId}`}>
                <path
                  d={node.pathD}
                  fill="none"
                  stroke={isCritical ? 'rgba(121, 11, 19, 0.25)' : isSelected ? 'rgba(74, 17, 26, 0.4)' : 'rgba(255, 240, 220, 0.08)'}
                  strokeWidth={isSelected ? '2.5' : '1.2'}
                  strokeDasharray={isSelected ? undefined : '3 5'}
                />
                <circle
                  cx={node.socketX}
                  cy={node.socketY}
                  r="3.5"
                  fill={isCritical ? '#790B13' : isSelected ? '#4A111A' : 'rgba(255, 240, 220, 0.3)'}
                />
              </g>
            );
          })}

          {/* Centered Detection Core (Permanently Locked at 400, 240) */}
          <g transform="translate(400, 240)" className="pointer-events-none">
            <circle r="26" fill="rgba(23, 20, 22, 0.85)" stroke="#4A111A" strokeWidth="1.8" />
            <foreignObject x="-12" y="-12" width="24" height="24">
              <div className="flex items-center justify-center text-primary h-full w-full">
                <Shield className="h-4 w-4" />
              </div>
            </foreignObject>
            <text y="38" textAnchor="middle" className="text-[10px] font-mono font-semibold fill-foreground">
              Detection core
            </text>
            <text y="50" textAnchor="middle" className="text-[9px] font-mono fill-muted-foreground">
              Zero WAN egress
            </text>
          </g>

          {/* Interactive Endpoint Node Callout Cards */}
          {nodes.map((node) => {
            const isSelected = selectedNode?.id === node.id;
            const isCritical = node.status === 'critical';
            const isWarning = node.status === 'warning';

            return (
              <g
                key={`node-${node.endpointId}`}
                transform={`translate(${node.cardX}, ${node.cardY})`}
                onClick={() => handleNodeClick(node.id)}
                className="cursor-pointer group"
              >
                <g
                  className="transition-transform duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] group-active:scale-[0.97]"
                  style={{ transformBox: 'fill-box', transformOrigin: 'center' }}
                >
                  <rect
                    width={node.cardWidth}
                    height={node.cardHeight}
                    rx="8"
                    className={`transition-colors duration-200 ${isSelected
                      ? isCritical
                        ? 'fill-[#790B13]/30 stroke-[#790B13]/70'
                        : 'fill-[#4A111A]/30 stroke-primary/70'
                      : 'fill-[#FFF0DC]/[0.03] dark:fill-[#FFF0DC]/[0.025] stroke-[#FFF0DC]/15 hover:stroke-[#FFF0DC]/35 hover:fill-[#FFF0DC]/[0.06]'
                      }`}
                    strokeWidth={isSelected ? '1.8' : '1'}
                  />

                  <foreignObject x="10" y="15" width="28" height="28">
                    <div className={`flex items-center justify-center h-full w-full rounded-md ${isCritical
                      ? 'text-[#790B13] dark:text-[#FF8A98] bg-[#790B13]/10 dark:bg-[#F2455A]/15'
                      : isWarning
                        ? 'text-amber-700 dark:text-[#F5B73B] bg-amber-700/10 dark:bg-[#F5B73B]/15'
                        : 'text-emerald-700 dark:text-[#2BD48D] bg-emerald-700/10 dark:bg-[#2BD48D]/15'
                      }`}>
                      {node.os.toLowerCase().includes('server') || node.os.toLowerCase().includes('linux') ? (
                        <Server className="h-4 w-4" />
                      ) : (
                        <Laptop className="h-4 w-4" />
                      )}
                    </div>
                  </foreignObject>

                  <text x="44" y="24" className="text-[11px] font-mono font-semibold fill-foreground">
                    {node.name.length > 18 ? `${node.name.slice(0, 17)}…` : node.name}
                  </text>
                  <text x="44" y="42" className="text-[9px] font-mono fill-muted-foreground">
                    {node.ip} • {node.rawStatus}
                  </text>

                  <circle
                    cx={node.cardWidth - 16}
                    cy="20"
                    r="3.5"
                    fill={isCritical ? '#F2455A' : isWarning ? '#F5B73B' : '#2BD48D'}
                  />
                </g>
              </g>
            );
          })}
        </svg>

        {/* Floating Active Alert Badge only when a live endpoint actually has open alerts */}
        {criticalAlertNode && (
          <div className="absolute top-2 right-2 max-w-[240px] p-2.5 rounded-lg border border-[var(--line)] bg-[var(--card)] shadow-sm text-left font-mono">
            <div className="flex items-center justify-between text-[10px]">
              <span className="text-[var(--red)] font-semibold flex items-center gap-1">
                <AlertTriangle className="h-3.5 w-3.5" strokeWidth={1.75} />
                Active endpoint alerts
              </span>
              <span className="px-1.5 py-0.5 rounded bg-[#790B13]/10 text-[var(--red)] text-[9px] font-medium">
                {criticalAlertNode.alertCount} alert{criticalAlertNode.alertCount === 1 ? '' : 's'}
              </span>
            </div>
            <div className="text-[11px] text-foreground font-semibold mt-1 truncate">
              {criticalAlertNode.name}
            </div>
            <div className="text-[9px] text-muted-foreground mt-0.5 truncate">
              IP: {criticalAlertNode.ip} • Status: {criticalAlertNode.rawStatus}
            </div>
          </div>
        )}
      </div>

      {/* Selected Host Inspector Drawer */}
      {selectedNode && (
        <div className="mt-3 pt-3 border-t border-[var(--line)] flex flex-wrap items-center justify-between gap-3 text-xs font-mono">
          <div className="flex flex-wrap items-center gap-2 text-muted-foreground">
            <Terminal className="h-4 w-4 text-foreground" strokeWidth={1.75} />
            <span>Inspecting host:</span>
            <span className="text-foreground font-semibold px-1.5 py-0.5 rounded bg-[var(--card-subtle)] border border-[var(--line)]">
              {selectedNode.name}
            </span>
            <span className="text-[11px]">{selectedNode.os}</span>
            <span className="text-[11px]">• IP: {selectedNode.ip}</span>
          </div>

          <div className="flex items-center gap-3">
            <span className="text-muted-foreground text-[11px]">
              Last seen:{' '}
              <strong className="text-foreground">
                {selectedNode.lastSeenAt ? new Date(selectedNode.lastSeenAt).toLocaleTimeString() : 'Unknown'}
              </strong>
            </span>
            {selectedNode.queueDepth !== undefined && (
              <span className="text-muted-foreground text-[11px]">
                Queue lag: <strong className="text-[#4A111A] dark:text-[#FFF0DC]">{selectedNode.queueDepth} events</strong>
              </span>
            )}
            <span
              className={`px-2 py-0.5 rounded text-[10px] font-medium ${selectedNode.status === 'critical'
                ? 'bg-[#790B13]/10 text-[#790B13] dark:text-[#FFF0DC] border border-[var(--line)]'
                : 'bg-[#4A111A]/10 text-[#4A111A] dark:text-[#FFF0DC] border border-[#4A111A]/20'
                }`}
            >
              {selectedNode.rawStatus}
            </span>
          </div>
        </div>
      )}
    </div>
  );
};
