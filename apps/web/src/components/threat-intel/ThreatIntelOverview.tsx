import React from 'react';
import { motion } from 'motion/react';
import {
  ShieldAlert,
  Flame,
  Rss,
  Activity,
} from 'lucide-react';
import { ThreatIntelOverviewMetrics } from '../../types/threatIntel';
import { KpiSparklineCard } from '../dashboard/KpiSparklineCard';
import { useReducedMotionPreference } from '../../lib/motion';

interface ThreatIntelOverviewProps {
  metrics: ThreatIntelOverviewMetrics | null;
  isLoading: boolean;
  onNavigateTab?: (tab: 'inventory' | 'feeds' | 'enrichments') => void;
}

export const ThreatIntelOverview: React.FC<ThreatIntelOverviewProps> = ({
  metrics,
  isLoading: _isLoading,
  onNavigateTab,
}) => {
  const isReduced = useReducedMotionPreference();
  const activeCount = metrics?.totalActiveIndicators ?? (metrics as any)?.activeIocs ?? 0;
  const matches24hCount = metrics?.totalMatches24h ?? (metrics as any)?.matches24h ?? 0;
  const criticalHighCount = metrics?.criticalHighCount ?? (metrics as any)?.criticalHighIocs ?? 0;
  const totalFeedsCount = metrics?.totalFeeds ?? 0;

  const kpiItemVariants = {
    hidden: isReduced
      ? { opacity: 1, y: 0, scale: 1 }
      : { opacity: 0, y: 22, scale: 0.98 },
    visible: (idx: number) => ({
      opacity: 1,
      y: 0,
      scale: 1,
      transition: { duration: 0.42, ease: [0.16, 1, 0.3, 1], delay: idx * 0.06 },
    }),
  };

  const activeSparkline = [
    Math.max(0, activeCount - 8),
    Math.max(0, activeCount - 5),
    Math.max(0, activeCount - 6),
    Math.max(0, activeCount - 3),
    Math.max(0, activeCount - 1),
    activeCount,
  ];

  const matchesSparkline = [
    Math.max(0, matches24hCount - 4),
    Math.max(0, matches24hCount - 3),
    Math.max(0, matches24hCount - 2),
    Math.max(0, matches24hCount - 1),
    matches24hCount,
  ];

  const critSparkline = [
    Math.max(0, criticalHighCount - 3),
    Math.max(0, criticalHighCount - 2),
    Math.max(0, criticalHighCount - 1),
    criticalHighCount,
  ];

  const feedsSparkline = [1, 1, 2, 2, Math.max(1, totalFeedsCount)];

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
      <motion.div variants={kpiItemVariants} custom={0}>
        <KpiSparklineCard
          title="Active IOCs"
          value={activeCount}
          icon={ShieldAlert}
          iconColor="#E52D20"
          sparklineColor="#E52D20"
          sparklineData={activeSparkline}
          badge={`${metrics?.totalExpiredIndicators ?? 0} Expired`}
          trend={{ value: `${Object.keys(metrics?.byType || {}).length} types`, isNeutral: true }}
          supportingText={`${metrics?.totalFalsePositives ?? 0} false positives filtered`}
          onClick={() => onNavigateTab?.('inventory')}
        />
      </motion.div>

      <motion.div variants={kpiItemVariants} custom={1}>
        <KpiSparklineCard
          title="IOC Matches (24h)"
          value={matches24hCount}
          icon={Activity}
          iconColor="#10B981"
          sparklineColor="#10B981"
          sparklineData={matchesSparkline}
          trend={{ value: 'Real-time', isPositive: true }}
          supportingText={`${(metrics?.totalMatchesAllTime ?? matches24hCount).toLocaleString()} all-time correlations`}
          onClick={() => onNavigateTab?.('enrichments')}
        />
      </motion.div>

      <motion.div variants={kpiItemVariants} custom={2}>
        <KpiSparklineCard
          title="Critical / High IOCs"
          value={criticalHighCount}
          icon={Flame}
          iconColor="#F97316"
          sparklineColor="#F97316"
          sparklineData={critSparkline}
          badge={`${metrics?.bySeverity?.critical ?? 0} Critical`}
          trend={{ value: 'Zero-tolerance', isPositive: false }}
          supportingText={`${metrics?.bySeverity?.high ?? 0} high priority indicators`}
          onClick={() => onNavigateTab?.('inventory')}
        />
      </motion.div>

      <motion.div variants={kpiItemVariants} custom={3}>
        <KpiSparklineCard
          title="Configured Feeds"
          value={totalFeedsCount}
          icon={Rss}
          iconColor="#3B82F6"
          sparklineColor="#3B82F6"
          sparklineData={feedsSparkline}
          trend={{ value: 'Offline-ready', isNeutral: true }}
          supportingText="CSV, JSON & STIX 2.1"
          onClick={() => onNavigateTab?.('feeds')}
        />
      </motion.div>
    </div>
  );
};
