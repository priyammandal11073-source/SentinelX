import React, { useState, useRef, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { ChevronDown, Check } from 'lucide-react';
import { dropdownVariants, useReducedMotionPreference, getAccessibleVariants } from '../../lib/motion';
import { cn } from '../../lib/utils';

export interface SelectOption {
  value: string;
  label: string;
  badge?: React.ReactNode;
  icon?: React.ComponentType<{ className?: string }>;
}

export interface AnimatedSelectProps {
  value: string;
  onChange: (value: string) => void;
  options: SelectOption[];
  placeholder?: string;
  className?: string;
  menuClassName?: string;
  size?: 'sm' | 'md';
  align?: 'left' | 'right';
  disabled?: boolean;
  'aria-label'?: string;
}

export const AnimatedSelect: React.FC<AnimatedSelectProps> = ({
  value,
  onChange,
  options,
  placeholder = 'Select option...',
  className,
  menuClassName,
  size = 'sm',
  align = 'left',
  disabled = false,
  'aria-label': ariaLabel,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const isReduced = useReducedMotionPreference();
  const accessibleDropdown = getAccessibleVariants(dropdownVariants, isReduced);

  const selectedOption = options.find((opt) => opt.value === value);

  // Close on outside click
  useEffect(() => {
    if (!isOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  const handleSelect = useCallback(
    (optValue: string) => {
      onChange(optValue);
      setIsOpen(false);
    },
    [onChange]
  );

  return (
    <div ref={containerRef} className="relative inline-block text-left select-none">
      {/* Trigger Button */}
      <button
        type="button"
        disabled={disabled}
        onClick={() => setIsOpen((prev) => !prev)}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-label={ariaLabel || placeholder}
        className={cn(
          'relative flex items-center justify-between gap-2 rounded-lg border border-border bg-surface-elevated text-foreground font-medium',
          'transition-[transform,border-color,background-color] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)]',
          'hover:border-border/80 hover:bg-surface focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 active:scale-[0.97]',
          size === 'sm' ? 'h-8 px-2.5 text-xs' : 'h-9 px-3 text-sm',
          disabled && 'opacity-50 cursor-not-allowed',
          className
        )}
      >
        <span className="truncate flex items-center gap-1.5 min-w-0">
          {selectedOption?.icon && (
            <selectedOption.icon className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
          )}
          <span className="truncate">
            {selectedOption ? selectedOption.label : placeholder}
          </span>
          {selectedOption?.badge}
        </span>

        <motion.span
          animate={{ rotate: isOpen ? 180 : 0 }}
          transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
          className="shrink-0 text-muted-foreground ml-1"
        >
          <ChevronDown className="h-3.5 w-3.5" />
        </motion.span>
      </button>

      {/* Animated Dropdown Menu */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            role="listbox"
            tabIndex={-1}
            variants={accessibleDropdown}
            initial="initial"
            animate="animate"
            exit="exit"
            style={{ transformOrigin: align === 'right' ? 'top right' : 'top left' }}
            className={cn(
              'absolute mt-1.5 min-w-[160px] max-w-[280px] max-h-64 overflow-y-auto z-50 p-1 rounded-xl',
              align === 'right' ? 'right-0' : 'left-0',
              'border border-glass-border-highlight glass-prominent shadow-2xl glass-specular',
              menuClassName
            )}
          >
            {options.map((option) => {
              const isSelected = option.value === value;
              const Icon = option.icon;

              return (
                <button
                  key={option.value}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  onClick={() => handleSelect(option.value)}
                  className={cn(
                    'relative w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-xs font-normal text-left transition-[background-color,color,transform] duration-100 ease-out cursor-pointer active:scale-[0.98]',
                    isSelected
                      ? 'bg-primary/15 text-primary font-medium'
                      : 'text-foreground hover:bg-surface-elevated hover:text-foreground'
                  )}
                >
                  <div className="flex items-center gap-2 min-w-0 truncate">
                    {Icon && (
                      <Icon
                        className={cn(
                          'h-3.5 w-3.5 shrink-0',
                          isSelected ? 'text-primary' : 'text-muted-foreground'
                        )}
                      />
                    )}
                    <span className="truncate">{option.label}</span>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {option.badge}
                    {isSelected && (
                      <Check className="h-3.5 w-3.5 text-primary shrink-0" />
                    )}
                  </div>
                </button>
              );
            })}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

