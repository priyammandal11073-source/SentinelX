import React from 'react';
import { motion } from 'motion/react';
import { useReducedMotionPreference } from '../../lib/motion';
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
  md: 'w-10 h-5.5 p-0.5',
  lg: 'w-12 h-6.5 p-0.5',
};

const KNOB_SIZES = {
  sm: 'h-3.5 w-3.5',
  md: 'h-4.5 w-4.5',
  lg: 'h-5.5 w-5.5',
};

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
  size = 'md',
  id,
  className,
  ariaLabel,
  variant = 'primary',
}) => {
  const isReduced = useReducedMotionPreference();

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
    <button
      type="button"
      role="switch"
      id={id}
      aria-checked={checked}
      aria-label={ariaLabel}
      disabled={disabled}
      onClick={handleToggle}
      onKeyDown={handleKeyDown}
      className={cn(
        'relative inline-flex items-center rounded-full border transition-colors duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] outline-none select-none cursor-pointer',
        'active:scale-[0.97]',
        TRACK_SIZES[size],
        checked
          ? VARIANT_ACTIVE_COLORS[variant]
          : 'bg-surface-muted border-border',
        disabled && 'opacity-50 cursor-not-allowed pointer-events-none',
        'focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background',
        className
      )}
    >
      {/* Clean Circular Toggle Knob (Rule 6: preserve genuinely circular switch knobs) */}
      <motion.div
        layout={!isReduced}
        transition={{
          duration: isReduced ? 0.01 : 0.16,
          ease: [0.22, 1, 0.36, 1],
        }}
        className={cn(
          'rounded-full bg-white dark:bg-[#0B0D11] shadow-xs relative z-10',
          !checked && 'dark:bg-[#E7E9EF]',
          KNOB_SIZES[size],
          checked ? 'ml-auto' : 'mr-auto'
        )}
      />
    </button>
  );
};
