import React from 'react';
import {
  History,
  Clock,
  Calendar,
  Lock,
} from 'lucide-react';
import { AuditHistoryItem } from '../../types/audit';
import { TableScrollContainer } from '../common/TableScrollContainer';
import { cn } from '../../lib/utils';

interface UiAuditHistoryTabProps {
  historyItems: AuditHistoryItem[];
}

export const UiAuditHistoryTab: React.FC<UiAuditHistoryTabProps> = ({
  historyItems,
}) => {
  return (
    <div className="space-y-6">
      {/* 1. Safety & Architecture Callout */}
      <div className="p-5 rounded-xl border border-blue-500/20 bg-blue-500/5 text-xs text-neutral-700 dark:text-neutral-300 space-y-2">
        <div className="flex items-center gap-2 font-semibold text-blue-700 dark:text-blue-400 font-mono">
          <Lock className="w-4 h-4" />
          <span>Atomic Pre-Repair Snapshots &amp; Historical Audit Log</span>
        </div>
        <p className="leading-relaxed font-mono">
          The SentinelX UI Audit Engine preserves full execution telemetry for every automated verification run.
          Before any approved repair is applied, an atomic snapshot of every target file is created under{' '}
          <code className="font-mono bg-blue-500/10 px-1.5 py-0.5 rounded text-blue-800 dark:text-blue-300 text-[11px]">
            reports/ui-audit/backups/
          </code>{' '}
          guaranteeing instant rollback capability without git history pollution.
        </p>
      </div>

      {/* 2. Historical Runs Table */}
      <div className="rounded-xl border border-[#E4E2DC] dark:border-[#292E3A] bg-white/80 dark:bg-[#11141C]/80 backdrop-blur-md shadow-xs overflow-hidden">
        <div className="p-4 border-b border-[#E4E2DC] dark:border-[#292E3A] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <History className="w-4 h-4 text-neutral-500" />
            <h3 className="text-sm font-bold text-[#181A20] dark:text-[#F4F5F8] font-mono">
              Audit Run Archives
            </h3>
          </div>
          <span className="text-xs text-[#646C7B] dark:text-[#A6AFBF] font-mono">
            {historyItems.length} record(s) archived
          </span>
        </div>

        {historyItems.length === 0 ? (
          <div className="p-12 text-center space-y-2">
            <Clock className="w-8 h-8 text-neutral-400 mx-auto" />
            <p className="text-xs text-[#646C7B] dark:text-[#A6AFBF] font-mono">
              No historical audit sessions recorded yet. Runs are archived on execution of{' '}
              <code className="font-mono bg-neutral-100 dark:bg-neutral-800 px-1.5 py-0.5 rounded">npm run audit:ui</code>.
            </p>
          </div>
        ) : (
          <TableScrollContainer ariaLabel="Audit Run Archives table">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E4E2DC] dark:border-[#292E3A] bg-[#FAF9F5] dark:bg-[#161B26] text-[11px] font-mono font-semibold text-[#4A5160] dark:text-[#D4DAE8] uppercase tracking-wider">
                  <th className="py-3 px-4">Session Timestamp</th>
                  <th className="py-3 px-4">Artifact / Filename</th>
                  <th className="py-3 px-4">Duration</th>
                  <th className="py-3 px-4">Checks Passed / Failed</th>
                  <th className="py-3 px-4">Deduplicated Issues</th>
                  <th className="py-3 px-4">Severity Breakdown</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E4E2DC] dark:divide-[#292E3A] text-xs font-mono">
                {historyItems.map((item, idx) => {
                  const dateStr = item.timestamp
                    ? new Date(item.timestamp).toLocaleString(undefined, {
                        dateStyle: 'medium',
                        timeStyle: 'short',
                      })
                    : 'Unknown Date';

                  const durationSec = item.duration_ms
                    ? (item.duration_ms / 1000).toFixed(1) + 's'
                    : 'N/A';

                  const sev = item.severity_breakdown || {};

                  return (
                    <tr
                      key={idx}
                      className="hover:bg-neutral-50/50 dark:hover:bg-neutral-900/30 transition-colors"
                    >
                      {/* Timestamp */}
                      <td className="py-3 px-4 whitespace-nowrap font-medium text-neutral-900 dark:text-neutral-100 flex items-center gap-2">
                        <Calendar className="w-3.5 h-3.5 text-neutral-400" />
                        <span>{dateStr}</span>
                      </td>

                      {/* Filename */}
                      <td className="py-3 px-4 font-mono text-[11px] text-neutral-600 dark:text-neutral-400">
                        {item.file_name}
                      </td>

                      {/* Duration */}
                      <td className="py-3 px-4 font-mono text-neutral-700 dark:text-neutral-300">
                        {durationSec}
                      </td>

                      {/* Checks Passed / Failed */}
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-1.5 font-mono text-[11px]">
                          <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
                            {item.total_passed} pass
                          </span>
                          <span className="text-neutral-300 dark:text-neutral-700">•</span>
                          <span className={cn(item.total_failed > 0 ? 'text-rose-500 font-semibold' : 'text-neutral-400')}>
                            {item.total_failed} fail
                          </span>
                        </div>
                      </td>

                      {/* Issues */}
                      <td className="py-3 px-4 font-mono">
                        <span className="font-semibold text-neutral-900 dark:text-neutral-100">
                          {item.deduplicated_issues || item.total_issues || 0}
                        </span>
                        <span className="text-neutral-400 text-[10px] ml-1">issues</span>
                      </td>

                      {/* Severity Breakdown */}
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-1.5">
                          {sev.CRITICAL ? (
                            <span className="px-1.5 py-0.2 rounded text-[10px] font-mono font-semibold bg-rose-500/10 text-rose-600 dark:text-rose-400">
                              {sev.CRITICAL}C
                            </span>
                          ) : null}
                          {sev.HIGH ? (
                            <span className="px-1.5 py-0.2 rounded text-[10px] font-mono font-semibold bg-amber-500/10 text-amber-600 dark:text-amber-400">
                              {sev.HIGH}H
                            </span>
                          ) : null}
                          {sev.MEDIUM ? (
                            <span className="px-1.5 py-0.2 rounded text-[10px] font-mono font-semibold bg-yellow-500/10 text-yellow-600 dark:text-yellow-400">
                              {sev.MEDIUM}M
                            </span>
                          ) : null}
                          {sev.LOW ? (
                            <span className="px-1.5 py-0.2 rounded text-[10px] font-mono font-semibold bg-blue-500/10 text-blue-600 dark:text-blue-400">
                              {sev.LOW}L
                            </span>
                          ) : null}
                          {!sev.CRITICAL && !sev.HIGH && !sev.MEDIUM && !sev.LOW && (
                            <span className="text-neutral-400 text-[10px]">None</span>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </TableScrollContainer>
        )}
      </div>
    </div>
  );
};
