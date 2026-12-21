import React, { useState } from 'react';
import { Network, Server, Laptop, Activity } from 'lucide-react';
import { useReducedMotionPreference } from '../../lib/motion';

interface HostNode {
  id: string;
  hostname: string;
  role: string;
  os: string;
  ip: string;
  eventsPerMin: number;
  activeProcesses: number;
  openSockets: number;
  status: 'ALERT' | 'HEALTHY';
  topProcess: string;
  coords: { x: number; y: number };
}

const HOSTS: HostNode[] = [
  {
    id: 'dc01',
    hostname: 'WIN-SRV-DC01',
    role: 'Domain Controller',
    os: 'Windows Server 2022',
    ip: '10.24.0.10',
    eventsPerMin: 1420,
    activeProcesses: 84,
    openSockets: 31,
    status: 'ALERT',
    topProcess: 'lsass.exe · Handle spike detected',
    coords: { x: 110, y: 78 },
  },
  {
    id: 'ws01',
    hostname: 'SECENG-WS01',
    role: 'Engineering Workstation',
    os: 'Windows 11 Enterprise',
    ip: '10.24.4.88',
    eventsPerMin: 640,
    activeProcesses: 112,
    openSockets: 19,
    status: 'HEALTHY',
    topProcess: 'powershell.exe · Monitored session',
    coords: { x: 370, y: 78 },
  },
  {
    id: 'fin01',
    hostname: 'FIN-WORKSTN',
    role: 'Finance Terminal',
    os: 'Windows 11 Pro',
    ip: '10.24.8.15',
    eventsPerMin: 380,
    activeProcesses: 67,
    openSockets: 12,
    status: 'HEALTHY',
    topProcess: 'svchost.exe · Nominal baseline',
    coords: { x: 110, y: 242 },
  },
  {
    id: 'gw01',
    hostname: 'LINUX-GW-01',
    role: 'Internal Relay Gateway',
    os: 'Ubuntu 24.04 LTS',
    ip: '10.24.0.2',
    eventsPerMin: 2150,
    activeProcesses: 53,
    openSockets: 44,
    status: 'HEALTHY',
    topProcess: 'sentinelx-ingest · TLS 1.3 active',
    coords: { x: 370, y: 242 },
  },
];

/**
 * NetworkVisibilitySection — Network Visibility & Analytics (#visibility)
 */
