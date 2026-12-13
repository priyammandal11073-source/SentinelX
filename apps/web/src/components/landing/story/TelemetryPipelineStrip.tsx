import React from 'react';
import { motion } from 'motion/react';
import { GlassPanel } from './GlassPanel';
import { INGESTION_PIPELINE_STEPS } from './storyboard';

export interface TelemetryPipelineStripProps {
  isReduced: boolean;
}

/**
 * TelemetryPipelineStrip — Restrained editorial overview of the real local
 * SentinelX ingestion pipeline shown inside the subterranean conduit beat.
 */
export const TelemetryPipelineStrip: React.FC<TelemetryPipelineStripProps> = ({
  isReduced,
}) => {
  return (
    <GlassPanel variant="burgundy" padded={false} className="w-full overflow-hidden p-2">
      <div className="px-4 py-2.5 flex items-center justify-between">
        <span className="text-[11px] font-mono tracking-[0.02em] text-[var(--sx-landing-taupe)]">
          Local telemetry pipeline
        </span>
        <span className="text-[11px] font-mono text-[var(--sx-landing-rose-ink)]">
          4 stages
        </span>
      </div>
      <div className="space-y-1">
        {INGESTION_PIPELINE_STEPS.map((stage, idx) => (
          <motion.div
            key={stage.step}
            initial={isReduced ? { opacity: 0 } : { opacity: 0, x: -10 }}
            whileInView={isReduced ? { opacity: 1 } : { opacity: 1, x: 0 }}
            viewport={{ once: false, amount: 0.3 }}
            transition={{
              duration: isReduced ? 0.16 : 0.48,
              delay: isReduced ? 0 : idx * 0.06,
              ease: [0.23, 1, 0.32, 1],
            }}
            className="flex items-start gap-4 rounded-xl px-4 py-3.5 bg-[#FFF0DC]/[0.02] hover:bg-[#FFF0DC]/[0.055] transition-colors duration-200"
          >
            <span className="mt-0.5 text-[11px] font-mono tabular-nums text-[var(--sx-landing-rose-ink)] shrink-0">
              {stage.step}
            </span>
            <div className="min-w-0 space-y-0.5">
              <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
                <h3 className="text-sm font-medium text-[var(--sx-landing-ivory)]">
                  {stage.title}
                </h3>
                <span className="text-[11px] font-mono text-[var(--sx-landing-taupe)]">
                  {stage.component}
                </span>
              </div>
              <p className="text-xs leading-relaxed text-[var(--sx-landing-ivory-soft)]/78">
                {stage.detail}
              </p>
            </div>
          </motion.div>
        ))}
      </div>
    </GlassPanel>
  );
};
