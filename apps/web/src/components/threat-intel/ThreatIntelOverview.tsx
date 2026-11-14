import React from 'react';
import {
  ShieldAlert,
  Flame,
  Rss,
  Activity,
} from 'lucide-react';
import { ThreatIntelOverviewMetrics } from '../../types/threatIntel';

interface ThreatIntelOverviewProps {
  metrics: ThreatIntelOverviewMetrics | null;
  isLoading: boolean;
}

export const ThreatIntelOverview: React.FC<ThreatIntelOverviewProps> = ({
  metrics,
  isLoading,
}) => {
  const activeCount = metrics?.totalActiveIndicators ?? (metrics as any)?.activeIocs ?? 0;
  const matches24hCount = metrics?.totalMatches24h ?? (metrics as any)?.matches24h ?? 0;
  const criticalHighCount = metrics?.criticalHighCount ?? (metrics as any)?.criticalHighIocs ?? 0;
  const totalFeedsCount = metrics?.totalFeeds ?? 0;

  const cards = [
    {
      title: 'Active IOCs',
      value: isLoading ? '...' : activeCount.toLocaleString(),
      subtext: `${metrics?.totalExpiredIndicators ?? 0} expired · ${metrics?.totalFalsePositives ?? 0} false pos`,
      icon: ShieldAlert,
      color: 'text-primary',
      borderColor: 'border-primary/20',
      bgColor: 'bg-primary/5',
      trend: `${Object.keys(metrics?.byType || {}).length} observable types`,
    },
    {
      title: 'IOC Matches (24h)',
      value: isLoading ? '...' : matches24hCount.toLocaleString(),
      subtext: `${(metrics?.totalMatchesAllTime ?? matches24hCount).toLocaleString()} all-time detections`,
      icon: Activity,
      color: 'text-emerald-500',
      borderColor: 'border-emerald-500/20',
      bgColor: 'bg-emerald-500/5',
      trend: 'Real-time telemetry scan',
    },
    {
      title: 'Critical / High Indicators',
      value: isLoading ? '...' : criticalHighCount.toLocaleString(),
      subtext: `${metrics?.bySeverity?.critical ?? 0} critical · ${metrics?.bySeverity?.high ?? 0} high priority`,
      icon: Flame,
      color: 'text-red-500',
      borderColor: 'border-red-500/20',
      bgColor: 'bg-red-500/5',
      trend: 'Zero-tolerance auto-alerting',
    },
    {
      title: 'Configured Feeds',
      value: isLoading ? '...' : totalFeedsCount.toLocaleString(),
      subtext: 'Offline-first CSV, JSON & STIX 2.1',
      icon: Rss,
      color: 'text-blue-500',
      borderColor: 'border-blue-500/20',
      bgColor: 'bg-blue-500/5',
      trend: 'Local ingestion ready',
    },
  ];

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      {cards.map((card, idx) => {
        const Icon = card.icon;
        return (
          <div
            key={idx}
            className={`relative overflow-hidden rounded-xl border ${card.borderColor} bg-card/60 backdrop-blur-md p-4 transition-all hover:shadow-md hover:border-primary/30`}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                {card.title}
              </span>
              <div className={`p-2 rounded-lg ${card.bgColor} ${card.color}`}>
                <Icon className="h-4 w-4" />
              </div>
            </div>

            <div className="mt-2.5">
              <div className="text-2xl font-bold font-mono tracking-tight text-foreground">
                {card.value}
              </div>
              <div className="text-[11px] text-muted-foreground mt-1 truncate">
                {card.subtext}
              </div>
            </div>

            <div className="mt-3 pt-2.5 border-t border-border/50 flex items-center justify-between text-[10px] text-muted-foreground font-mono">
              <span>{card.trend}</span>
            </div>
          </div>
        );
      })}
    </div>
  );
};
