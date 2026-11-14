import React, { useState, useEffect } from 'react';
import { Shield, ShieldAlert, Laptop, Server, Zap } from 'lucide-react';
import { useReducedMotionPreference } from '../../lib/motion';

interface EndpointNode {
  id: string;
  hostname: string;
  ip: string;
  os: string;
  role: string;
  status: 'healthy' | 'alert' | 'ingesting';
  activeThreat?: string;
  mitreTechnique?: string;
  cardX: number;
  cardY: number;
  cardWidth: number;
  cardHeight: number;
  socketX: number;
  socketY: number;
  corePortX: number;
  corePortY: number;
  pathD: string;
  spoolDepth: number;
  heartbeatSec: number;
}

// 4 Enrolled endpoints with immutable, fixed coordinates within the 800x440 vector coordinate system
const NODES: EndpointNode[] = [
  {
    id: 'ep-1',
    hostname: 'WIN-SRV-DC01',
    ip: '10.0.1.10',
    os: 'Windows Server 2022',
    role: 'Domain Controller',
    status: 'alert',
    activeThreat: 'LSASS memory extraction',
    mitreTechnique: 'T1003.001',
    cardX: 35,
    cardY: 81,
    cardWidth: 215,
    cardHeight: 58,
    socketX: 250,
    socketY: 110,
    corePortX: 372,
    corePortY: 198,
    pathD: 'M 372 198 C 320 198, 285 110, 250 110',
    spoolDepth: 0,
    heartbeatSec: 1,
  },
  {
    id: 'ep-2',
    hostname: 'SECENG-WS01',
    ip: '10.0.4.42',
    os: 'Windows 11 Pro',
    role: 'SecOps Workstation',
    status: 'healthy',
    cardX: 550,
    cardY: 126,
    cardWidth: 215,
    cardHeight: 58,
    socketX: 550,
    socketY: 155,
    corePortX: 428,
    corePortY: 198,
    pathD: 'M 428 198 C 480 198, 515 155, 550 155',
    spoolDepth: 0,
    heartbeatSec: 2,
  },
  {
    id: 'ep-3',
    hostname: 'FIN-WORKSTN',
    ip: '10.0.2.105',
    os: 'Windows 11 Enterprise',
    role: 'Financial Systems',
    status: 'ingesting',
    cardX: 35,
    cardY: 296,
    cardWidth: 215,
    cardHeight: 58,
    socketX: 250,
    socketY: 325,
    corePortX: 372,
    corePortY: 242,
    pathD: 'M 372 242 C 320 242, 285 325, 250 325',
    spoolDepth: 4,
    heartbeatSec: 3,
  },
  {
    id: 'ep-4',
    hostname: 'SEC-OPS-02',
    ip: '10.0.4.99',
    os: 'Windows 10 Enterprise',
    role: 'Forensic Lab Node',
    status: 'healthy',
    cardX: 550,
    cardY: 296,
    cardWidth: 215,
    cardHeight: 58,
    socketX: 550,
    socketY: 325,
    corePortX: 428,
    corePortY: 242,
    pathD: 'M 428 242 C 480 242, 515 325, 550 325',
    spoolDepth: 0,
    heartbeatSec: 1,
  },
];

