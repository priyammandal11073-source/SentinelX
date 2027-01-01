import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  ZoomIn,
  ZoomOut,
  Maximize2,
  Filter,
  AlertTriangle,
  RefreshCw,
  X,
} from '../icons';
import { useAuth } from '../../context/AuthContext';
import { getRelationshipGraph } from '../../services/api';
import { IRelationshipGraph, IGraphNode } from '../../types/forensics';
import { cn } from '../../lib/utils';

interface RelationshipGraphViewProps {
  incidentId: string;
}

interface NodePosition {
  x: number;
  y: number;
  vx?: number;
  vy?: number;
}

export const RelationshipGraphView: React.FC<RelationshipGraphViewProps> = ({ incidentId }) => {
  const { authFetch } = useAuth();
  const [graphData, setGraphData] = useState<IRelationshipGraph | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Canvas Viewport State (Zoom & Pan)
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });

  // Filter State
  const [visibleTypes, setVisibleTypes] = useState<Record<string, boolean>>({
    incident: true,
    alert: true,
    endpoint: true,
    user: true,
    process: true,
    security_event: true,
    ip: true,
    domain: true,
    ioc: true,
  });

  // Selected Node Details
  const [selectedNode, setSelectedNode] = useState<IGraphNode | null>(null);

  const fetchGraph = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await getRelationshipGraph(authFetch, incidentId);
      setGraphData(data);
    } catch (err: any) {
      setError(err.message || 'Failed to compute relationship graph');
    } finally {
      setIsLoading(false);
    }
  }, [authFetch, incidentId]);

  useEffect(() => {
    fetchGraph();
  }, [fetchGraph]);

  // Compute node layouts deterministically based on type & connections
  const nodePositions = useMemo(() => {
    if (!graphData?.nodes) return new Map<string, NodePosition>();

    const positions = new Map<string, NodePosition>();
    const width = 800;
    const height = 550;
    const centerX = width / 2;
    const centerY = height / 2;

    // Center node is the incident
    const incNode = graphData.nodes.find((n) => n.type === 'incident');
    if (incNode) {
      positions.set(incNode.id, { x: centerX, y: centerY });
    }

    // Concentric orbital distribution by node category
    const alerts = graphData.nodes.filter((n) => n.type === 'alert');
    const endpoints = graphData.nodes.filter((n) => n.type === 'endpoint');
    const users = graphData.nodes.filter((n) => n.type === 'user');
    const processes = graphData.nodes.filter((n) => n.type === 'process');
    const events = graphData.nodes.filter((n) => n.type === 'security_event');
    const others = graphData.nodes.filter(
      (n) => !['incident', 'alert', 'endpoint', 'user', 'process', 'security_event'].includes(n.type)
    );

    // Orbit 1: Alerts (radius 140)
    alerts.forEach((node, i) => {
      const angle = (i / Math.max(1, alerts.length)) * 2 * Math.PI - Math.PI / 2;
      positions.set(node.id, {
        x: centerX + Math.cos(angle) * 140,
        y: centerY + Math.sin(angle) * 140,
      });
    });

    // Orbit 2: Endpoints & Users (radius 230)
    const epUsers = [...endpoints, ...users];
    epUsers.forEach((node, i) => {
      const angle = (i / Math.max(1, epUsers.length)) * 2 * Math.PI - Math.PI / 4;
      positions.set(node.id, {
        x: centerX + Math.cos(angle) * 230,
        y: centerY + Math.sin(angle) * 230,
      });
    });

    // Orbit 3: Processes & Security Events (radius 320)
    const procEvts = [...processes, ...events];
    procEvts.forEach((node, i) => {
      const angle = (i / Math.max(1, procEvts.length)) * 2 * Math.PI;
      positions.set(node.id, {
        x: centerX + Math.cos(angle) * 320,
        y: centerY + Math.sin(angle) * 320,
      });
    });

    // Orbit 4: IPs, IOCs, Domains (radius 400)
    others.forEach((node, i) => {
      const angle = (i / Math.max(1, others.length)) * 2 * Math.PI + Math.PI / 6;
      positions.set(node.id, {
        x: centerX + Math.cos(angle) * 390,
        y: centerY + Math.sin(angle) * 390,
      });
    });

    return positions;
  }, [graphData]);

  // Mouse pan handlers
  const handleMouseDown = (e: React.MouseEvent) => {
    setIsDragging(true);
    setDragStart({ x: e.clientX - pan.x, y: e.clientY - pan.y });
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isDragging) return;
    setPan({ x: e.clientX - dragStart.x, y: e.clientY - dragStart.y });
  };

  const handleMouseUp = () => {
    setIsDragging(false);
  };

  const resetViewport = () => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  };

  const toggleTypeVisibility = (type: string) => {
    setVisibleTypes((prev) => ({ ...prev, [type]: !prev[type] }));
  };

  const getNodeColor = (type: string, severity?: string) => {
    switch (type) {
      case 'incident':
        return '#0284C7'; // sky-600
      case 'alert':
        return severity === 'CRITICAL' ? '#E11D48' : '#EA580C'; // crimson or orange
      case 'endpoint':
        return '#10B981'; // emerald
      case 'user':
        return '#8B5CF6'; // violet
      case 'process':
        return '#D97706'; // amber
      case 'security_event':
        return '#64748B'; // slate
      case 'ip':
        return '#06B6D4'; // cyan
      case 'ioc':
        return '#EC4899'; // pink
      default:
        return '#64748B';
    }
  };

  const visibleNodes = useMemo(() => {
    if (!graphData?.nodes) return [];
    return graphData.nodes.filter((n) => visibleTypes[n.type] !== false);
  }, [graphData, visibleTypes]);

  const visibleNodeIds = useMemo(() => {
    return new Set(visibleNodes.map((n) => n.id));
  }, [visibleNodes]);

  const visibleEdges = useMemo(() => {
    if (!graphData?.edges) return [];
    return graphData.edges.filter(
      (e) => visibleNodeIds.has(e.source) && visibleNodeIds.has(e.target)
    );
  }, [graphData, visibleNodeIds]);

  return (
    <div className="space-y-4">
      {/* Top Controls & Node Toggles */}
      <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 bg-surface-elevated/40 p-3.5 rounded-xl border border-glass-border">
        {/* Type Filter Pills */}
        <div className="flex items-center gap-1.5 flex-wrap text-[11px]">
          <span className="text-muted-foreground mr-1 flex items-center gap-1">
            <Filter className="h-3 w-3" /> Filters:
          </span>
          {[
            { key: 'incident', label: 'Incident', color: '#0284C7' },
            { key: 'alert', label: 'Alerts', color: '#E11D48' },
            { key: 'endpoint', label: 'Endpoints', color: '#10B981' },
            { key: 'user', label: 'Users', color: '#8B5CF6' },
            { key: 'process', label: 'Processes', color: '#D97706' },
            { key: 'security_event', label: 'Events', color: '#64748B' },
            { key: 'ip', label: 'IPs', color: '#06B6D4' },
            { key: 'ioc', label: 'IOCs', color: '#EC4899' },
          ].map((item) => (
            <button
              key={item.key}
              onClick={() => toggleTypeVisibility(item.key)}
              className={cn(
                'flex items-center gap-1 px-2 py-0.5 rounded-md border transition-all font-mono',
                visibleTypes[item.key]
                  ? 'bg-surface border-border text-foreground'
                  : 'opacity-40 bg-surface/40 border-border/40 text-muted-foreground'
              )}
            >
              <span
                className="h-2 w-2 rounded-full shrink-0"
                style={{ backgroundColor: item.color }}
              />
              <span>{item.label}</span>
            </button>
          ))}
        </div>

        {/* Viewport Actions */}
        <div className="flex items-center gap-1.5">
          <button
            onClick={() => setZoom((z) => Math.min(2.5, z + 0.15))}
            className="p-1.5 rounded-lg bg-surface/80 border border-border text-muted-foreground hover:text-foreground transition-colors"
            title="Zoom In"
          >
            <ZoomIn className="h-3.5 w-3.5" />
          </button>
          <button
            onClick={() => setZoom((z) => Math.max(0.4, z - 0.15))}
            className="p-1.5 rounded-lg bg-surface/80 border border-border text-muted-foreground hover:text-foreground transition-colors"
            title="Zoom Out"
          >
            <ZoomOut className="h-3.5 w-3.5" />
          </button>
          <button
            onClick={resetViewport}
            className="p-1.5 rounded-lg bg-surface/80 border border-border text-muted-foreground hover:text-foreground transition-colors"
            title="Fit to Screen"
          >
            <Maximize2 className="h-3.5 w-3.5" />
          </button>
          <button
            onClick={fetchGraph}
            className="p-1.5 rounded-lg bg-surface/80 border border-border text-muted-foreground hover:text-foreground transition-colors"
            title="Refresh Graph"
          >
            <RefreshCw className={cn('h-3.5 w-3.5', isLoading && 'animate-spin')} />
          </button>
        </div>
      </div>

      {error && (
        <div className="p-3 text-xs bg-[#790B13]/10 border border-[var(--line)] rounded-xl text-[#790B13] dark:text-[#FFF0DC] flex items-center gap-2">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Main Canvas Area */}
      <div className="relative w-full h-[540px] rounded-2xl border border-glass-border bg-surface-elevated/20 overflow-hidden select-none">
        {isLoading ? (
          <div className="h-full flex items-center justify-center text-xs font-mono text-muted-foreground">
            <RefreshCw className="h-6 w-6 animate-spin mr-2 text-primary" />
            Computing entity relationship graph...
          </div>
        ) : (
          <div
            className="w-full h-full cursor-grab active:cursor-grabbing"
            onMouseDown={handleMouseDown}
            onMouseMove={handleMouseMove}
            onMouseUp={handleMouseUp}
            onMouseLeave={handleMouseUp}
          >
            <svg
              className="w-full h-full overflow-visible"
              viewBox="0 0 800 550"
              style={{
                transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
                transformOrigin: 'center center',
                transition: isDragging ? 'none' : 'transform 0.1s ease-out',
              }}
            >
              {/* Grid backdrop */}
              <defs>
                <pattern id="grid" width="30" height="30" patternUnits="userSpaceOnUse">
                  <path
                    d="M 30 0 L 0 0 0 30"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="0.5"
                    className="text-border/40"
                  />
                </pattern>
              </defs>
              <rect width="100%" height="100%" fill="url(#grid)" />

              {/* Render Edges */}
              {visibleEdges.map((edge) => {
                const sPos = nodePositions.get(edge.source);
                const tPos = nodePositions.get(edge.target);
                if (!sPos || !tPos) return null;

                return (
                  <g key={edge.id}>
                    <line
                      x1={sPos.x}
                      y1={sPos.y}
                      x2={tPos.x}
                      y2={tPos.y}
                      stroke={edge.is_inferred ? '#4A111A' : '#4A111A'}
                      strokeWidth={edge.is_inferred ? '1.2' : '1.8'}
                      strokeDasharray={edge.is_inferred ? '4,4' : undefined}
                      strokeOpacity={0.65}
                    />
                  </g>
                );
              })}

              {/* Render Nodes */}
              {visibleNodes.map((node) => {
                const pos = nodePositions.get(node.id);
                if (!pos) return null;

                const color = getNodeColor(node.type, node.severity);
                const isSelected = selectedNode?.id === node.id;
                const isCentral = node.type === 'incident';

                return (
                  <g
                    key={node.id}
                    transform={`translate(${pos.x}, ${pos.y})`}
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedNode(node);
                    }}
                    className="cursor-pointer group"
                  >
                    <g
                      className="transition-transform duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] group-active:scale-[0.97]"
                      style={{ transformBox: 'fill-box', transformOrigin: 'center' }}
                    >
                    {/* Static focus ring for selected / incident */}
                    {(isSelected || isCentral) && (
                      <circle
                        r={isCentral ? 26 : 20}
                        fill="none"
                        stroke={color}
                        strokeWidth="1.5"
                        opacity="0.35"
                      />
                    )}

                    {/* Node Circle */}
                    <circle
                      r={isCentral ? 20 : 14}
                      fill={color}
                      stroke="#FFF0DC"
                      strokeWidth={isSelected ? '3' : '1.5'}
                      className="transition-transform group-hover:scale-110 shadow-md"
                    />

                    {/* Node Label */}
                    <text
                      y={isCentral ? 32 : 24}
                      textAnchor="middle"
                      className="fill-foreground font-mono text-[9px] font-semibold pointer-events-none drop-shadow"
                    >
                      {node.label.length > 20 ? `${node.label.slice(0, 18)}...` : node.label}
                    </text>
                    </g>
                  </g>
                );
              })}
            </svg>
          </div>
        )}

        {/* Selected Node Details Drawer */}
        <AnimatePresence>
          {selectedNode && (
            <motion.div
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 20 }}
              className="absolute right-3 top-3 bottom-3 w-72 rounded-xl bg-surface-elevated/95 border border-glass-border p-4 shadow-xl overflow-y-auto text-xs space-y-3 z-10"
            >
              <div className="flex items-center justify-between border-b border-border pb-2">
                <span className="font-mono text-[10px] font-bold uppercase text-primary">
                  {selectedNode.type} Details
                </span>
                <button
                  onClick={() => setSelectedNode(null)}
                  className="text-muted-foreground hover:text-foreground"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div>
                <h4 className="font-semibold text-foreground text-sm tracking-tight">
                  {selectedNode.label}
                </h4>
                <p className="font-mono text-[10px] text-muted-foreground mt-0.5">
                  ID: {selectedNode.id}
                </p>
              </div>

              {selectedNode.severity && (
                <div className="flex items-center gap-1.5">
                  <span className="text-[11px] text-muted-foreground">Severity:</span>
                  <span className="px-1.5 py-0.5 rounded text-[10px] font-bold uppercase bg-surface border border-border text-foreground">
                    {selectedNode.severity}
                  </span>
                </div>
              )}

              {selectedNode.details && Object.keys(selectedNode.details).length > 0 && (
                <div className="space-y-1.5 pt-2 border-t border-border/40">
                  <span className="text-[10px] font-bold uppercase text-muted-foreground">
                    Attributes
                  </span>
                  <div className="bg-surface/80 rounded-lg p-2 border border-border font-mono text-[10px] space-y-1">
                    {Object.entries(selectedNode.details).map(([k, v]) => (
                      <div key={k} className="flex justify-between gap-2">
                        <span className="text-muted-foreground truncate">{k}:</span>
                        <span className="text-foreground truncate font-semibold">
                          {typeof v === 'object' ? JSON.stringify(v) : String(v)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>

        {/* Graph Legend */}
        <div className="absolute left-3 bottom-3 bg-surface-elevated/90 border border-glass-border rounded-lg p-2.5 text-[10px] font-mono text-muted-foreground flex items-center gap-4">
          <div className="flex items-center gap-1.5">
            <span className="w-5 h-0.5 bg-[#4A111A] inline-block" />
            <span>Confirmed Edge</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-5 h-0.5 border-t border-dashed border-[#4A111A]/25 inline-block" />
            <span>Inferred Edge</span>
          </div>
        </div>
      </div>
    </div>
  );
};
