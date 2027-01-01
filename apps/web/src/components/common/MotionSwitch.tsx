import React from 'react';
import { motion } from 'motion/react';
import { Loader2 } from '../icons';
import { EASING, useReducedMotionPreference } from '../../lib/motion';
import { cn } from '../../lib/utils';

export interface MotionSwitchProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
  isLoading?: boolean;
  size?: 'sm' | 'md' | 'lg';
  id?: string;
  className?: string;
  ariaLabel?: string;
  variant?: 'primary' | 'crimson' | 'emerald' | 'amber';
}

const TRACK_SIZES = {
  sm: 'w-8 h-4.5 p-0.5',
  md: 'w-10 h-5.5 p-0.5',
  lg: 'w-12 h-6.5 p-0.5',
};

const KNOB_SIZES = {
  sm: 'h-3.5 w-3.5',
  md: 'h-4.5 w-4.5',
  lg: 'h-5.5 w-5.5',
};

const KNOB_TRAVEL_PX = {
  sm: 12,
  md: 16,
  lg: 20,
} as const;

const VARIANT_ACTIVE_COLORS = {
  primary: 'bg-primary border-transparent',
  crimson: 'bg-primary border-transparent',
  emerald: 'bg-status-online border-transparent',
  amber: 'bg-severity-medium border-transparent',
};

export const MotionSwitch: React.FC<MotionSwitchProps> = ({
  checked,
  onChange,
  disabled = false,
  isLoading = false,
  size = 'md',
  id,
  className,
  ariaLabel,
  variant = 'primary',
}) => {
  const isReduced = useReducedMotionPreference();
  const isBlocked = disabled || isLoading;

  const handleToggle = () => {
    if (!isBlocked) {
      onChange(!checked);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (isBlocked) return;
    if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault();
      onChange(!checked);
    }
  };

  return (
    <button
      type="button"
      role="switch"
      id={id}
      aria-checked={checked}
      aria-busy={isLoading || undefined}
      aria-label={ariaLabel}
      disabled={isBlocked}
      onClick={handleToggle}
      onKeyDown={handleKeyDown}
      className={cn(
        'relative inline-flex items-center rounded-full border outline-none select-none cursor-pointer',
        'transition-[background-color,border-color,box-shadow] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)]',
        TRACK_SIZES[size],
        checked
          ? VARIANT_ACTIVE_COLORS[variant]
          : 'bg-surface-muted border-border',
        isBlocked && 'opacity-55 cursor-not-allowed pointer-events-none',
        'focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background',
        className
      )}
    >
      {/* GPU-composited circular toggle knob (zero layout thrashing) */}
      <motion.span
        initial={false}
        animate={{ x: checked ? KNOB_TRAVEL_PX[size] : 0 }}
        whileTap={isReduced || isBlocked ? undefined : { scale: 0.92 }}
        transition={
          isReduced
            ? { duration: 0.01, ease: EASING.enter }
            : { type: 'spring', stiffness: 520, damping: 32, mass: 0.6 }
        }
        className={cn(
          'rounded-full bg-[#FFF0DC] dark:bg-[#171416] shadow-xs relative z-10 inline-flex items-center justify-center',
          !checked && 'dark:bg-[#FFF0DC]',
          KNOB_SIZES[size]
        )}
      >
        {isLoading && (
          <Loader2
            className={cn(
              'animate-spin text-[#790B13] dark:text-[#0B090A]',
              size === 'sm' ? 'h-2.5 w-2.5' : 'h-3 w-3'
            )}
            strokeWidth={2.25}
          />
        )}
      </motion.span>
    </button>
  );
};
