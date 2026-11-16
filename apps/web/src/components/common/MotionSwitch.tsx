import React from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { cn } from '../../lib/utils';

export interface MotionSwitchProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
  size?: 'sm' | 'md' | 'lg';
  id?: string;
  className?: string;
  ariaLabel?: string;
  variant?: 'primary' | 'crimson' | 'emerald' | 'amber';
}

const TRACK_SIZES = {
  sm: 'w-8 h-4.5 p-0.5',
  md: 'w-11 h-6 p-0.5',
  lg: 'w-14 h-7.5 p-1',
};

const KNOB_SIZES = {
  sm: 'h-3.5 w-3.5',
  md: 'h-5 w-5',
  lg: 'h-5.5 w-5.5',
};

const VARIANT_ACTIVE_COLORS = {
  primary: 'bg-primary dark:bg-primary shadow-xs',
  crimson: 'bg-[#E52D20] dark:bg-[#F04444] shadow-xs',
  emerald: 'bg-emerald-600 dark:bg-emerald-500 shadow-xs',
  amber: 'bg-amber-600 dark:bg-amber-500 shadow-xs',
};

export const MotionSwitch: React.FC<MotionSwitchProps> = ({
  checked,
  onChange,
  disabled = false,
  size = 'md',
  id,
  className,
  ariaLabel,
  variant = 'crimson',
}) => {
  const isReduced = useReducedMotion();

  const handleToggle = () => {
    if (!disabled) {
      onChange(!checked);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (disabled) return;
    if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault();
      onChange(!checked);
    }
  };

  return (
    <motion.button
      type="button"
      role="switch"
      id={id}
      aria-checked={checked}
      aria-label={ariaLabel}
      disabled={disabled}
      whileHover={disabled ? undefined : { scale: isReduced ? 1 : 1.04 }}
      whileTap={disabled ? undefined : { scale: isReduced ? 1 : 0.92 }}
      onClick={handleToggle}
      onKeyDown={handleKeyDown}
      className={cn(
        'group relative flex items-center rounded-full transition-colors duration-200 outline-none select-none cursor-pointer overflow-hidden',
        TRACK_SIZES[size],
        checked
          ? VARIANT_ACTIVE_COLORS[variant]
          : 'bg-slate-200 dark:bg-zinc-800 border border-slate-300 dark:border-zinc-700',
        disabled && 'opacity-50 cursor-not-allowed pointer-events-none',
        'focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-background',
        className
      )}
    >
      {/* Sliding light sweep effect on hover matching SOC Dashboard */}
      <span className="absolute inset-0 w-full h-full bg-gradient-to-r from-transparent via-white/25 to-transparent -translate-x-full group-hover:translate-x-full transition-transform duration-700 pointer-events-none" />

      {/* Spring-animated Toggle Knob */}
      <motion.div
        layout
        transition={
          isReduced
            ? { duration: 0.05 }
            : { type: 'spring', stiffness: 500, damping: 30 }
        }
        className={cn(
          'rounded-full bg-white shadow-md relative z-10',
          KNOB_SIZES[size],
          checked ? 'ml-auto' : 'mr-auto'
        )}
      />
    </motion.button>
  );
};
