import React from 'react';
import { motion } from 'motion/react';
import {
  Search,
  CheckCircle2,
  XCircle,
  Eye,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { AuditLogEntry, PaginationMeta } from '../../types/admin';
import { AnimatedSelect } from '../common';

interface AuditLogExplorerTabProps {
  logs: AuditLogEntry[];
  pagination: PaginationMeta;
  searchQuery: string;
  setSearchQuery: (q: string) => void;
  statusFilter: string;
  setStatusFilter: (s: string) => void;
  actionFilter: string;
  setActionFilter: (a: string) => void;
  onPageChange: (p: number) => void;
  onSelectLog: (log: AuditLogEntry) => void;
  isLoading: boolean;
}

const COMMON_ACTIONS = [
  'USER_CREATED',
  'USER_UPDATED',
  'USER_PASSWORD_RESET',
  'ROLE_CREATED',
  'ROLE_UPDATED',
  'ROLE_DELETED',
  'SYSTEM_SETTINGS_UPDATED',
  'RETENTION_PURGE_EXECUTED',
  'AUTH_LOGIN_SUCCESS',
  'AUTH_LOGIN_FAILED',
];

export const AuditLogExplorerTab: React.FC<AuditLogExplorerTabProps> = ({
  logs,
  pagination,
  searchQuery,
  setSearchQuery,
  statusFilter,
  setStatusFilter,
  actionFilter,
  setActionFilter,
  onPageChange,
  onSelectLog,
  isLoading,
}) => {
  return (
    <div className="space-y-4">
      {/* Filter and Search Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-xl border border-border bg-card shadow-sm">
        <div className="flex flex-wrap items-center gap-2.5 flex-1">
          <div className="relative flex-1 min-w-[200px] max-w-sm">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search actor, action, resource..."
              className="w-full h-9 pl-9 pr-3 rounded-lg border border-border bg-background text-foreground text-xs focus:outline-none focus:ring-1 focus:ring-primary shadow-sm"
            />
          </div>

          <AnimatedSelect
            value={actionFilter}
            onChange={setActionFilter}
            options={[
              { value: '', label: 'All Actions' },
              ...COMMON_ACTIONS.map((a) => ({ value: a, label: a })),
            ]}
            className="w-40"
            size="md"
          />

          <AnimatedSelect
            value={statusFilter}
            onChange={setStatusFilter}
            options={[
              { value: '', label: 'All Statuses' },
              { value: 'SUCCESS', label: 'Success' },
              { value: 'FAILURE', label: 'Failure' },
            ]}
            className="w-36"
            size="md"
          />
        </div>
      </div>

      {/* Audit Log Table */}
      <div className="rounded-xl border border-border bg-card shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-muted/40 border-b border-border text-[11px] font-bold text-muted-foreground uppercase tracking-wider">
              <tr>
                <th className="py-3 px-4">Timestamp</th>
                <th className="py-3 px-4">Actor</th>
                <th className="py-3 px-4">Action</th>
                <th className="py-3 px-4">Target Resource</th>
                <th className="py-3 px-4">Origin IP</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Inspect</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border font-mono text-[11px]">
              {isLoading ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-muted-foreground font-sans">
                    <div className="flex flex-col items-center justify-center gap-2">
                      <div className="h-6 w-6 border-2 border-primary border-t-transparent rounded-full animate-spin" />
                      <span>Loading audit trail events...</span>
                    </div>
                  </td>
                </tr>
              ) : logs.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-muted-foreground font-sans">
                    No audit records matching specified filters.
                  </td>
                </tr>
              ) : (
                logs.map((log) => {
                  const isSuccess = log.status === 'SUCCESS';
                  return (
                    <motion.tr
                      key={log._id}
                      layout="position"
                      initial={{ opacity: 0, y: 3 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                      onClick={() => onSelectLog(log)}
                      className="hover:bg-muted/30 transition-colors cursor-pointer group"
                    >
                      <td className="py-3 px-4 text-muted-foreground whitespace-nowrap">
                        {new Date(log.timestamp).toLocaleString()}
                      </td>

                      <td className="py-3 px-4 font-sans font-medium text-foreground">
                        <div className="flex items-center gap-1.5">
                          <span className="font-bold group-hover:text-primary transition-colors">{log.actor.username}</span>
                          <span className="text-[10px] text-muted-foreground px-1.5 py-0.2 rounded bg-muted">
                            {log.actor.role || 'SYS'}
                          </span>
                        </div>
                      </td>

                      <td className="py-3 px-4">
                        <span className="px-2 py-0.5 rounded font-bold text-[10px] bg-primary/10 text-primary border border-primary/20">
                          {log.action}
                        </span>
                      </td>

                      <td className="py-3 px-4 text-muted-foreground">
                        <span className="text-foreground font-semibold">
                          {log.target_resource.collection_name}
                        </span>
                        <span className="ml-1 text-[10px] text-muted-foreground truncate">
                          ({log.target_resource.resource_id})
                        </span>
                      </td>

                      <td className="py-3 px-4 text-muted-foreground">
                        {log.actor.ip_address}
                      </td>

                      <td className="py-3 px-4">
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold border ${
                            isSuccess
                              ? 'bg-emerald-500/10 text-emerald-500 border-emerald-500/20'
                              : 'bg-rose-500/10 text-rose-500 border-rose-500/20'
                          }`}
                        >
                          {isSuccess ? (
                            <>
                              <CheckCircle2 className="h-3 w-3" /> SUCCESS
                            </>
                          ) : (
                            <>
                              <XCircle className="h-3 w-3" /> FAILURE
                            </>
                          )}
                        </span>
                      </td>

                      <td className="py-3 px-4 text-right font-sans">
                        <motion.button
                          whileHover={{ scale: 1.15 }}
                          whileTap={{ scale: 0.95 }}
                          onClick={(e) => {
                            e.stopPropagation();
                            onSelectLog(log);
                          }}
                          className="p-1.5 rounded hover:bg-muted text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
                        >
                          <Eye className="h-3.5 w-3.5" />
                        </motion.button>
                      </td>
                    </motion.tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Controls */}
        <div className="flex items-center justify-between px-4 py-3 border-t border-border bg-muted/20 text-xs text-muted-foreground">
          <div>
            Showing{' '}
            <span className="font-semibold text-foreground">
              {logs.length > 0 ? (pagination.page - 1) * pagination.limit + 1 : 0}
            </span>{' '}
            to{' '}
            <span className="font-semibold text-foreground">
              {Math.min(pagination.page * pagination.limit, pagination.total)}
            </span>{' '}
            of <span className="font-semibold text-foreground">{pagination.total}</span> audit entries
          </div>

          <div className="flex items-center gap-1.5">
            <button
              onClick={() => onPageChange(pagination.page - 1)}
              disabled={pagination.page <= 1 || isLoading}
              className="p-1.5 min-h-[28px] min-w-[28px] flex items-center justify-center rounded-md border border-border bg-card hover:bg-muted disabled:opacity-40 transition-colors cursor-pointer"
              aria-label="Previous page"
              title="Previous page"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
            </button>
            <span className="px-2 font-mono font-medium text-[11px]">
              {pagination.page} / {pagination.pages || 1}
            </span>
            <button
              onClick={() => onPageChange(pagination.page + 1)}
              disabled={pagination.page >= pagination.pages || isLoading}
              className="p-1.5 min-h-[28px] min-w-[28px] flex items-center justify-center rounded-md border border-border bg-card hover:bg-muted disabled:opacity-40 transition-colors cursor-pointer"
              aria-label="Next page"
              title="Next page"
            >
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
