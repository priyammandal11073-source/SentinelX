import React, { useRef } from 'react';
import { usePageEntrance, UsePageEntranceOptions } from '../../lib/gsap';

export interface MotionWrapperProps extends React.HTMLAttributes<HTMLDivElement> {
  /** Optional child CSS selector for staggered GSAP entrance */
  staggerSelector?: string;
  entranceOptions?: Omit<UsePageEntranceOptions, 'selector'>;
}

/**
 * Lightweight GSAP page/section entrance wrapper with automatic cleanup
 * via `useGSAP()` and `prefers-reduced-motion` support.
 */
export const MotionWrapper: React.FC<MotionWrapperProps> = ({
  staggerSelector,
  entranceOptions,
  children,
  className,
  ...props
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);

  usePageEntrance(containerRef, {
    selector: staggerSelector,
    ...entranceOptions,
  });

  return (
    <div ref={containerRef} className={className} {...props}>
      {children}
    </div>
  );
};
