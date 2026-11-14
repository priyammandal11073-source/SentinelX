import React, { useState, useEffect, useCallback } from 'react';
import {
  Search,
  RefreshCw,
  Clock,
  CheckCircle2,
  XCircle,
  Server,
  FileText,
  ArrowRight,
  AlertCircle,
  History,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { getPlaybookExecutions } from '../../services/api';
import {
  IPlaybookExecution,
  ExecutionStatus,
  ExecutionFilterParams,
} from '../../types/playbook';

interface ExecutionHistoryTabProps {
  onSelectExecution: (execution: IPlaybookExecution) => void;
  refreshKey?: number;
}

export const ExecutionHistoryTab: React.FC<ExecutionHistoryTabProps> = ({
  onSelectExecution,
  refreshKey,
}) => {
  const { authFetch } = useAuth();

  const [executions, setExecutions] = useState<IPlaybookExecution[]>([]);
  const [_total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [limit] = useState(20);
  const [isLoading, setIsLoading] = useState(false);
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [targetTypeFilter, setTargetTypeFilter] = useState<string>('ALL');
  const [searchTerm, setSearchTerm] = useState('');

  const fetchExecutions = useCallback(async () => {
    setIsLoading(true);
    try {
      const params: ExecutionFilterParams = {
        page,
        limit,
      };
      if (statusFilter !== 'ALL') {
        params.status = statusFilter as ExecutionStatus;
      }
      if (targetTypeFilter !== 'ALL') {
        params.target_type = targetTypeFilter as 'ENDPOINT' | 'ALERT' | 'INCIDENT';
      }

      const res = await getPlaybookExecutions(authFetch, params);
      setExecutions(res.executions || []);
      setTotal(res.total || 0);
    } catch (err: any) {
      console.warn('Failed to fetch execution history:', err);
    } finally {
      setIsLoading(false);
    }
  }, [authFetch, page, limit, statusFilter, targetTypeFilter]);

  useEffect(() => {
    fetchExecutions();
  }, [fetchExecutions, refreshKey]);

  const filtered = executions.filter((item) => {
    if (!searchTerm) return true;
    const term = searchTerm.toLowerCase();
    return (
      item.execution_id.toLowerCase().includes(term) ||
      item.playbook_snapshot?.name?.toLowerCase().includes(term) ||
      item.target?.id?.toLowerCase().includes(term) ||
      item.requested_by?.username?.toLowerCase().includes(term) ||
      item.execution_reason?.toLowerCase().includes(term)
    );
  });

  const getStatusBadge = (status: ExecutionStatus) => {
    switch (status) {
      case 'COMPLETED':
        return (
          <span className="px-2 py-0.5 text-[11px] font-semibold rounded bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30 flex items-center gap-1 w-fit">
            <CheckCircle2 className="w-3 h-3" /> COMPLETED
          </span>
        );
      case 'FAILED':
        return (
          <span className="px-2 py-0.5 text-[11px] font-semibold rounded bg-red-500/15 text-red-500 dark:text-red-400 border border-red-500/30 flex items-center gap-1 w-fit">
            <XCircle className="w-3 h-3" /> FAILED
          </span>
        );
      case 'PENDING_APPROVAL':
        return (
          <span className="px-2 py-0.5 text-[11px] font-semibold rounded bg-amber-500/15 text-amber-500 dark:text-amber-400 border border-amber-500/30 flex items-center gap-1 w-fit animate-pulse">
            <Clock className="w-3 h-3" /> PENDING
          </span>
        );
      case 'APPROVED':
        return (
          <span className="px-2 py-0.5 text-[11px] font-semibold rounded bg-blue-500/15 text-blue-500 dark:text-blue-400 border border-blue-500/30 flex items-center gap-1 w-fit">
            <CheckCircle2 className="w-3 h-3" /> APPROVED
          </span>
        );
      case 'RUNNING':
        return (
          <span className="px-2 py-0.5 text-[11px] font-semibold rounded bg-purple-500/15 text-purple-500 dark:text-purple-400 border border-purple-500/30 flex items-center gap-1 w-fit">
            <RefreshCw className="w-3 h-3 animate-spin" /> RUNNING
          </span>
        );
      case 'REJECTED':
        return (
          <span className="px-2 py-0.5 text-[11px] font-semibold rounded bg-red-500/15 text-red-500 dark:text-red-400 border border-red-500/30 flex items-center gap-1 w-fit">
            <XCircle className="w-3 h-3" /> REJECTED
          </span>
        );
      case 'CANCELLED':
        return (
          <span className="px-2 py-0.5 text-[11px] font-semibold rounded bg-muted text-muted-foreground border border-border flex items-center gap-1 w-fit">
            <AlertCircle className="w-3 h-3" /> CANCELLED
          </span>
        );
      case 'EXPIRED':
        return (
          <span className="px-2 py-0.5 text-[11px] font-semibold rounded bg-muted text-muted-foreground border border-border flex items-center gap-1 w-fit">
            <Clock className="w-3 h-3" /> EXPIRED
          </span>
        );
      default:
        return (
          <span className="px-2 py-0.5 text-[11px] font-semibold rounded bg-muted text-muted-foreground border border-border w-fit">
            {status}
          </span>
        );
    }
  };

  return (
    <div className="space-y-4">
      {/* Filters Toolbar */}
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-3 bg-card p-3 rounded-xl border border-border shadow-sm">
        <div className="relative flex-1 w-full md:max-w-md">
          <Search className="h-3.5 w-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <input
            type="text"
            placeholder="Search execution audit logs..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full h-9 pl-9 pr-3 bg-background border border-border rounded-lg text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
          {/* Status Filter */}
          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="h-9 px-3 bg-background border border-border rounded-lg text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
          >
            <option value="ALL">All Statuses</option>
            <option value="COMPLETED">Completed</option>
            <option value="FAILED">Failed</option>
            <option value="PENDING_APPROVAL">Pending Approval</option>
            <option value="APPROVED">Approved</option>
            <option value="REJECTED">Rejected</option>
            <option value="CANCELLED">Cancelled</option>
            <option value="EXPIRED">Expired</option>
          </select>

          {/* Target Type Filter */}
          <select
            value={targetTypeFilter}
            onChange={(e) => {
              setTargetTypeFilter(e.target.value);
              setPage(1);
            }}
            className="h-9 px-3 bg-background border border-border rounded-lg text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
          >
            <option value="ALL">All Targets</option>
            <option value="ENDPOINT">Endpoint</option>
            <option value="ALERT">Alert</option>
            <option value="INCIDENT">Incident</option>
          </select>

          <button
            onClick={fetchExecutions}
            disabled={isLoading}
            className="h-9 px-2.5 bg-card hover:bg-muted text-muted-foreground hover:text-foreground rounded-lg border border-border transition-colors shadow-sm"
            title="Refresh history"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isLoading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Executions Table */}
      <div className="overflow-x-auto rounded-xl border border-border bg-card shadow-sm">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="border-b border-border bg-muted/40 text-muted-foreground font-semibold uppercase tracking-wider text-[10px]">
              <th className="py-3 px-4">Execution ID</th>
              <th className="py-3 px-4">Playbook</th>
              <th className="py-3 px-4">Target Entity</th>
              <th className="py-3 px-4">Trigger & Requester</th>
              <th className="py-3 px-4">Status</th>
              <th className="py-3 px-4">Actions Outcome</th>
              <th className="py-3 px-4 text-right">Time</th>
              <th className="py-3 px-4 text-right">Details</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/60">
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={8} className="py-12 text-center text-muted-foreground">
                  <div className="flex flex-col items-center justify-center gap-2">
                    <History className="h-6 w-6 text-muted-foreground/60" />
                    <span>No playbook execution history found matching current filters.</span>
                  </div>
                </td>
              </tr>
            ) : (
              filtered.map((exec) => {
                const totalActions = exec.playbook_snapshot?.actions?.length || 0;
                const completedActions =
                  exec.actions_results?.filter((a) => a.status === 'COMPLETED').length || 0;
                const unsupportedActions =
                  exec.actions_results?.filter((a) => a.status === 'UNSUPPORTED').length || 0;
                const failedActions =
                  exec.actions_results?.filter((a) => a.status === 'FAILED').length || 0;

                return (
                  <tr
                    key={exec.execution_id}
                    onClick={() => onSelectExecution(exec)}
                    className="hover:bg-muted/40 transition-colors cursor-pointer group"
                  >
                    <td className="py-3 px-4 font-mono font-bold text-primary">
                      {exec.execution_id}
                    </td>

                    <td className="py-3 px-4">
                      <div className="font-semibold text-foreground">
                        {exec.playbook_snapshot?.name || exec.playbook_id}
                      </div>
                      <div className="text-[10px] text-muted-foreground">
                        {exec.playbook_snapshot?.category} • v{exec.playbook_snapshot?.version || 1}
                      </div>
                    </td>

                    <td className="py-3 px-4">
                      <div className="flex items-center gap-1.5">
                        {exec.target?.type === 'ENDPOINT' ? (
                          <Server className="w-3 h-3 text-cyan-500" />
                        ) : (
                          <FileText className="w-3 h-3 text-amber-500" />
                        )}
                        <span className="font-mono text-foreground font-medium">{exec.target?.id}</span>
                      </div>
                      {(exec.target?.hostname || exec.target?.title) && (
                        <div className="text-[11px] text-muted-foreground truncate max-w-[140px]">
                          {exec.target?.hostname || exec.target?.title}
                        </div>
                      )}
                    </td>

                    <td className="py-3 px-4">
                      <div className="text-foreground font-medium">{exec.requested_by?.username}</div>
                      <div className="text-[10px] text-muted-foreground">
                        {exec.trigger_source} • {exec.requested_by?.role}
                      </div>
                    </td>

                    <td className="py-3 px-4">{getStatusBadge(exec.status)}</td>

                    <td className="py-3 px-4">
                      {exec.actions_results && exec.actions_results.length > 0 ? (
                        <div className="space-y-0.5">
                          <span className="font-mono text-[11px] text-foreground font-medium">
                            {completedActions}/{totalActions} completed
                          </span>
                          {unsupportedActions > 0 && (
                            <span className="block text-[10px] text-amber-500 dark:text-amber-400 font-semibold">
                              {unsupportedActions} unsupported
                            </span>
                          )}
                          {failedActions > 0 && (
                            <span className="block text-[10px] text-red-500 font-semibold">
                              {failedActions} failed
                            </span>
                          )}
                        </div>
                      ) : (
                        <span className="text-[11px] text-muted-foreground">
                          {exec.status === 'PENDING_APPROVAL' ? 'Pending SOC approval' : 'Not started'}
                        </span>
                      )}
                    </td>

                    <td className="py-3 px-4 text-right font-mono text-muted-foreground text-[11px]">
                      {new Date(exec.requested_at).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </td>

                    <td className="py-3 px-4 text-right">
                      <button className="text-muted-foreground group-hover:text-primary transition-colors">
                        <ArrowRight className="w-4 h-4 ml-auto" />
                      </button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