export const NetworkVisibilitySection: React.FC = () => {
  const isReducedMotion = useReducedMotionPreference();
  const [selectedHostId, setSelectedHostId] = useState<string>(HOSTS[0].id);

  const selectedHost = HOSTS.find((h) => h.id === selectedHostId) || HOSTS[0];

  return (
    <section
      id="visibility"
      aria-label="Network Visibility and Analytics"
      className="relative py-20 sm:py-28 scroll-mt-20"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
        {/* Header */}
        <div className="max-w-2xl space-y-3">
          <div className="inline-flex items-center gap-2 text-xs font-mono uppercase tracking-[0.16em] text-[var(--red)] font-semibold">
            <Network className="h-3.5 w-3.5" strokeWidth={2} />
            <span>Network Visibility &amp; Analytics</span>
          </div>
          <h2 className="text-3xl sm:text-4xl font-semibold tracking-tight text-foreground leading-[1.12]">
            Full-spectrum host topology and process lineage
          </h2>
          <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
            Inspect live endpoint heartbeats, socket connections, and event throughput across
            every monitored server and workstation.
          </p>
        </div>

        {/* Interactive Split Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          {/* Left: Interactive Hub & Spoke Topology Map */}
          <div className="lg:col-span-7 rounded-2xl border border-[var(--line-strong)] bg-[var(--card)]/95 backdrop-blur-md p-5 sm:p-6 shadow-[var(--glass-shadow-regular)] flex flex-col justify-between">
            <div className="flex items-center justify-between text-xs font-mono text-muted-foreground mb-4">
              <span>TOPOLOGY MAP · 4 ACTIVE NODES</span>
              <span className="text-emerald-500">99.98% TELEMETRY UPTIME</span>
            </div>

            <div className="relative w-full aspect-[16/10] rounded-xl border border-[var(--line)] bg-[var(--bg)]/70 overflow-hidden">
              <svg
                viewBox="0 0 480 320"
                className="w-full h-full"
                role="img"
                aria-label="SentinelX host network topology diagram"
              >
                {/* Connection Lines from Center Hub (240, 160) to each Host */}
                {HOSTS.map((host) => {
                  const isAlert = host.status === 'ALERT';
                  const isSelected = host.id === selectedHost.id;
                  return (
                    <g key={`link-${host.id}`}>
                      <line
                        x1={240}
                        y1={160}
                        x2={host.coords.x}
                        y2={host.coords.y}
                        stroke={isAlert ? '#dc2626' : 'currentColor'}
                        strokeOpacity={isSelected ? 0.85 : 0.3}
                        strokeWidth={isSelected ? 2 : 1.25}
                        strokeDasharray={isAlert ? undefined : '4 4'}
                        className="text-muted-foreground"
                      />
                      {!isReducedMotion && (
                        <circle r="3" fill={isAlert ? '#ef4444' : '#10b981'}>
                          <animateMotion
                            dur={isAlert ? '1.8s' : '2.8s'}
                            repeatCount="indefinite"
                            path={`M ${host.coords.x} ${host.coords.y} L 240 160`}
                          />
                        </circle>
                      )}
                    </g>
                  );
                })}

                {/* Central SentinelX Collector Hub */}
                <g transform="translate(240, 160)">
                  <circle
                    r="28"
                    fill="var(--card-elevated)"
                    stroke="#dc2626"
                    strokeWidth="1.5"
                  />
                  <text
                    textAnchor="middle"
                    y="-2"
                    className="fill-foreground text-[10px] font-mono font-semibold"
                  >
                    CORE
                  </text>
                  <text
                    textAnchor="middle"
                    y="11"
                    className="fill-muted-foreground text-[8px] font-mono"
                  >
                    ECS HUB
                  </text>
                </g>

                {/* Interactive Host Nodes */}
                {HOSTS.map((host) => {
                  const isSelected = host.id === selectedHost.id;
                  const isAlert = host.status === 'ALERT';
                  return (
                    <g
                      key={host.id}
                      transform={`translate(${host.coords.x}, ${host.coords.y})`}
                      onClick={() => setSelectedHostId(host.id)}
                      className="cursor-pointer"
                    >
                      <rect
                        x="-68"
                        y="-24"
                        width="136"
                        height="48"
                        rx="10"
                        fill="var(--card)"
                        stroke={
                          isSelected
                            ? isAlert
                              ? '#ef4444'
                              : '#10b981'
                            : 'var(--line-strong)'
                        }
                        strokeWidth={isSelected ? 2 : 1}
                      />
                      <circle
                        cx="-50"
                        cy="-6"
                        r="4"
                        fill={isAlert ? '#ef4444' : '#10b981'}
                      />
                      <text
                        x="-40"
                        y="-3"
                        className="fill-foreground text-[10px] font-mono font-semibold"
                      >
                        {host.hostname}
                      </text>
                      <text
                        x="-40"
                        y="12"
                        className="fill-muted-foreground text-[9px] font-mono"
                      >
                        {host.ip}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-2">
              {HOSTS.map((host) => (
                <button
                  key={host.id}
                  type="button"
                  onClick={() => setSelectedHostId(host.id)}
                  className={`px-3 min-h-[36px] rounded-lg text-xs font-mono border transition-colors cursor-pointer ${
                    host.id === selectedHost.id
                      ? 'border-[var(--red)]/50 bg-[var(--red)]/15 text-foreground font-semibold'
                      : 'border-[var(--line)] bg-[var(--card-subtle)] text-muted-foreground hover:text-foreground'
                  }`}
                >
                  {host.hostname}
                </button>
              ))}
            </div>
          </div>

          {/* Right: Host Analytics Inspector */}
          <div className="lg:col-span-5 rounded-2xl border border-[var(--line-strong)] bg-[var(--card)]/95 backdrop-blur-md p-6 shadow-[var(--glass-shadow-regular)] flex flex-col justify-between space-y-6">
            <div className="space-y-5">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--line)] bg-[var(--card-elevated)]">
                    {selectedHost.id === 'dc01' || selectedHost.id === 'gw01' ? (
                      <Server className="h-5 w-5 text-[var(--red)]" strokeWidth={1.75} />
                    ) : (
                      <Laptop className="h-5 w-5 text-foreground" strokeWidth={1.75} />
                    )}
                  </div>
                  <div>
                    <h3 className="text-base font-semibold font-mono text-foreground">
                      {selectedHost.hostname}
                    </h3>
                    <p className="text-xs text-muted-foreground">
                      {selectedHost.role} · {selectedHost.os}
                    </p>
                  </div>
                </div>

                <span
                  className={`px-2.5 py-1 rounded text-[10px] font-mono font-semibold border ${
                    selectedHost.status === 'ALERT'
                      ? 'border-[var(--red)]/40 bg-[var(--red)]/15 text-[var(--red)]'
                      : 'border-emerald-500/40 bg-emerald-500/15 text-emerald-500'
                  }`}
                >
                  {selectedHost.status}
                </span>
              </div>

              {/* Metrics Grid */}
              <div className="grid grid-cols-3 gap-3">
                <div className="rounded-xl border border-[var(--line)] bg-[var(--card-subtle)] p-3">
                  <div className="text-[10px] font-mono text-muted-foreground">EVENTS/MIN</div>
                  <div className="mt-1 text-base font-semibold font-mono text-foreground">
                    {selectedHost.eventsPerMin.toLocaleString()}
                  </div>
                </div>
                <div className="rounded-xl border border-[var(--line)] bg-[var(--card-subtle)] p-3">
                  <div className="text-[10px] font-mono text-muted-foreground">PROCESSES</div>
                  <div className="mt-1 text-base font-semibold font-mono text-foreground">
                    {selectedHost.activeProcesses}
                  </div>
                </div>
                <div className="rounded-xl border border-[var(--line)] bg-[var(--card-subtle)] p-3">
                  <div className="text-[10px] font-mono text-muted-foreground">SOCKETS</div>
                  <div className="mt-1 text-base font-semibold font-mono text-foreground">
                    {selectedHost.openSockets}
                  </div>
                </div>
              </div>

              <div className="rounded-xl border border-[var(--line)] bg-[var(--bg)]/80 p-4 space-y-1.5 font-mono">
                <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-wider text-muted-foreground">
                  <Activity className="h-3.5 w-3.5 text-[var(--red)]" />
                  <span>Active Telemetry Signal</span>
                </div>
                <div className="text-xs text-foreground">{selectedHost.topProcess}</div>
              </div>
            </div>

            <div className="pt-4 border-t border-[var(--line)] flex items-center justify-between text-xs font-mono text-muted-foreground">
              <span>IPv4: {selectedHost.ip}</span>
              <span>Agent Heartbeat: 5s</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

export default NetworkVisibilitySection;
