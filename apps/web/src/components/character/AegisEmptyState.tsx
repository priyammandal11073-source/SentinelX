import React from 'react';
import { motion } from 'motion/react';
import { ShieldCheck, ArrowRight } from 'lucide-react';
import { AegisCharacter } from './AegisCharacter';

export interface AegisEmptyStateProps {
  title?: string;
  description?: string;
  action?: {
    label: string;
    onClick: () => void;
  };
  badge?: string;
  theme?: 'dark' | 'light';
  className?: string;
}

export const AegisEmptyState: React.FC<AegisEmptyStateProps> = ({
  title = 'Perimeter Secure — No Active Threats',
  description = 'AEGIS Digital Guardian is actively monitoring telemetry streams. All host nodes report nominal security baseline.',
  action,
  badge = 'AEGIS // STANDBY SURVEILLANCE',
  theme = 'dark',
  className = '',
}) => {
  return (
    <div
      className={`rounded-2xl border border-white/[0.08] bg-white/[0.02] dark:bg-[#0D111A]/60 backdrop-blur-xl p-8 sm:p-10 text-center max-w-lg mx-auto flex flex-col items-center justify-center select-none ${className}`}
    >
      {/* AEGIS Graphic Container */}
      <div className="relative w-40 h-44 mb-3 flex items-center justify-center">
        {/* Subtle Ambient Red Glow */}
        <div
          className="absolute w-36 h-36 rounded-full bg-[#F43F5E]/15 blur-2xl pointer-events-none"
          aria-hidden="true"
        />
        <AegisCharacter variant="compact" theme={theme} showRings={true} showTelemetry={false} />
      </div>

      {/* Security Status Tag */}
      <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#10B981]/10 text-[#10B981] border border-[#10B981]/20 text-[10px] font-mono font-semibold tracking-wider mb-2">
        <ShieldCheck className="h-3.5 w-3.5" />
        <span>{badge}</span>
      </div>

      {/* Title */}
      <h3 className="text-base sm:text-lg font-bold tracking-tight text-[#121418] dark:text-[#FFFFFF] mb-1.5">
        {title}
      </h3>

      {/* Description */}
      <p className="text-xs font-mono text-[#646C7B] dark:text-[#9CA3AF] max-w-sm mb-5 leading-relaxed">
        {description}
      </p>

      {/* Optional Action Button */}
      {action && (
        <motion.button
          whileHover={{ scale: 1.03, y: -1 }}
          whileTap={{ scale: 0.97, y: 1 }}
          onClick={action.onClick}
          className="group relative overflow-hidden h-9 px-4 rounded-xl bg-gradient-to-r from-[#F43F5E] to-red-600 hover:from-rose-600 hover:to-red-700 text-white text-xs font-mono font-semibold transition-all shadow-[0_0_16px_rgba(244,63,94,0.3)] flex items-center gap-2 cursor-pointer"
        >
          <span className="absolute inset-0 w-full h-full bg-gradient-to-r from-transparent via-white/20 to-transparent -translate-x-full group-hover:translate-x-full transition-transform duration-700 pointer-events-none" />
          <span className="relative z-10">{action.label}</span>
          <ArrowRight className="h-3.5 w-3.5 relative z-10 transition-transform group-hover:translate-x-0.5" />
        </motion.button>
      )}
    </div>
  );
};
