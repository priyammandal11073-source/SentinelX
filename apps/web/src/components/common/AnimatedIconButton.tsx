import React from 'react';
import { cn } from '../../lib/utils';

export interface AnimatedIconButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  size?: 'sm' | 'md' | 'lg';
}

const ICON_BTN_SIZES = {
  sm: 'h-7 w-7 rounded-md',
  md: 'h-8 w-8 rounded-lg',
  lg: 'h-9 w-9 rounded-lg',
} as const;

/**
 * Reusable icon-only button inheriting global `.sx-btn` micro-interactions.
 */
export const AnimatedIconButton = React.forwardRef<
  HTMLButtonElement,
  AnimatedIconButtonProps
>(({ size = 'md', className, type = 'button', children, ...props }, ref) => {
  return (
    <button
      ref={ref}
      type={type}
      className={cn(
        'sx-btn group inline-flex items-center justify-center select-none',
        'text-muted-foreground hover:text-foreground hover:bg-surface-muted',
        'disabled:opacity-50 disabled:pointer-events-none',
        ICON_BTN_SIZES[size],
        className
      )}
      {...props}
    >
      {children}
    </button>
  );
});

AnimatedIconButton.displayName = 'AnimatedIconButton';
