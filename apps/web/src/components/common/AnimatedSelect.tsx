import React, { useState, useRef, useEffect, useCallback, useLayoutEffect } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'motion/react';
import { ChevronDown, Check } from 'lucide-react';
import { useReducedMotionPreference } from '../../lib/motion';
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
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const isReduced = useReducedMotionPreference();

  // Floating coordinates for the portaled menu
  const [coords, setCoords] = useState<{
    top: number;
    left: number;
    minWidth: number;
    openUpward: boolean;
  }>({
    top: 0,
    left: 0,
    minWidth: 160,
    openUpward: false,
  });

  const updatePosition = useCallback(() => {
    if (!triggerRef.current) return;
    const rect = triggerRef.current.getBoundingClientRect();
    const spaceBelow = window.innerHeight - rect.bottom;
    const estimatedHeight = Math.min(options.length * 36 + 16, 260);
    const shouldOpenUpward = spaceBelow < estimatedHeight && rect.top > estimatedHeight;

    const top = shouldOpenUpward
      ? Math.max(8, rect.top - 6) // When upward, CSS translateY(-100%) handles position
      : Math.min(window.innerHeight - 8, rect.bottom + 6);

    let left = align === 'right' ? rect.right : rect.left;
    // Keep horizontally inside viewport
    if (align === 'right') {
      left = Math.max(160, Math.min(window.innerWidth - 8, left));
    } else {
      left = Math.max(8, Math.min(window.innerWidth - 170, left));
    }

    setCoords({
      top,
      left,
      minWidth: Math.max(rect.width, 160),
      openUpward: shouldOpenUpward,
    });
  }, [align, options.length]);

  // Recalculate position on open, scroll, resize
  useLayoutEffect(() => {
    if (isOpen) {
      updatePosition();
    }
  }, [isOpen, updatePosition]);

  useEffect(() => {
    if (!isOpen) return;

    const handleScrollOrResize = () => {
      updatePosition();
    };

    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        triggerRef.current &&
        !triggerRef.current.contains(target) &&
        menuRef.current &&
        !menuRef.current.contains(target)
      ) {
        setIsOpen(false);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsOpen(false);
        triggerRef.current?.focus();
      }
    };

    window.addEventListener('scroll', handleScrollOrResize, true);
    window.addEventListener('resize', handleScrollOrResize);
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      window.removeEventListener('scroll', handleScrollOrResize, true);
      window.removeEventListener('resize', handleScrollOrResize);
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, updatePosition]);

  const selectedOption = options.find((opt) => opt.value === value);

  const handleSelect = useCallback(
    (optValue: string) => {
      onChange(optValue);
      setIsOpen(false);
      triggerRef.current?.focus();
    },
    [onChange]
  );

  return (
    <div className={cn("relative inline-block text-left select-none", className?.includes('w-full') && 'w-full min-w-0')}>
      {/* Trigger Button */}
      <motion.button
        ref={triggerRef}
        type="button"
        disabled={disabled}
        whileHover={disabled ? undefined : { scale: 1.015, y: -1 }}
        whileTap={disabled ? undefined : { scale: 0.985 }}
        transition={{ type: 'spring', stiffness: 400, damping: 25 }}
        onClick={() => setIsOpen((prev) => !prev)}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-label={ariaLabel || placeholder}
        className={cn(
          'relative flex items-center justify-between gap-2 rounded-lg border border-[#E4E2DC] dark:border-[#292E3A] bg-white/80 dark:bg-[#11141C]/80 text-[#20232B] dark:text-[#F4F5F8] font-medium shadow-xs cursor-pointer min-w-0',
          'transition-[border-color,background-color] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)]',
          'hover:border-[#E52D20]/40 dark:hover:border-[#F04444]/40 hover:bg-white dark:hover:bg-[#171B25] focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40',
          size === 'sm' ? 'h-8 px-2.5 text-xs' : 'h-9 px-3 text-sm',
          disabled && 'opacity-50 cursor-not-allowed pointer-events-none',
          className
        )}
      >
        <span className="truncate flex items-center gap-1.5 min-w-0">
          {selectedOption?.icon && (
            <selectedOption.icon className="h-3.5 w-3.5 text-[#646C7B] dark:text-[#A6AFBF] shrink-0" />
          )}
          <span className="truncate">
            {selectedOption ? selectedOption.label : placeholder}
          </span>
          {selectedOption?.badge}
        </span>

        <motion.span
          animate={{ rotate: isOpen ? 180 : 0 }}
          transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
          className="shrink-0 text-[#646C7B] dark:text-[#A6AFBF] ml-1"
        >
          <ChevronDown className="h-3.5 w-3.5" />
        </motion.span>
      </motion.button>

      {/* Portaled Dropdown Menu escaping tile boundaries */}
      {typeof document !== 'undefined' &&
        createPortal(
          <AnimatePresence>
            {isOpen && (
              <motion.div
                ref={menuRef}
                role="listbox"
                tabIndex={-1}
                initial={
                  isReduced
                    ? { opacity: 0 }
                    : {
                        opacity: 0,
                        scale: 0.96,
                        y: coords.openUpward ? 6 : -6,
                      }
                }
                animate={{
                  opacity: 1,
                  scale: 1,
                  y: 0,
                }}
                exit={
                  isReduced
                    ? { opacity: 0 }
                    : {
                        opacity: 0,
                        scale: 0.96,
                        y: coords.openUpward ? 4 : -4,
                      }
                }
                transition={{
                  type: 'spring',
                  stiffness: 450,
                  damping: 32,
                  mass: 0.7,
                }}
                style={{
                  position: 'fixed',
                  top: coords.top,
                  left: align === 'right' ? undefined : coords.left,
                  right: align === 'right' ? window.innerWidth - coords.left : undefined,
                  minWidth: coords.minWidth,
                  transformOrigin: coords.openUpward
                    ? align === 'right'
                      ? 'bottom right'
                      : 'bottom left'
                    : align === 'right'
                    ? 'top right'
                    : 'top left',
                  transform: coords.openUpward ? 'translateY(-100%)' : undefined,
                }}
                className={cn(
                  'max-w-[320px] max-h-64 overflow-y-auto z-[99999] p-1.5 rounded-xl',
                  'border border-[#E4E2DC] dark:border-[#292E3A]',
                  'bg-white/95 dark:bg-[#11141C]/95 backdrop-blur-2xl shadow-[0_12px_40px_rgba(0,0,0,0.18)] dark:shadow-[0_16px_50px_rgba(0,0,0,0.7)]',
                  'text-xs select-none',
                  menuClassName
                )}
              >
                {options.map((option) => {
                  const isSelected = option.value === value;
                  const Icon = option.icon;

                  return (
                    <motion.button
                      key={option.value}
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      whileHover={isReduced ? {} : { x: 2 }}
                      whileTap={{ scale: 0.98 }}
                      onClick={() => handleSelect(option.value)}
                      className={cn(
                        'relative w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-xs font-normal text-left transition-colors duration-100 cursor-pointer',
                        isSelected
                          ? 'bg-[#E52D20]/10 dark:bg-[#F04444]/15 text-[#E52D20] dark:text-[#F04444] font-semibold'
                          : 'text-[#20232B] dark:text-[#F4F5F8] hover:bg-[#F0EFEA] dark:hover:bg-[#171B25]'
                      )}
                    >
                      <div className="flex items-center gap-2 min-w-0 truncate">
                        {Icon && (
                          <Icon
                            className={cn(
                              'h-3.5 w-3.5 shrink-0',
                              isSelected
                                ? 'text-[#E52D20] dark:text-[#F04444]'
                                : 'text-[#646C7B] dark:text-[#A6AFBF]'
                            )}
                          />
                        )}
                        <span className="truncate">{option.label}</span>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        {option.badge}
                        {isSelected && (
                          <Check className="h-3.5 w-3.5 text-[#E52D20] dark:text-[#F04444] shrink-0" />
                        )}
                      </div>
                    </motion.button>
                  );
                })}
              </motion.div>
            )}
          </AnimatePresence>,
          document.body
        )}
    </div>
  );
};
