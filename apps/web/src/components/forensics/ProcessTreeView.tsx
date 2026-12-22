import React, { useState, useEffect, useCallback } from 'react';
import {
  Cpu,
  ChevronRight,
  ChevronDown,
  Server,
  AlertTriangle,
  ShieldAlert,
  User,
  Terminal,
  Hash,
  CornerDownRight,
  RefreshCw,
  Search,
} from '../icons';
import { useAuth } from '../../context/AuthContext';
import { getProcessTree } from '../../services/api';
import { IProcessTreeNode, IProcessTreeResponse } from '../../types/forensics';
import { cn } from '../../lib/utils';

interface ProcessTreeViewProps {
  incidentId: string;
}

interface ProcessNodeItemProps {
  node: IProcessTreeNode;
  level: number;
  searchFilter: string;
}

const ProcessNodeItem: React.FC<ProcessNodeItemProps> = ({ node, level, searchFilter }) => {
  const [isExpanded, setIsExpanded] = useState(true);
  const [showFullCmd, setShowFullCmd] = useState(false);

  const hasChildren = node.children && node.children.length > 0;
  const matchesSearch =
    !searchFilter ||
    node.process_name.toLowerCase().includes(searchFilter.toLowerCase()) ||
    (node.command_line && node.command_line.toLowerCase().includes(searchFilter.toLowerCase())) ||
    String(node.pid).includes(searchFilter);

  return (
    <div className={cn('space-y-1', !matchesSearch && !hasChildren && 'opacity-40')}>
      <div
        className={cn(
          'group relative flex items-start gap-2.5 p-2.5 rounded-xl border transition-all text-xs',
          node.is_malicious
            ? 'bg-[#790B13]/10 border-[var(--line)] dark:bg-[#2B090E]/20'
            : node.incomplete_parent
            ? 'bg-[#4A111A]/10 border-[#4A111A]/30 dark:bg-[#2B090E]/20'
            : 'bg-surface-elevated/60 border-glass-border hover:border-glass-border-highlight'
        )}
        style={{ marginLeft: `${level * 22}px` }}
      >
        {/* Toggle chevron */}
        {hasChildren ? (
          <button
            onClick={() => setIsExpanded(!isExpanded)}
            className="p-1 rounded hover:bg-surface text-muted-foreground hover:text-foreground shrink-0 mt-0.5"
          >
            {isExpanded ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
          </button>
        ) : (
          <div className="w-5 shrink-0 flex items-center justify-center mt-0.5">
            <CornerDownRight className="h-3 w-3 text-muted-foreground/40" />
          </div>
        )}

        {/* Process Icon */}
        <div
          className={cn(
            'p-1.5 rounded-lg border shrink-0 mt-0.5',
            node.is_malicious
              ? 'bg-[#790B13]/20 text-[#790B13] dark:text-[#FFF0DC] border-[var(--line)]'
              : 'bg-surface text-primary border-border'
          )}
        >
          <Cpu className="h-3.5 w-3.5" />
        </div>

        {/* Process Details */}
        <div className="flex-1 min-w-0 space-y-1">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-semibold text-foreground tracking-tight">
              {node.process_name}
            </span>

            <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-surface border border-border text-muted-foreground">
              PID: <span className="text-foreground font-semibold">{node.pid}</span>
            </span>

            {node.parent_pid !== null && (
              <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-surface border border-border text-muted-foreground">
                PPID: <span className="text-foreground">{node.parent_pid}</span>
              </span>
            )}

            {node.is_malicious && (
              <span className="inline-flex items-center gap-1 font-mono text-[10px] font-bold px-1.5 py-0.5 rounded bg-[#790B13]/20 text-[#790B13] dark:text-[#FFF0DC] border border-[var(--line)]">
                <ShieldAlert className="h-3 w-3" />
                SUSPICIOUS
              </span>
            )}

            {node.incomplete_parent && (
              <span className="inline-flex items-center gap-1 font-mono text-[10px] font-semibold px-1.5 py-0.5 rounded bg-[#4A111A]/15 text-[#4A111A] dark:text-[#FFF0DC] border border-[#4A111A]/30">
                <AlertTriangle className="h-3 w-3" />
                Orphaned Parent
              </span>
            )}

            {node.user && (
              <span className="flex items-center gap-1 text-[10px] font-mono text-muted-foreground ml-auto">
                <User className="h-3 w-3" />
                {node.user}
              </span>
            )}
          </div>

          {/* Command Line */}
          {node.command_line && (
            <div className="bg-surface/80 rounded-lg p-1.5 border border-border font-mono text-[11px] text-muted-foreground flex items-start gap-1.5">
              <Terminal className="h-3.5 w-3.5 text-muted-foreground shrink-0 mt-0.5" />
              <div className="flex-1 min-w-0">
                <p className={cn('break-all', !showFullCmd && 'line-clamp-1')}>
                  {node.command_line}
                </p>
                {node.command_line.length > 80 && (
                  <button
                    onClick={() => setShowFullCmd(!showFullCmd)}
                    className="text-[10px] text-primary hover:underline mt-0.5 block"
                  >
                    {showFullCmd ? 'Show less' : 'Expand full command'}
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Hashes / Executable path */}
          {(node.executable_path || node.hashes?.sha256) && (
            <div className="flex items-center gap-3 text-[10px] font-mono text-muted-foreground pt-0.5">
              {node.executable_path && (
                <span className="truncate" title={node.executable_path}>
                  Path: {node.executable_path}
                </span>
              )}
              {node.hashes?.sha256 && (
                <span className="shrink-0 flex items-center gap-1">
                  <Hash className="h-3 w-3" />
                  SHA-256: {node.hashes.sha256.slice(0, 12)}...
                </span>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Recursive Children */}
      {hasChildren && isExpanded && (
        <div className="space-y-1">
          {node.children.map((child) => (
            <ProcessNodeItem
              key={child.id}
              node={child}
              level={level + 1}
              searchFilter={searchFilter}
            />
          ))}
        </div>
      )}
    </div>
  );
};

export const ProcessTreeView: React.FC<ProcessTreeViewProps> = ({ incidentId }) => {
  const { authFetch } = useAuth();
  const [data, setData] = useState<IProcessTreeResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [selectedEndpoint, setSelectedEndpoint] = useState<string>('all');
  const [searchFilter, setSearchFilter] = useState('');

  const fetchProcessTrees = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const res = await getProcessTree(authFetch, incidentId);
      setData(res);
      if (res.endpoints?.length > 0 && selectedEndpoint === 'all') {
        setSelectedEndpoint(res.endpoints[0]);
      }
    } catch (err: any) {
      setError(err.message || 'Failed to generate process execution trees');
    } finally {
      setIsLoading(false);
    }
  }, [authFetch, incidentId]);

  useEffect(() => {
    fetchProcessTrees();
  }, [fetchProcessTrees]);

  const filteredTrees = (data?.trees || []).filter((tree) => {
    if (selectedEndpoint !== 'all' && tree.endpoint !== selectedEndpoint) {
      return false;
    }
    return true;
  });

  return (
    <div className="space-y-4">
      {/* Control bar */}
      <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 bg-surface-elevated/40 p-3.5 rounded-xl border border-glass-border">
        {/* Search */}
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <input
            type="text"
            placeholder="Search process name, PID, command line..."
            value={searchFilter}
            onChange={(e) => setSearchFilter(e.target.value)}
            className="w-full pl-9 pr-4 py-1.5 text-xs rounded-lg bg-surface/70 border border-border focus:outline-none focus:ring-1 focus:ring-primary text-foreground placeholder:text-muted-foreground"
          />
        </div>

        {/* Endpoint Selector Tabs */}
        <div className="flex items-center gap-2 flex-wrap">
          {data?.endpoints && data.endpoints.length > 0 && (
            <div className="flex items-center bg-surface/80 rounded-lg p-0.5 border border-border text-[11px]">
              <button
                onClick={() => setSelectedEndpoint('all')}
                className={cn(
                  'px-2.5 py-1 rounded-md font-medium transition-colors',
                  selectedEndpoint === 'all'
                    ? 'bg-primary text-primary-foreground shadow-sm'
                    : 'text-muted-foreground hover:text-foreground'
                )}
              >
                All Hosts
              </button>
              {data.endpoints.map((ep) => (
                <button
                  key={ep}
                  onClick={() => setSelectedEndpoint(ep)}
                  className={cn(
                    'flex items-center gap-1 px-2.5 py-1 rounded-md font-medium transition-colors',
                    selectedEndpoint === ep
                      ? 'bg-primary text-primary-foreground shadow-sm'
                      : 'text-muted-foreground hover:text-foreground'
                  )}
                >
                  <Server className="h-3 w-3" />
                  {ep}
                </button>
              ))}
            </div>
          )}

          <button
            onClick={fetchProcessTrees}
            className="p-1.5 rounded-lg bg-surface/80 border border-border text-muted-foreground hover:text-foreground transition-colors"
            title="Refresh Process Hierarchy"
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

      {/* Process Trees Container */}
      {isLoading ? (
        <div className="p-12 text-center text-xs font-mono text-muted-foreground">
          <RefreshCw className="h-5 w-5 animate-spin mx-auto mb-2 text-primary" />
          Analyzing process creation events and building parent-child hierarchy...
        </div>
      ) : filteredTrees.length === 0 ? (
        <div className="p-12 text-center text-xs text-muted-foreground bg-surface-elevated/20 rounded-xl border border-dashed border-border">
          <Cpu className="h-8 w-8 mx-auto mb-2 text-muted-foreground/60" />
          <p className="font-semibold text-foreground">No process telemetry linked to this incident</p>
          <p className="mt-1">
            Ensure endpoint agents are reporting Event ID 4688 or Linux execve audit events.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredTrees.map((rootNode) => (
            <ProcessNodeItem
              key={rootNode.id}
              node={rootNode}
              level={0}
              searchFilter={searchFilter}
            />
          ))}
        </div>
      )}
    </div>
  );
};
