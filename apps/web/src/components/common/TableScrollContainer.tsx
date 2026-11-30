import React, { useRef, useState, useEffect, useCallback } from 'react';
import { cn } from '../../lib/utils';

interface TableScrollContainerProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
  ariaLabel: string;
  className?: string;
}

/**
 * TableScrollContainer — Responsive, accessible data-table scroll container
 *
 * Resolves:
 * - SX-UI-011: Subtle horizontal scroll indication and fade gradient when columns overflow
 * - WCAG 2.1.1 (Keyboard Accessibility): Focusable scrollable region with tabIndex={0} and aria-label
 */
export const TableScrollContainer: React.FC<TableScrollContainerProps> = ({
  children,
  ariaLabel,
  className,
  ...props
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  const checkScroll = useCallback(() => {
    const el = containerRef.current;
    if (!el) return;
    const { scrollLeft, scrollWidth, clientWidth } = el;
    setCanScrollLeft(scrollLeft > 4);
    setCanScrollRight(scrollWidth - clientWidth - scrollLeft > 4);
  }, []);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    checkScroll();

    const resizeObserver = new ResizeObserver(() => checkScroll());
    resizeObserver.observe(el);
    return () => resizeObserver.disconnect();
  }, [checkScroll]);

  return (
    <div className="relative w-full overflow-hidden">
      {/* Subtle Left Scroll Fade Indicator */}
      <div
        className={cn(
          'pointer-events-none absolute left-0 top-0 bottom-0 w-6 z-10 transition-opacity duration-200 bg-gradient-to-r from-[#F7F6F2] dark:from-[#08090D] to-transparent',
          canScrollLeft ? 'opacity-90' : 'opacity-0'
        )}
        aria-hidden="true"
      />

      {/* Main Scrollable Table Track */}
      <div
        ref={containerRef}
        onScroll={checkScroll}
        tabIndex={0}
        role="region"
        aria-label={ariaLabel}
        className={cn(
          'overflow-x-auto scrollbar-thin scrollbar-thumb-slate-200 dark:scrollbar-thumb-white/10 focus:outline-none focus-visible:ring-1 focus-visible:ring-primary/40',
          className
        )}
        {...props}
      >
        {children}
      </div>

      {/* Subtle Right Scroll Fade Indicator (SX-UI-011) */}
      <div
        className={cn(
          'pointer-events-none absolute right-0 top-0 bottom-0 w-8 z-10 transition-opacity duration-200 bg-gradient-to-l from-[#F7F6F2] dark:from-[#08090D] to-transparent flex items-center justify-end pr-1',
          canScrollRight ? 'opacity-90' : 'opacity-0'
        )}
        aria-hidden="true"
      />
    </div>
  );
};
