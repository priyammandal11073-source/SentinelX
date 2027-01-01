import React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Check } from '../icons';
import { EASING, useReducedMotionPreference } from '../../lib/motion';
import { cn } from '../../lib/utils';

export interface MotionCheckboxProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
  id?: string;
  label?: React.ReactNode;
  ariaLabel?: string;
  className?: string;
  boxClassName?: string;
}

/**
 * MotionCheckbox — Accessible native checkbox with GPU-composited check-mark
 * entrance/exit, clear focus-visible ring, and reduced-motion support.
 */
export const MotionCheckbox: React.FC<MotionCheckboxProps> = ({
  checked,
  onChange,
  disabled = false,
  id,
  label,
  ariaLabel,
  className,
  boxClassName,
}) => {
  const isReduced = useReducedMotionPreference();

  return (
    <label
      htmlFor={id}
      className={cn(
        'inline-flex items-center gap-2 select-none',
        disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer',
        className
      )}
    >
      <span className="relative inline-flex items-center justify-center shrink-0">
        <input
          id={id}
          type="checkbox"
          checked={checked}
          disabled={disabled}
          onChange={(e) => onChange(e.target.checked)}
          aria-label={ariaLabel}
          className="peer sr-only"
        />
        <span
          aria-hidden="true"
          className={cn(
            'h-4 w-4 rounded-[4px] border flex items-center justify-center transition-[background-color,border-color,box-shadow] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)]',
            'peer-focus-visible:ring-2 peer-focus-visible:ring-[#790B13] dark:peer-focus-visible:ring-[#FFF0DC] peer-focus-visible:ring-offset-2 peer-focus-visible:ring-offset-background',
            checked
              ? 'bg-[#790B13] border-[#790B13] text-[#FFF0DC] dark:bg-[#FFF0DC] dark:border-[#FFF0DC] dark:text-[#0B090A]'
              : 'bg-[var(--field)] border-[var(--line-strong)] hover:border-[#790B13]/60 dark:hover:border-[#FFF0DC]/45',
            boxClassName
          )}
        >
          <AnimatePresence initial={false}>
            {checked && (
              <motion.span
                key="checked"
                initial={isReduced ? { opacity: 0 } : { opacity: 0, scale: 0.85 }}
                animate={isReduced ? { opacity: 1 } : { opacity: 1, scale: 1 }}
                exit={isReduced ? { opacity: 0 } : { opacity: 0, scale: 0.85 }}
                transition={{ duration: 0.14, ease: EASING.enter }}
                className="inline-flex items-center justify-center"
              >
                <Check className="h-3 w-3" strokeWidth={2.25} />
              </motion.span>
            )}
          </AnimatePresence>
        </span>
      </span>
      {label !== undefined && <span>{label}</span>}
    </label>
  );
};
