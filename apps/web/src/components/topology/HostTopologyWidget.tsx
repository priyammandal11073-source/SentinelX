import React, { useState } from 'react';
import { Server, Laptop, Shield, Radio, Terminal, AlertTriangle } from 'lucide-react';
import { useReducedMotionPreference } from '../../lib/motion';

export interface TopologyNode {
  id: string;
  name: string;
  role: string;
  ip: string;
  os: string;
  status: 'healthy' | 'warning' | 'critical';
  socketX: number;
  socketY: number;
  cardX: number;
  cardY: number;
  cardWidth: number;
  cardHeight: number;
  pathD: string;
}

export const TOPOLOGY_NODES: TopologyNode[] = [
  {
    id: 'WIN-SRV-DC01',
    name: 'WIN-SRV-DC01',
    role: 'Domain Controller',
    ip: '10.0.1.10',
    os: 'Windows Server 2022',
    status: 'critical',
    socketX: 250,
    socketY: 149,
    cardX: 35,
    cardY: 120,
    cardWidth: 215,
    cardHeight: 58,
    pathD: 'M 250 149 C 320 155, 360 195, 400 240',
  },
  {
    id: 'SECENG-WS01',
    name: 'SECENG-WS01',
    role: 'SecOps Workstation',
    ip: '10.0.4.42',
    os: 'Windows 11 Enterprise',
    status: 'healthy',
    socketX: 550,
    socketY: 154,
    cardX: 550,
    cardY: 125,
    cardWidth: 215,
    cardHeight: 58,
    pathD: 'M 550 154 C 490 160, 445 195, 400 240',
  },
  {
    id: 'FIN-WORKSTN',
    name: 'FIN-WORKSTN',
    role: 'Financial Systems',
    ip: '10.0.2.105',
    os: 'Windows 10 Pro',
    status: 'warning',
    socketX: 250,
    socketY: 349,
    cardX: 35,
    cardY: 320,
    cardWidth: 215,
    cardHeight: 58,
    pathD: 'M 250 349 C 310 330, 360 280, 400 240',
  },
  {
    id: 'SEC-OPS-02',
    name: 'SEC-OPS-02',
    role: 'Forensic Lab Node',
    ip: '10.0.4.99',
    os: 'Windows 11 Pro',
    status: 'healthy',
    socketX: 550,
    socketY: 349,
    cardX: 550,
    cardY: 320,
    cardWidth: 215,
    cardHeight: 58,
    pathD: 'M 550 349 C 490 330, 440 285, 400 240',
  },
];

export interface HostTopologyWidgetProps {
  onSelectHost?: (hostId: string) => void;
  className?: string;
}