export const HeroVisual: React.FC = () => {
  const isReducedMotion = useReducedMotionPreference();
  const [selectedNodeId, setSelectedNodeId] = useState<string>('ep-1');
  const [hoveredNodeId, setHoveredNodeId] = useState<string | null>(null);
  const [epsRate, setEpsRate] = useState<number>(4820);
  const selectedNode = NODES.find((n) => n.id === selectedNodeId) || NODES[0];

  useEffect(() => {
    if (isReducedMotion) return;
    const interval = setInterval(() => {
      setEpsRate(4815 + Math.floor(Math.random() * 18));
    }, 3200);
    return () => clearInterval(interval);
  }, [isReducedMotion]);

  return (
    <div className="relative w-full rounded-2xl border border-white/10 dark:border-white/10 bg-white/[0.03] dark:bg-white/[0.025] backdrop-blur-md p-4 sm:p-5 shadow-2xl overflow-hidden before:absolute before:inset-x-0 before:top-0 before:h-px before:bg-gradient-to-r before:from-transparent before:via-white/20 before:to-transparent dark:before:via-white/15">
      {/* Header Info Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-white/10 dark:border-white/10 text-left">
        <div className="flex items-center gap-2">
          <div className="flex h-6 w-6 items-center justify-center rounded-md bg-white/[0.05] dark:bg-white/[0.04] text-primary border border-white/10 dark:border-white/10">
            <Zap className="h-3.5 w-3.5" />
          </div>
          <div>
            <span className="text-xs font-semibold text-foreground">
              Host topology and event bus
            </span>
            <span className="ml-2 text-[11px] font-mono text-muted-foreground">
              4 enrolled endpoints • Sub-4ms ingestion
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2 text-xs font-mono text-muted-foreground">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
          <span>Local engine online</span>
          <span className="text-white/20">|</span>
          <span className="tabular-nums text-foreground">{epsRate.toLocaleString()} EPS</span>
        </div>
      </div>

      {/* Main Unified Vector Topology Canvas */}
      <div className="relative w-full aspect-[800/440] max-h-[440px] my-2 select-none">
        <svg
          viewBox="0 0 800 440"
          preserveAspectRatio="xMidYMid meet"
          className="w-full h-full overflow-visible"
          xmlns="http://www.w3.org/2000/svg"
        >
          {/* Subtle Concentric Topology Rings from Center */}
          <circle cx="400" cy="220" r="160" fill="none" stroke="currentColor" strokeOpacity="0.05" strokeWidth="1" />
          <circle cx="400" cy="220" r="100" fill="none" stroke="currentColor" strokeOpacity="0.07" strokeWidth="1" />

          {/* Permanently Anchored Connection Branches */}
          {NODES.map((node) => {
            const isSelected = selectedNodeId === node.id;
            const isHovered = hoveredNodeId === node.id;
            const isAlert = node.status === 'alert';

            return (
              <g key={`branch-${node.id}`}>
                {/* Branch Conduit Path (Geometric Coordinates Never Change) */}
                <path
                  d={node.pathD}
                  fill="none"
                  stroke={isAlert ? '#ef4444' : '#3b82f6'}
                  strokeOpacity={isSelected ? 0.85 : isHovered ? 0.45 : 0.22}
                  strokeWidth={isSelected ? 1.75 : 1}
                  strokeDasharray={isSelected ? undefined : '4 4'}
                  className="transition-[stroke-opacity,stroke-width] duration-150"
                />

                {/* Fixed Anchor Socket at Detection Core Port */}
                <circle
                  cx={node.corePortX}
                  cy={node.corePortY}
                  r={isSelected ? 3.5 : 2.5}
                  fill={isAlert ? '#ef4444' : '#3b82f6'}
                  fillOpacity={isSelected ? 1 : 0.6}
                  className="transition-all duration-150"
                />

                {/* Fixed Anchor Socket at Endpoint Card Socket */}
                <circle
                  cx={node.socketX}
                  cy={node.socketY}
                  r={isSelected ? 4 : 3}
                  fill={isAlert ? '#ef4444' : '#3b82f6'}
                  stroke="rgba(0,0,0,0.5)"
                  strokeWidth="1"
                  className="transition-all duration-150"
                />

                {/* Subtly Travelling Telemetry Packet Along Fixed Conduit */}
                {!isReducedMotion && (
                  <circle r="2.5" fill={isAlert ? '#ef4444' : '#60a5fa'} opacity="0.85">
                    <animateMotion
                      path={node.pathD}
                      dur={isAlert ? '2.2s' : '3.4s'}
                      repeatCount="indefinite"
                    />
                  </circle>
                )}
              </g>
            );
          })}

          {/* Central SentinelX Detection Core (Permanently Locked at Center: 400, 220) */}
          <g id="detection-core-center" className="select-none">
            {/* Ambient Core Halo */}
            <circle
              cx="400"
              cy="220"
              r="38"
              fill="#3b82f6"
              fillOpacity="0.08"
            />

            {/* Revolving Orbit Ring via Dash-Offset (Zero Bounding Box Shifts) */}
            <circle
              cx="400"
              cy="220"
              r="34"
              fill="none"
              stroke="#3b82f6"
              strokeWidth="1"
              strokeDasharray="4 6"
              opacity="0.35"
            >
              {!isReducedMotion && (
                <animate
                  attributeName="stroke-dashoffset"
                  from="0"
                  to="20"
                  dur="4s"
                  repeatCount="indefinite"
                />
              )}
            </circle>

            {/* Core Circle Container */}
            <circle
              cx="400"
              cy="220"
              r="24"
              fill="rgba(15, 23, 42, 0.85)"
              stroke="rgba(59, 130, 246, 0.45)"
              strokeWidth="1.5"
            />

            {/* Central Shield Icon */}
            <foreignObject x="388" y="208" width="24" height="24" className="pointer-events-none">
              <div className="flex h-full w-full items-center justify-center text-primary">
                <Shield className="h-4 w-4" />
              </div>
            </foreignObject>

            {/* Locked Core Labels */}
            <text
              x="400"
              y="264"
              textAnchor="middle"
              className="text-[11px] font-medium fill-foreground font-sans tracking-tight pointer-events-none"
            >
              Detection core
            </text>
            <text
              x="400"
              y="278"
              textAnchor="middle"
              className="text-[10px] font-mono fill-muted-foreground pointer-events-none"
            >
              Zero WAN egress
            </text>
          </g>

          {/* Interactive Endpoint Node Cards (Unified in SVG Coordinate System) */}
          {NODES.map((node) => {
            const isSelected = selectedNodeId === node.id;
            const isHovered = hoveredNodeId === node.id;
            const isAlert = node.status === 'alert';

            return (
              <g
                key={node.id}
                onClick={() => setSelectedNodeId(node.id)}
                onMouseEnter={() => setHoveredNodeId(node.id)}
                onMouseLeave={() => setHoveredNodeId(null)}
                className="cursor-pointer select-none"
              >
                {/* Selection Highlight Ring */}
                {isSelected && (
                  <rect
                    x={node.cardX - 3}
                    y={node.cardY - 3}
                    width={node.cardWidth + 6}
                    height={node.cardHeight + 6}
                    rx="14"
                    fill="none"
                    stroke={isAlert ? '#ef4444' : '#3b82f6'}
                    strokeOpacity="0.4"
                    strokeWidth="1.5"
                  />
                )}

                {/* Translucent Glass Card Base */}
                <rect
                  x={node.cardX}
                  y={node.cardY}
                  width={node.cardWidth}
                  height={node.cardHeight}
                  rx="12"
                  fill={
                    isAlert
                      ? 'rgba(239, 68, 68, 0.08)'
                      : isSelected
                      ? 'rgba(59, 130, 246, 0.08)'
                      : isHovered
                      ? 'rgba(255, 255, 255, 0.06)'
                      : 'rgba(255, 255, 255, 0.03)'
                  }
                  stroke={
                    isAlert
                      ? '#ef4444'
                      : isSelected
                      ? '#3b82f6'
                      : isHovered
                      ? 'rgba(255, 255, 255, 0.25)'
                      : 'rgba(255, 255, 255, 0.10)'
                  }
                  strokeWidth={isSelected ? 1.5 : 1}
                  className="transition-[fill,stroke,stroke-width] duration-150"
                />

                {/* Icon Box */}
                <rect
                  x={node.cardX + 10}
                  y={node.cardY + 11}
                  width="36"
                  height="36"
                  rx="8"
                  fill={isAlert ? 'rgba(239, 68, 68, 0.15)' : 'rgba(255, 255, 255, 0.04)'}
                  stroke={isAlert ? 'rgba(239, 68, 68, 0.3)' : 'rgba(255, 255, 255, 0.08)'}
                  strokeWidth="1"
                />
                <foreignObject
                  x={node.cardX + 10}
                  y={node.cardY + 11}
                  width="36"
                  height="36"
                  className="pointer-events-none"
                >
                  <div className={`flex h-full w-full items-center justify-center ${isAlert ? 'text-red-500' : 'text-primary'}`}>
                    {node.role.includes('Controller') || node.role.includes('Server') ? (
                      <Server className="h-4 w-4" />
                    ) : (
                      <Laptop className="h-4 w-4" />
                    )}
                  </div>
                </foreignObject>

                {/* Hostname Text */}
                <text
                  x={node.cardX + 52}
                  y={node.cardY + 25}
                  className="text-[12px] font-mono font-semibold fill-foreground pointer-events-none"
                >
                  {node.hostname}
                </text>

                {/* Status Indicator Beacon (Top-right corner of card) */}
                <circle
                  cx={node.cardX + node.cardWidth - 16}
                  cy={node.cardY + 20}
                  r="3.5"
                  fill={isAlert ? '#ef4444' : node.status === 'ingesting' ? '#f59e0b' : '#10b981'}
                  className="pointer-events-none"
                />

                {/* IP & Role Subtext */}
                <text
                  x={node.cardX + 52}
                  y={node.cardY + 43}
                  className="text-[10px] font-mono fill-muted-foreground pointer-events-none"
                >
                  {node.ip} • {node.role}
                </text>
              </g>
            );
          })}

          {/* Real-time Detection Callout — Unified in Vector Canvas (Zero Overlap with SECENG-WS01) */}
          <g id="detection-callout" className="pointer-events-none select-none">
            <rect
              x="510"
              y="14"
              width="255"
              height="76"
              rx="12"
              fill="rgba(239, 68, 68, 0.06)"
              stroke="rgba(239, 68, 68, 0.3)"
              strokeWidth="1"
            />
            <foreignObject x="510" y="14" width="255" height="76">
              <div className="p-3 text-left h-full flex items-start gap-2.5 select-none">
                <div className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-red-500/15 text-red-500 mt-0.5">
                  <ShieldAlert className="h-3.5 w-3.5" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-[10px] font-mono font-medium text-red-500 truncate">
                      Detection trigger
                    </span>
                    <span className="text-[9px] font-mono px-1.5 py-0.5 rounded border border-red-500/25 bg-red-500/10 text-red-500 font-semibold shrink-0">
                      Critical
                    </span>
                  </div>
                  <p className="text-xs font-semibold text-foreground mt-0.5 leading-snug truncate">
                    T1003.001 LSASS memory dump
                  </p>
                  <p className="text-[10px] font-mono text-muted-foreground mt-0.5 truncate">
                    Host: <span className="text-foreground font-medium">WIN-SRV-DC01</span> • Auto-contained
                  </p>
                </div>
              </div>
            </foreignObject>
          </g>
        </svg>
      </div>

      {/* Selected Node Inspector Drawer (Fixed Height, Responsive Scalability, No Layout Jumps) */}
      <div id="hero-node-drawer" className="mt-2.5 pt-2.5 border-t border-white/10 dark:border-white/10 min-h-[44px] flex items-center overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2.5 text-left w-full transition-opacity duration-150">
          <div className="flex items-center gap-2 min-w-0">
            <span className="text-xs font-mono text-muted-foreground shrink-0">Inspecting host:</span>
            <span id="hero-inspecting-hostname" className="text-xs font-mono font-semibold text-foreground truncate">{selectedNode.hostname}</span>
            <span className="text-[10px] font-mono px-1.5 py-0.5 rounded border border-white/10 dark:border-white/10 bg-white/[0.04] dark:bg-white/[0.03] backdrop-blur-sm text-muted-foreground shrink-0">
              {selectedNode.os}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-3 sm:gap-4 text-xs font-mono shrink-0">
            <div>
              <span className="text-[10px] text-muted-foreground">Heartbeat: </span>
              <span className="text-foreground tabular-nums">{selectedNode.heartbeatSec}s ago</span>
            </div>
            <div>
              <span className="text-[10px] text-muted-foreground">Queue lag: </span>
              <span className="tabular-nums text-foreground">{selectedNode.spoolDepth} events</span>
            </div>
            <div>
              <span className="text-[10px] text-muted-foreground">Status: </span>
              <span
                className={`font-medium ${
                  selectedNode.status === 'alert' ? 'text-red-500' : 'text-emerald-500'
                }`}
              >
                {selectedNode.status === 'alert' ? 'Threat flagged' : 'Normal'}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
