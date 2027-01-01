import React from 'react';
import { motion } from 'motion/react';
import { useReducedMotionPreference } from '../../lib/motion';

export interface LivePulseProps {
  color?: 'emerald' | 'red' | 'amber' | 'blue' | 'indigo' | 'purple';
  size?: 'xs' | 'sm' | 'md';
  className?: string;
  label?: string;
}

const COLOR_MAP = {
  emerald: {
    dot: 'bg-emerald-600 dark:bg-[#2BD48D]',
    ring: 'bg-emerald-500/30 dark:bg-[#2BD48D]/30',
  },
  red: {
    dot: 'bg-[#790B13] dark:bg-[#F2455A]',
    ring: 'bg-[#790B13]/30 dark:bg-[#F2455A]/30',
  },
  amber: {
    dot: 'bg-amber-600 dark:bg-[#F5B73B]',
    ring: 'bg-amber-500/30 dark:bg-[#F5B73B]/30',
  },
  blue: {
    dot: 'bg-sky-600 dark:bg-[#38BDF8]',
    ring: 'bg-sky-500/30 dark:bg-[#38BDF8]/30',
  },
  indigo: {
    dot: 'bg-indigo-600 dark:bg-indigo-400',
    ring: 'bg-indigo-500/30 dark:bg-indigo-400/30',
  },
  purple: {
    dot: 'bg-violet-600 dark:bg-violet-400',
    ring: 'bg-violet-500/30 dark:bg-violet-400/30',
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
        <motion.span
          aria-hidden="true"
          animate={{ scale: [1, 1.85, 1], opacity: [0.55, 0, 0.55] }}
          transition={{ duration: 2.2, repeat: Infinity, ease: 'easeInOut' }}
          className={`absolute rounded-full pointer-events-none ${colorStyles.ring} ${sizeStyles.ring}`}
        />
      )}
      <span
        className={`relative inline-block rounded-full ${colorStyles.dot} ${sizeStyles.dot}`}
      />
      {label && <span className="sr-only">{label}</span>}
    </span>
  );
};
