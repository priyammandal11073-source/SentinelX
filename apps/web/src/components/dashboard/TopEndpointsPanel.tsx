import React from 'react';
import { Server, ArrowRight } from '../icons';
import { AffectedEndpointStat } from '../../types/dashboard';
import { cn } from '../../lib/utils';

interface TopEndpointsPanelProps {
  endpoints: AffectedEndpointStat[];
  onNavigateEndpoints?: (hostname?: string) => void;
  className?: string;
}

export const TopEndpointsPanel: React.FC<TopEndpointsPanelProps> = ({
  endpoints,
  onNavigateEndpoints,
  className,
}) => {
  const items: AffectedEndpointStat[] = endpoints;

  return (
    <div className={cn('soc-card flex flex-col justify-between h-full space-y-4', className)}>
      {/* Header Row */}
      <div className="flex items-start justify-between gap-3 pb-1">
        <div className="min-w-0">
          <h3 className="text-[15px] sm:text-base font-semibold text-foreground tracking-tight">
            Top Affected Endpoints
          </h3>
          <p className="text-xs text-muted-foreground mt-0.5">
            Ranked by alert volume and critical threat severity
          </p>
        </div>

        {onNavigateEndpoints && (
          <button
            type="button"
            onClick={() => onNavigateEndpoints()}
            className="h-7 px-3 rounded-lg bg-[var(--card-subtle)] hover:bg-[var(--card-elevated)] text-xs font-medium text-foreground flex items-center gap-1.5 transition-colors duration-150 shrink-0 cursor-pointer"
          >
            <span>View All</span>
            <ArrowRight className="h-3.5 w-3.5 text-muted-foreground" strokeWidth={1.75} />
          </button>
        )}
      </div>

      {/* Crisp Sample 1 Structured Table */}
      <div className="flex-1 overflow-x-auto">
        {items.length === 0 ? (
          <div className="py-10 text-center space-y-1">
            <Server className="w-6 h-6 text-muted-foreground/60 mx-auto" strokeWidth={1.75} />
            <p className="text-xs font-medium text-foreground">No endpoint alert activity</p>
            <p className="text-[11px] text-muted-foreground">
              Endpoints with active detections will rank here automatically.
            </p>
          </div>
        ) : (
          <table className="w-full text-left border-collapse table-fixed">
            <thead>
              <tr className="text-[11px] font-medium text-muted-foreground">
                <th className="pb-2.5 pr-2 font-medium w-[44%] xl:w-[34%]">Endpoint</th>
                <th className="pb-2.5 px-2 font-medium hidden xl:table-cell w-[32%]">Latest Alert</th>
                <th className="pb-2.5 px-2 font-medium text-right w-[18%] xl:w-[14%]">Alerts</th>
                <th className="pb-2.5 pl-2 font-medium text-right w-[38%] xl:w-[20%]">Severity</th>
              </tr>
            </thead>
            <tbody>
              {items.slice(0, 6).map((ep, idx) => {
                const hasCritical = ep.critical_count > 0;
                const hasHigh = ep.high_count > 0;
                const badgeClass = hasCritical
                  ? 'bg-[#790B13] text-[#FFF0DC]'
                  : hasHigh
                    ? 'bg-[#4A111A] text-[#FFF0DC]'
                    : 'bg-[#2B090E] text-[#FFF0DC]/90';
                const badgeLabel = hasCritical ? 'CRITICAL' : hasHigh ? 'HIGH' : 'MEDIUM';

                return (
                  <tr
                    key={ep.hostname + idx}
                    onClick={() => onNavigateEndpoints?.(ep.hostname)}
                    className="cursor-pointer group transition-colors duration-150"
                  >
                    <td
                      className="py-2.5 pr-2 font-mono text-xs font-medium text-foreground truncate"
                      title={ep.hostname}
                    >
                      {ep.hostname}
                    </td>
                    <td
                      className="py-2.5 px-2 text-xs text-muted-foreground truncate hidden xl:table-cell"
                      title={ep.latest_title || 'Monitored Endpoint'}
                    >
                      {ep.latest_title || 'Monitored Endpoint'}
                    </td>
                    <td className="py-2.5 px-2 text-xs font-mono font-semibold text-foreground text-right tabular-nums">
                      {ep.total_alerts}
                    </td>
                    <td className="py-2.5 pl-2 text-right whitespace-nowrap">
                      <span
                        className={cn(
                          'inline-flex items-center justify-center min-w-[64px] px-2 py-0.5 rounded text-[10px] font-mono font-semibold tracking-wider uppercase',
                          badgeClass
                        )}
                      >
                        {badgeLabel}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
};
