import React, { useState, useRef, useEffect, useCallback, useLayoutEffect } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'motion/react';
import { ChevronDown, Check } from '../icons';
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
  const [highlightedIdx, setHighlightedIdx] = useState<number>(() =>
    Math.max(0, options.findIndex((o) => o.value === value))
  );
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const optionRefs = useRef<Array<HTMLButtonElement | null>>([]);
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
      const idx = options.findIndex((o) => o.value === value);
      setHighlightedIdx(idx >= 0 ? idx : 0);
    }
  }, [isOpen, updatePosition, options, value]);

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
        e.preventDefault();
        setIsOpen(false);
        triggerRef.current?.focus();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setHighlightedIdx((prev) => (prev + 1) % Math.max(1, options.length));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setHighlightedIdx((prev) => (prev - 1 + Math.max(1, options.length)) % Math.max(1, options.length));
      } else if (e.key === 'Home') {
        e.preventDefault();
        setHighlightedIdx(0);
      } else if (e.key === 'End') {
        e.preventDefault();
        setHighlightedIdx(Math.max(0, options.length - 1));
      } else if (e.key === 'Enter' || e.key === ' ') {
        const chosen = options[highlightedIdx];
        if (chosen && (document.activeElement === triggerRef.current || document.activeElement?.closest('[role="listbox"]'))) {
          e.preventDefault();
          onChange(chosen.value);
          setIsOpen(false);
          triggerRef.current?.focus();
        }
      }
    };

    optionRefs.current[highlightedIdx]?.scrollIntoView({ block: 'nearest' });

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
  }, [isOpen, updatePosition, options, highlightedIdx, onChange]);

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
      <button
        ref={triggerRef}
        type="button"
        disabled={disabled}
        onClick={() => setIsOpen((prev) => !prev)}
        onKeyDown={(e) => {
          if (!isOpen && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
            e.preventDefault();
            setIsOpen(true);
          }
        }}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-label={ariaLabel || placeholder}
        className={cn(
          'relative flex items-center justify-between gap-2 rounded-lg glass-pill bg-[var(--field)] text-foreground font-medium cursor-pointer min-w-0',
          'hover:bg-[var(--card-elevated)] focus:outline-none focus-visible:ring-2 focus-visible:ring-ring',
          size === 'sm' ? 'h-8 px-2.5 text-xs' : 'h-9 px-3 text-sm',
          disabled && 'opacity-50 cursor-not-allowed pointer-events-none',
          className
        )}
      >
        <span className="truncate flex items-center gap-2 min-w-0">
          {selectedOption?.icon && (
            <selectedOption.icon className="h-4 w-4 text-muted-foreground shrink-0" />
          )}
          <span className="truncate">
            {selectedOption ? selectedOption.label : placeholder}
          </span>
          {selectedOption?.badge}
        </span>

        <motion.span
          animate={{ rotate: isOpen ? 180 : 0 }}
          transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
          className="shrink-0 text-muted-foreground ml-1"
        >
          <ChevronDown className="h-4 w-4" strokeWidth={1.75} />
        </motion.span>
      </button>

      {/* Portaled Dropdown Menu (Nested corner radius: 12px outer, 4px padding, 8px item) */}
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
                      scale: 0.97,
                      y: coords.openUpward ? 4 : -4,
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
                      scale: 0.97,
                      y: coords.openUpward ? 4 : -4,
                    }
                }
                transition={{
                  duration: isReduced ? 0.01 : 0.16,
                  ease: [0.22, 1, 0.36, 1],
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
                  'max-w-[320px] max-h-64 overflow-y-auto z-[99999] p-1 rounded-xl',
                  'border border-[#790B13]/25 dark:border-[#FFF0DC]/18 bg-[#FFF0DC] dark:bg-[#171416]',
                  'shadow-[0_18px_46px_-8px_rgba(43,9,14,0.18)] dark:shadow-[0_20px_52px_-8px_rgba(11,9,10,0.68)]',
                  'text-xs select-none',
                  menuClassName
                )}
              >
                {options.map((option, optIdx) => {
                  const isSelected = option.value === value;
                  const isHighlighted = optIdx === highlightedIdx;
                  const Icon = option.icon;

                  return (
                    <button
                      key={option.value}
                      ref={(el) => {
                        optionRefs.current[optIdx] = el;
                      }}
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      onMouseEnter={() => setHighlightedIdx(optIdx)}
                      onClick={() => handleSelect(option.value)}
                      className={cn(
                        'relative w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-xs font-normal text-left transition-colors duration-150 cursor-pointer',
                        isSelected
                          ? 'bg-[#790B13] text-[#FFF0DC] dark:bg-[#FFF0DC] dark:text-[#0B090A] font-medium'
                          : isHighlighted
                            ? 'bg-[#790B13]/14 text-[#0B090A] dark:bg-[#FFF0DC]/14 dark:text-[#FFF0DC]'
                            : 'text-muted-foreground hover:bg-[#790B13]/12 hover:text-[#0B090A] dark:hover:bg-[#FFF0DC]/12 dark:hover:text-[#FFF0DC]'
                      )}
                    >
                      <div className="flex items-center gap-2 min-w-0 truncate">
                        {Icon && (
                          <Icon
                            className={cn(
                              'h-4 w-4 shrink-0',
                              isSelected ? 'text-current' : 'text-muted-foreground'
                            )}
                          />
                        )}
                        <span className="truncate">{option.label}</span>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        {option.badge}
                        {isSelected && (
                          <Check className="h-4 w-4 text-current shrink-0" strokeWidth={1.75} />
                        )}
                      </div>
                    </button>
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