export const HostTopologyWidget: React.FC<HostTopologyWidgetProps> = ({
  onSelectHost,
  className = '',
}) => {
  const isReduced = useReducedMotionPreference();
  const [selectedHostId, setSelectedHostId] = useState<string>('WIN-SRV-DC01');

  const selectedNode = TOPOLOGY_NODES.find((n) => n.id === selectedHostId) || TOPOLOGY_NODES[0];

  const handleNodeClick = (nodeId: string) => {
    setSelectedHostId(nodeId);
    if (onSelectHost) onSelectHost(nodeId);
  };

  return (
    <div
      className={`rounded-xl border border-white/10 dark:border-white/10 bg-white/[0.03] dark:bg-white/[0.025] backdrop-blur-md p-4 sm:p-5 shadow-2xl overflow-hidden relative ${className}`}
    >
      {/* Top Header Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-3.5 border-b border-white/10 gap-2 text-xs">
        <div className="flex items-center gap-2.5">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary/10 text-primary border border-primary/20">
            <Radio className="h-3.5 w-3.5 animate-pulse" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-semibold text-foreground">Host Topology &amp; Event Bus</span>
              <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-emerald-500/10 text-emerald-500 border border-emerald-500/20">
                Sub-4ms Ingest
              </span>
            </div>
            <p className="text-[11px] text-muted-foreground font-mono">
              4 Enrolled Windows Endpoints • Zero WAN Egress
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 font-mono text-[11px]">
          <div className="flex items-center gap-1.5 text-emerald-500">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
            <span>Detection Core Active</span>
          </div>
          <span className="text-muted-foreground">|</span>
          <span className="text-foreground font-semibold tabular-nums">4,815 EPS</span>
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
              <stop offset="0%" stopColor="#3b82f6" stopOpacity="0.30" />
              <stop offset="60%" stopColor="#1e3a8a" stopOpacity="0.10" />
              <stop offset="100%" stopColor="#0f172a" stopOpacity="0" />
            </radialGradient>
            <radialGradient id="widget-threat-glow" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#ef4444" stopOpacity="0.25" />
              <stop offset="100%" stopColor="#ef4444" stopOpacity="0" />
            </radialGradient>
          </defs>

          {/* Concentric Ambient Radar Rings from (400, 240) */}
          <circle cx="400" cy="240" r="210" stroke="currentColor" strokeWidth="0.8" strokeDasharray="3 6" className="text-white/10 dark:text-white/5" fill="none" />
          <circle cx="400" cy="240" r="140" stroke="currentColor" strokeWidth="0.8" strokeDasharray="4 6" className="text-white/10 dark:text-white/5" fill="none" />
          <circle cx="400" cy="240" r="75" stroke="currentColor" strokeWidth="1" className="text-white/15 dark:text-white/10" fill="url(#widget-core-glow)" />

          {/* Connection Branches (Permanently Anchored to Detection Core at 400, 240) */}
          {TOPOLOGY_NODES.map((node) => {
            const isSelected = selectedHostId === node.id;
            const isCritical = node.status === 'critical';

            return (
              <g key={`branch-${node.id}`}>
                {/* Background Shadow Track */}
                <path
                  d={node.pathD}
                  fill="none"
                  stroke={isCritical ? 'rgba(239, 68, 68, 0.25)' : isSelected ? 'rgba(59, 130, 246, 0.4)' : 'rgba(255, 255, 255, 0.08)'}
                  strokeWidth={isSelected ? '2.5' : '1.2'}
                  strokeDasharray={isSelected ? undefined : '3 5'}
                />

                {/* Traveling Event Data Packet */}
                {!isReduced && isSelected && (
                  <circle
                    r="3.5"
                    fill={isCritical ? '#ef4444' : '#3b82f6'}
                    className="shadow-sm"
                  >
                    <animateMotion
                      path={node.pathD}
                      dur="2.4s"
                      repeatCount="indefinite"
                      keyPoints="0;1"
                      keyTimes="0;1"
                    />
                  </circle>
                )}

                {/* Socket Anchor Beacon */}
                <circle
                  cx={node.socketX}
                  cy={node.socketY}
                  r="3.5"
                  fill={isCritical ? '#ef4444' : isSelected ? '#3b82f6' : 'rgba(255, 255, 255, 0.3)'}
                />
              </g>
            );
          })}

          {/* Centered Detection Core (Permanently Locked at 400, 240) */}
          <g transform="translate(400, 240)" className="pointer-events-none">
            <circle r="26" fill="rgba(15, 23, 42, 0.85)" stroke="#3b82f6" strokeWidth="1.8" />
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
          {TOPOLOGY_NODES.map((node) => {
            const isSelected = selectedHostId === node.id;
            const isCritical = node.status === 'critical';
            const isWarning = node.status === 'warning';

            return (
              <g
                key={`node-${node.id}`}
                transform={`translate(${node.cardX}, ${node.cardY})`}
                onClick={() => handleNodeClick(node.id)}
                className="cursor-pointer group"
              >
                {/* Background Card - Transparent glass styling across all tiles */}
                <rect
                  width={node.cardWidth}
                  height={node.cardHeight}
                  rx="8"
                  className={`transition-colors duration-200 ${isSelected
                      ? isCritical
                        ? 'fill-red-950/30 stroke-red-500/70'
                        : 'fill-blue-950/30 stroke-primary/70'
                      : 'fill-white/[0.03] dark:fill-white/[0.025] stroke-white/15 hover:stroke-white/35 hover:fill-white/[0.06]'
                    }`}
                  strokeWidth={isSelected ? '1.8' : '1'}
                />

                {/* Device Icon */}
                <foreignObject x="10" y="15" width="28" height="28">
                  <div className={`flex items-center justify-center h-full w-full rounded-md ${isCritical
                      ? 'text-red-500 bg-red-500/10'
                      : isWarning
                        ? 'text-amber-500 bg-amber-500/10'
                        : 'text-primary bg-primary/10'
                    }`}>
                    {node.role.includes('Server') || node.role.includes('Controller') ? (
                      <Server className="h-4 w-4" />
                    ) : (
                      <Laptop className="h-4 w-4" />
                    )}
                  </div>
                </foreignObject>

                {/* Hostname & Role Info */}
                <text x="44" y="24" className="text-[11px] font-mono font-semibold fill-foreground">
                  {node.name}
                </text>
                <text x="44" y="42" className="text-[9px] font-mono fill-muted-foreground">
                  {node.ip} • {node.role}
                </text>

                {/* Status Beacon Indicator */}
                <circle
                  cx={node.cardWidth - 16}
                  cy="20"
                  r="3.5"
                  fill={isCritical ? '#ef4444' : isWarning ? '#f59e0b' : '#10b981'}
                />
              </g>
            );
          })}
        </svg>

        {/* Floating Critical Alert Trigger Badge for WIN-SRV-DC01 - Transparent Glass */}
        <div className="absolute top-2 right-2 max-w-[240px] p-2.5 rounded-lg border border-red-500/30 bg-red-950/30 backdrop-blur-md shadow-lg text-left font-mono">
          <div className="flex items-center justify-between text-[10px]">
            <span className="text-red-400 font-semibold flex items-center gap-1">
              <AlertTriangle className="h-3 w-3" />
              Critical detection
            </span>
            <span className="px-1 py-0.2 rounded bg-red-500/20 text-red-400 text-[9px]">
              T1003.001
            </span>
          </div>
          <div className="text-[11px] text-foreground font-semibold mt-1">
            LSASS memory dump detected
          </div>
          <div className="text-[9px] text-muted-foreground mt-0.5">
            Host: WIN-SRV-DC01 • Auto-contained
          </div>
        </div>
      </div>

      {/* Selected Host Inspector Drawer */}
      <div className="mt-3 pt-3 border-t border-white/10 flex flex-wrap items-center justify-between gap-3 text-xs font-mono">
        <div className="flex flex-wrap items-center gap-2 text-muted-foreground">
          <Terminal className="h-3.5 w-3.5 text-primary" />
          <span>Inspecting host:</span>
          <span className="text-foreground font-semibold px-1.5 py-0.5 rounded bg-white/[0.05] border border-white/10">
            {selectedNode.name}
          </span>
          <span className="text-[11px]">{selectedNode.os}</span>
          <span className="text-[11px]">• IP: {selectedNode.ip}</span>
        </div>

        <div className="flex items-center gap-3">
          <span className="text-muted-foreground text-[11px]">Heartbeat: <strong className="text-foreground">1s ago</strong></span>
          <span className="text-muted-foreground text-[11px]">Queue lag: <strong className="text-emerald-500">0 events</strong></span>
          <span className={`px-2 py-0.5 rounded text-[10px] font-medium ${selectedNode.status === 'critical'
              ? 'bg-red-500/10 text-red-400 border border-red-500/20'
              : selectedNode.status === 'warning'
                ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20'
                : 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
            }`}>
            {selectedNode.status === 'critical' ? 'Threat Active' : selectedNode.status === 'warning' ? 'Degraded Sync' : 'Operational'}
          </span>
        </div>
      </div>
    </div>
  );
};
