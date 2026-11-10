import React from 'react';
import { useReducedMotionPreference } from '../../lib/motion';

export interface LivePulseProps {
  color?: 'emerald' | 'red' | 'amber' | 'blue' | 'indigo' | 'purple';
  size?: 'xs' | 'sm' | 'md';
  className?: string;
  label?: string;
}

const COLOR_MAP = {
  emerald: {
    dot: 'bg-emerald-500',
    ring: 'bg-emerald-500/30',
  },
  red: {
    dot: 'bg-red-500',
    ring: 'bg-red-500/30',
  },
  amber: {
    dot: 'bg-amber-500',
    ring: 'bg-amber-500/30',
  },
  blue: {
    dot: 'bg-blue-500',
    ring: 'bg-blue-500/30',
  },
  indigo: {
    dot: 'bg-indigo-500',
    ring: 'bg-indigo-500/30',
  },
  purple: {
    dot: 'bg-violet-500',
    ring: 'bg-violet-500/30',
  },
};

const SIZE_MAP = {
  xs: {
    dot: 'h-1.5 w-1.5',
    ring: 'h-3.5 w-3.5',
  },
  sm: {
    dot: 'h-2 w-2',
    ring: 'h-4 w-4',
  },
  md: {
    dot: 'h-2.5 w-2.5',
    ring: 'h-5 w-5',
  },
};

export const LivePulse: React.FC<LivePulseProps> = ({
  color = 'emerald',
  size = 'sm',
  className = '',
  label,
}) => {
  const isReduced = useReducedMotionPreference();
  const colorStyles = COLOR_MAP[color] || COLOR_MAP.emerald;
  const sizeStyles = SIZE_MAP[size] || SIZE_MAP.sm;

  return (
    <span className={`relative inline-flex items-center justify-center shrink-0 ${className}`}>
      {!isReduced && (
        <span
          className={`absolute rounded-full animate-ping opacity-75 ${colorStyles.ring} ${sizeStyles.ring}`}
          style={{ animationDuration: '2.5s' }}
          aria-hidden="true"
        />
      )}
      <span
        className={`relative inline-block rounded-full ${colorStyles.dot} ${sizeStyles.dot}`}
      />
      {label && <span className="sr-only">{label}</span>}
    </span>
  );
};
