import React from 'react';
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
      {/* Container */}
      <div className="relative flex items-center justify-center">
        <div
          className={
            !isReduced
              ? 'absolute inset-0 -m-3 rounded-full border border-dashed border-[var(--line-strong)] animate-spin pointer-events-none'
              : 'absolute inset-0 -m-3 rounded-full border border-dashed border-[var(--line)] pointer-events-none'
          }
          style={!isReduced ? { animationDuration: '2s' } : undefined}
        />

        {/* AEGIS Character Loader Graphic */}
        <div className={sizeDimensions}>
          <AegisCharacter variant="loader" theme={theme} showRings={false} showTelemetry={false} />
        </div>
      </div>

      {/* Text feedback */}
      <div className="mt-4 space-y-1">
        <div className="flex items-center justify-center gap-2">
          <span className="inline-flex rounded-full h-2 w-2 bg-status-online" />
          <span className="text-xs font-mono font-semibold text-foreground">
            {label}
          </span>
        </div>
        <p className="text-xs font-mono text-muted-foreground max-w-xs">
          {sublabel}
        </p>
      </div>
    </div>
  );
};
