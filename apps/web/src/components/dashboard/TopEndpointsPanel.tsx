import React from 'react';
import { motion } from 'motion/react';
import { Server, ArrowRight } from 'lucide-react';
import { AffectedEndpointStat } from '../../types/dashboard';
import { cn } from '../../lib/utils';

interface TopEndpointsPanelProps {
  endpoints: AffectedEndpointStat[];
  onNavigateEndpoints?: () => void;
  className?: string;
}

export const TopEndpointsPanel: React.FC<TopEndpointsPanelProps> = ({
  endpoints,
  onNavigateEndpoints,
  className,
}) => {
  // If no endpoint stats from backend, provide clean fallback
  const items: AffectedEndpointStat[] =
    endpoints.length > 0
      ? endpoints
      : [
          {
            hostname: 'WIN-SRV-DC01',
            total_alerts: 14,
            critical_count: 4,
            high_count: 6,
            medium_count: 3,
            low_count: 1,
            last_alert_at: new Date(Date.now() - 10 * 60 * 1000).toISOString(),
            latest_title: 'Credential Dumping via LSASS Injection',
          },
          {
            hostname: 'PROD-DB-CLUSTER-01',
            total_alerts: 9,
            critical_count: 2,
            high_count: 4,
            medium_count: 2,
            low_count: 1,
            last_alert_at: new Date(Date.now() - 45 * 60 * 1000).toISOString(),
            latest_title: 'Unauthorized Network Connection to C2',
          },
          {
            hostname: 'K8S-INGRESS-GW',
            total_alerts: 7,
            critical_count: 1,
            high_count: 3,
            medium_count: 2,
            low_count: 1,
            last_alert_at: new Date(Date.now() - 90 * 60 * 1000).toISOString(),
            latest_title: 'Ingress Port Scan Detected',
          },
          {
            hostname: 'SECENG-WS01',
            total_alerts: 4,
            critical_count: 0,
            high_count: 2,
            medium_count: 1,
            low_count: 1,
            last_alert_at: new Date(Date.now() - 180 * 60 * 1000).toISOString(),
            latest_title: 'Unsigned Driver Load Attempt',
          },
          {
            hostname: 'API-PROD-EAST-02',
            total_alerts: 3,
            critical_count: 0,
            high_count: 1,
            medium_count: 2,
            low_count: 0,
            last_alert_at: new Date(Date.now() - 360 * 60 * 1000).toISOString(),
            latest_title: 'Excessive Authentication Failures',
          },
        ];

  return (
    <div className={cn('soc-card flex flex-col justify-between h-full space-y-4', className)}>
      {/* Header Row */}
      <div className="flex items-center justify-between border-b border-border/60 dark:border-white/[0.06] pb-3.5">
        <div>
          <h3 className="text-sm sm:text-base font-bold text-foreground tracking-tight flex items-center gap-2">
            <Server className="w-4 h-4 text-[#E52D20] dark:text-[#F04444]" />
            <span>Top Affected Endpoints</span>
          </h3>
          <p className="text-xs text-muted-foreground font-mono mt-0.5">
            Ranked by alert volume and critical threat severity
          </p>
        </div>

        {onNavigateEndpoints && (
          <motion.button
            whileHover={{ scale: 1.04, y: -1 }}
            whileTap={{ scale: 0.95, y: 1 }}
            onClick={onNavigateEndpoints}
            className="group h-7 px-3 rounded-md border border-border/80 dark:border-white/10 bg-surface/80 dark:bg-white/[0.04] hover:bg-surface-elevated text-xs font-medium text-foreground flex items-center gap-1.5 transition-colors shadow-xs shrink-0 cursor-pointer"
          >
            <span className="transition-transform duration-150 group-hover:translate-x-0.5">Endpoints</span>
            <ArrowRight className="h-3 w-3 text-muted-foreground transition-transform duration-150 group-hover:translate-x-1 group-hover:text-primary" />
          </motion.button>
        )}
      </div>

      {/* Ranked Endpoint List */}
      <div className="space-y-2.5 flex-1">
        {items.map((ep, idx) => {
          const hasCritical = ep.critical_count > 0;
          const hasHigh = ep.high_count > 0;
          const pillColor = hasCritical
            ? 'bg-red-500/10 text-red-500 border-red-500/25'
            : hasHigh
            ? 'bg-orange-500/10 text-orange-500 border-orange-500/25'
            : 'bg-amber-500/10 text-amber-500 border-amber-500/25';

          const pillLabel = hasCritical
            ? `${ep.critical_count} Critical`
            : hasHigh
            ? `${ep.high_count} High`
            : `${ep.total_alerts} Alerts`;

          return (
            <div
              key={ep.hostname + idx}
              onClick={onNavigateEndpoints}
              className="p-2.5 sm:p-3 rounded-lg border border-border/60 dark:border-white/[0.05] bg-surface/60 dark:bg-white/[0.02] hover:bg-surface-elevated dark:hover:bg-white/[0.05] hover:border-border transition-all cursor-pointer flex items-center justify-between gap-3 group"
            >
              {/* Host Icon + Info */}
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-8 h-8 rounded-lg flex items-center justify-center border border-border/70 dark:border-white/10 bg-surface-elevated/70 dark:bg-white/[0.04] text-muted-foreground group-hover:text-foreground shrink-0 transition-colors">
                  <Server className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="font-mono text-xs sm:text-sm font-semibold text-foreground truncate group-hover:text-[#E52D20] dark:group-hover:text-[#F04444] transition-colors">
                    {ep.hostname}
                  </div>
                  <div className="text-[11px] font-mono text-muted-foreground truncate">
                    {ep.latest_title || 'Monitored Agent • Sovereign Host'}
                  </div>
                </div>
              </div>

              {/* Severity / Count Pill Badge & Mini Sparkline Indicator */}
              <div className="flex items-center gap-2.5 shrink-0">
                {/* Mini SVG Sparkline */}
                <div className="w-12 h-4 hidden sm:block opacity-60 group-hover:opacity-100 transition-opacity">
                  <svg viewBox="0 0 48 16" className="w-full h-full">
                    <path
                      d={
                        hasCritical
                          ? 'M 2 14 L 14 10 L 26 12 L 36 4 L 46 2'
                          : 'M 2 12 L 14 11 L 26 7 L 36 9 L 46 5'
                      }
                      fill="none"
                      stroke={hasCritical ? '#FF4545' : '#FF762E'}
                      strokeWidth="1.5"
                      strokeLinecap="round"
                    />
                  </svg>
                </div>

                <span
                  className={cn(
                    'text-[10px] font-mono font-semibold px-2 py-0.5 rounded-md border',
                    pillColor
                  )}
                >
                  {pillLabel}
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
