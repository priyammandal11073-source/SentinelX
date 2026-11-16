import React from 'react';
import { motion } from 'motion/react';
import { AegisCharacter } from './AegisCharacter';
import { useReducedMotionPreference } from '../../lib/motion';

export interface AegisLoaderProps {
  label?: string;
  sublabel?: string;
  size?: 'sm' | 'md' | 'lg';
  theme?: 'dark' | 'light';
  className?: string;
}

export const AegisLoader: React.FC<AegisLoaderProps> = ({
  label = 'AEGIS DIGITAL GUARDIAN',
  sublabel = 'Synchronizing cryptographic telemetry pipeline...',
  size = 'md',
  theme = 'dark',
  className = '',
}) => {
  const isReduced = useReducedMotionPreference();

  const sizeDimensions = {
    sm: 'w-24 h-28',
    md: 'w-36 h-40',
    lg: 'w-48 h-52',
  }[size];

  return (
    <div
      className={`flex flex-col items-center justify-center p-6 text-center select-none ${className}`}
      role="status"
      aria-live="polite"
    >
      {/* Container with ambient glow */}
      <div className="relative flex items-center justify-center">
        {/* Ambient Red Glow */}
        <div
          className="absolute w-28 h-28 rounded-full bg-[#F43F5E]/15 blur-2xl pointer-events-none"
          aria-hidden="true"
        />

        {/* Rotating Concentric Ring Accent */}
        {!isReduced ? (
          <motion.div
            animate={{ rotate: 360 }}
            transition={{ duration: 16, repeat: Infinity, ease: 'linear' }}
            className="absolute inset-0 -m-3 rounded-full border border-dashed border-[#F43F5E]/30 pointer-events-none"
          />
        ) : (
          <div className="absolute inset-0 -m-3 rounded-full border border-dashed border-[#F43F5E]/30 pointer-events-none" />
        )}

        {/* AEGIS Character Loader Graphic */}
        <div className={sizeDimensions}>
          <AegisCharacter variant="loader" theme={theme} showRings={false} showTelemetry={false} />
        </div>
      </div>

      {/* Text feedback */}
      <div className="mt-4 space-y-1">
        <div className="flex items-center justify-center gap-2">
          <span className="relative flex h-2 w-2">
            {!isReduced && (
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#10B981] opacity-75" />
            )}
            <span className="relative inline-flex rounded-full h-2 w-2 bg-[#10B981]" />
          </span>
          <span className="text-xs font-mono font-bold tracking-wider text-[#F43F5E]">
            {label}
          </span>
        </div>
        <p className="text-[11px] font-mono text-[#646C7B] dark:text-[#9CA3AF] max-w-xs">
          {sublabel}
        </p>
      </div>
    </div>
  );
};
