import React, { useEffect, useRef } from 'react';
import { useSpring, useTransform, motion } from 'motion/react';
import { useReducedMotionPreference } from '../../lib/motion';

export interface AnimatedCounterProps {
  value: number;
  formatFn?: (val: number) => string;
  className?: string;
  flashOnChange?: boolean;
}

export const AnimatedCounter: React.FC<AnimatedCounterProps> = ({
  value,
  formatFn = (val) => Math.round(val).toLocaleString(),
  className = '',
  flashOnChange = false,
}) => {
  const isReduced = useReducedMotionPreference();
  const prevValueRef = useRef(value);
  const flashSpanRef = useRef<HTMLSpanElement>(null);

  // Spring physics for smooth numeric interpolation
  const springValue = useSpring(value, {
    stiffness: 120,
    damping: 24,
    restDelta: 0.01,
  });

  const displayValue = useTransform(springValue, (current) => formatFn(current));

  useEffect(() => {
    springValue.set(value);

    // Subtle flash trigger on value change
    if (flashOnChange && prevValueRef.current !== value && flashSpanRef.current && !isReduced) {
      flashSpanRef.current.animate(
        [
          { opacity: 0.4, transform: 'scale(0.98)' },
          { opacity: 1, transform: 'scale(1)' },
        ],
        { duration: 300, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }
      );
    }
    prevValueRef.current = value;
  }, [value, springValue, flashOnChange, isReduced]);

  if (isReduced) {
    return (
      <span className={`tabular-nums font-mono ${className}`}>
        {formatFn(value)}
      </span>
    );
  }

  return (
    <motion.span
      ref={flashSpanRef}
      className={`tabular-nums font-mono inline-block will-change-transform ${className}`}
    >
      {displayValue}
    </motion.span>
  );
};
