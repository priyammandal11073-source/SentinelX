import React from 'react';
import {
  History,
  Clock,
  Calendar,
  Lock,
} from '../icons';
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
      <div className="p-5 rounded-xl border border-[#4A111A]/20 bg-[#4A111A]/5 text-xs text-[#171416] dark:text-[#FFF0DC]/70 space-y-2">
        <div className="flex items-center gap-2 font-semibold text-[#4A111A] dark:text-[#FFF0DC] font-mono">
          <Lock className="w-4 h-4" />
          <span>Atomic Pre-Repair Snapshots &amp; Historical Audit Log</span>
        </div>
        <p className="leading-relaxed font-mono">
          The SentinelX UI Audit Engine preserves full execution telemetry for every automated verification run.
          Before any approved repair is applied, an atomic snapshot of every target file is created under{' '}
          <code className="font-mono bg-[#4A111A]/10 px-1.5 py-0.5 rounded text-[#4A111A] dark:text-[#FFF0DC] text-[11px]">
            reports/ui-audit/backups/
          </code>{' '}
          guaranteeing instant rollback capability without git history pollution.
        </p>
      </div>

      {/* 2. Historical Runs Table */}
      <div className="rounded-xl border border-[#4A111A]/20 dark:border-[#4A111A]/50 bg-[var(--card)] shadow-xs overflow-hidden">
        <div className="p-4 border-b border-[#4A111A]/20 dark:border-[#4A111A]/50 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <History className="w-4 h-4 text-[#4A111A]/80" />
            <h3 className="text-sm font-bold text-[#0B090A] dark:text-[#FFF0DC] font-mono">
              Audit Run Archives
            </h3>
          </div>
          <span className="text-xs text-[#4A111A]/75 dark:text-[#FFF0DC]/70 font-mono">
            {historyItems.length} record(s) archived
          </span>
        </div>

        {historyItems.length === 0 ? (
          <div className="p-12 text-center space-y-2">
            <Clock className="w-8 h-8 text-[#4A111A]/60 mx-auto" />
            <p className="text-xs text-[#4A111A]/75 dark:text-[#FFF0DC]/70 font-mono">
              No historical audit sessions recorded yet. Runs are archived on execution of{' '}
              <code className="font-mono bg-[#FFF0DC] dark:bg-[#171416] px-1.5 py-0.5 rounded">npm run audit:ui</code>.
            </p>
          </div>
        ) : (
          <TableScrollContainer ariaLabel="Audit Run Archives table">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#4A111A]/20 dark:border-[#4A111A]/50 bg-[#FFF0DC] dark:bg-[#171416] text-[11px] font-mono font-semibold text-[#4A111A] dark:text-[#FFF0DC] uppercase tracking-wider">
                  <th className="py-3 px-4">Session Timestamp</th>
                  <th className="py-3 px-4">Artifact / Filename</th>
                  <th className="py-3 px-4">Duration</th>
                  <th className="py-3 px-4">Checks Passed / Failed</th>
                  <th className="py-3 px-4">Deduplicated Issues</th>
                  <th className="py-3 px-4">Severity Breakdown</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#4A111A]/15 dark:divide-[#4A111A]/40 text-xs font-mono">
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
                      className="hover:bg-[#FFF0DC]/50 dark:hover:bg-[#0B090A]/30 transition-colors"
                    >
                      {/* Timestamp */}
                      <td className="py-3 px-4 whitespace-nowrap font-medium text-[#0B090A] dark:text-[#FFF0DC] flex items-center gap-2">
                        <Calendar className="w-3.5 h-3.5 text-[#4A111A]/60" />
                        <span>{dateStr}</span>
                      </td>

                      {/* Filename */}
                      <td className="py-3 px-4 font-mono text-[11px] text-[#4A111A]/80 dark:text-[#FFF0DC]/70">
                        {item.file_name}
                      </td>

                      {/* Duration */}
                      <td className="py-3 px-4 font-mono text-[#171416] dark:text-[#FFF0DC]/70">
                        {durationSec}
                      </td>

                      {/* Checks Passed / Failed */}
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-1.5 font-mono text-[11px]">
                          <span className="text-[#4A111A] dark:text-[#FFF0DC] font-semibold">
                            {item.total_passed} pass
                          </span>
                          <span className="text-[#4A111A]/60 dark:text-[#FFF0DC]/50">•</span>
                          <span className={cn(item.total_failed > 0 ? 'text-[#790B13] font-semibold' : 'text-[#4A111A]/60')}>
                            {item.total_failed} fail
                          </span>
                        </div>
                      </td>

                      {/* Issues */}
                      <td className="py-3 px-4 font-mono">
                        <span className="font-semibold text-[#0B090A] dark:text-[#FFF0DC]">
                          {item.deduplicated_issues || item.total_issues || 0}
                        </span>
                        <span className="text-[#4A111A]/60 text-[10px] ml-1">issues</span>
                      </td>

                      {/* Severity Breakdown */}
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-1.5">
                          {sev.CRITICAL ? (
                            <span className="px-1.5 py-0.2 rounded text-[10px] font-mono font-semibold bg-[#790B13]/10 text-[#790B13] dark:text-[#FFF0DC]">
                              {sev.CRITICAL}C
                            </span>
                          ) : null}
                          {sev.HIGH ? (
                            <span className="px-1.5 py-0.2 rounded text-[10px] font-mono font-semibold bg-[#4A111A]/10 text-[#4A111A] dark:text-[#FFF0DC]">
                              {sev.HIGH}H
                            </span>
                          ) : null}
                          {sev.MEDIUM ? (
                            <span className="px-1.5 py-0.2 rounded text-[10px] font-mono font-semibold bg-[#4A111A]/10 text-[#4A111A] dark:text-[#FFF0DC]">
                              {sev.MEDIUM}M
                            </span>
                          ) : null}
                          {sev.LOW ? (
                            <span className="px-1.5 py-0.2 rounded text-[10px] font-mono font-semibold bg-[#4A111A]/10 text-[#4A111A] dark:text-[#FFF0DC]">
                              {sev.LOW}L
                            </span>
                          ) : null}
                          {!sev.CRITICAL && !sev.HIGH && !sev.MEDIUM && !sev.LOW && (
                            <span className="text-[#4A111A]/60 text-[10px]">None</span>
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
