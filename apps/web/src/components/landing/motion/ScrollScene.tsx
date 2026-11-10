import React from 'react';
import { useScroll, useSpring, MotionValue } from 'motion/react';
import { useReducedMotionPreference } from '../../../lib/motion';

export interface ScrollSceneProps {
  id?: string;
  className?: string;
  children: React.ReactNode | ((progress: MotionValue<number>) => React.ReactNode);
  offset?: [string, string];
  height?: string;
}

/**
 * ScrollScene — Reusable container providing smoothed scroll progress for cinematic storytelling
 */
export const ScrollScene: React.FC<ScrollSceneProps> = ({
  id,
  className = '',
  children,
  offset = ['start end', 'end start'],
  height,
}) => {
  const containerRef = React.useRef<HTMLDivElement>(null);
  const isReducedMotion = useReducedMotionPreference();

  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: offset as any,
  });

  const smoothProgress = useSpring(scrollYProgress, {
    stiffness: 90,
    damping: 28,
    restDelta: 0.001,
  });

  return (
    <div
      ref={containerRef}
      id={id}
      className={`relative ${className}`}
      style={height ? { minHeight: height } : undefined}
    >
      {typeof children === 'function' ? children(isReducedMotion ? scrollYProgress : smoothProgress) : children}
    </div>
  );
};
