import React, { useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  SPRINGS,
  tabPanelVariants,
  useReducedMotionPreference,
  getAccessibleVariants,
} from '../../lib/motion';
import { cn } from '../../lib/utils';

export interface AnimatedTabItem<T extends string = string> {
  id: T;
  label: string;
  icon?: React.ElementType;
  badge?: number | string;
  badgeTone?: 'default' | 'warning';
}

export interface AnimatedTabsProps<T extends string = string> {
  tabs: AnimatedTabItem<T>[];
  activeId: T;
  onChange: (id: T) => void;
  layoutId: string;
  ariaLabel?: string;
  size?: 'sm' | 'md';
  className?: string;
}

export function AnimatedTabs<T extends string = string>({
  tabs,
  activeId,
  onChange,
  layoutId,
  ariaLabel = 'Section tabs',
  size = 'md',
  className,
}: AnimatedTabsProps<T>) {
  const isReduced = useReducedMotionPreference();
  const btnRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>, idx: number) => {
    let nextIdx: number | null = null;
    if (e.key === 'ArrowRight') {
      nextIdx = (idx + 1) % tabs.length;
    } else if (e.key === 'ArrowLeft') {
      nextIdx = (idx - 1 + tabs.length) % tabs.length;
    } else if (e.key === 'Home') {
      nextIdx = 0;
    } else if (e.key === 'End') {
      nextIdx = tabs.length - 1;
    }
    if (nextIdx !== null) {
      e.preventDefault();
      onChange(tabs[nextIdx].id);
      btnRefs.current[nextIdx]?.focus();
    }
  };

  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className={cn(
        'relative inline-flex flex-wrap items-center p-1 rounded-xl border border-[var(--line)] bg-[var(--card-subtle)] text-xs font-mono select-none gap-1',
        className
      )}
    >
      {tabs.map((tab, idx) => {
        const Icon = tab.icon;
        const isActive = activeId === tab.id;
        return (
          <button
            key={tab.id}
            ref={(el) => {
              btnRefs.current[idx] = el;
            }}
            type="button"
            role="tab"
            tabIndex={isActive ? 0 : -1}
            aria-selected={isActive}
            onClick={() => onChange(tab.id)}
            onKeyDown={(e) => handleKeyDown(e, idx)}
            className={cn(
              'relative rounded-lg font-mono font-medium inline-flex items-center justify-center gap-2 whitespace-nowrap select-none leading-none transition-colors duration-150 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--fg)]',
              size === 'sm' ? 'px-3 py-1 min-h-[28px] text-xs' : 'px-3.5 py-1.5 min-h-[28px] text-xs',
              isActive
                ? 'text-primary-foreground dark:text-[#0B090A] font-semibold'
                : 'text-muted-foreground hover:text-foreground'
            )}
          >
            {isActive && (
              <motion.span
                layoutId={isReduced ? undefined : layoutId}
                transition={SPRINGS.tab}
                className="absolute inset-0 rounded-lg bg-primary dark:bg-[#FFF0DC] z-0"
                aria-hidden="true"
              />
            )}
            <span className="relative z-10 inline-flex items-center gap-2">
              {Icon && <Icon className="h-4 w-4 shrink-0" strokeWidth={1.75} />}
              <span className="leading-none">{tab.label}</span>
              {tab.badge !== undefined && tab.badge !== null && (
                <span
                  className={cn(
                    'text-[10px] font-mono px-1.5 py-0.5 rounded-md shrink-0 leading-none',
                    isActive
                      ? 'bg-[#FFF0DC]/15 text-primary-foreground dark:bg-[#0B090A]/15 dark:text-[#0B090A]'
                      : tab.badgeTone === 'warning'
                        ? 'bg-[#4A111A]/20 text-[#4A111A] dark:text-[#FFF0DC] font-bold'
                        : 'bg-[var(--card)] text-muted-foreground'
                  )}
                >
                  {tab.badge}
                </span>
              )}
            </span>
          </button>
        );
      })}
    </div>
  );
}

export const AnimatedTabPanel: React.FC<{
  activeKey: string;
  children: React.ReactNode;
  className?: string;
}> = ({ activeKey, children, className }) => {
  const isReduced = useReducedMotionPreference();
  const variants = getAccessibleVariants(tabPanelVariants, isReduced);

  return (
    <AnimatePresence mode="wait">
      <motion.div
        key={activeKey}
        variants={variants}
        initial={isReduced ? false : 'initial'}
        animate="animate"
        exit="exit"
        className={className}
      >
        {children}
      </motion.div>
    </AnimatePresence>
  );
};
