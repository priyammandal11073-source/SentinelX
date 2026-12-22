import React from 'react';
import { cn } from '../../lib/utils';

export interface InteractiveCardProps extends React.HTMLAttributes<HTMLDivElement> {
  /** Set true for static non-clickable containers to disable hover lift */
  isStatic?: boolean;
}

/**
 * Reusable interactive card container inheriting the global SentinelX
 * `.sx-card-interactive` motion token behavior.
 */
export const InteractiveCard = React.forwardRef<HTMLDivElement, InteractiveCardProps>(
  ({ isStatic = false, className, children, ...props }, ref) => {
    return (
      <div
        ref={ref}
        className={cn(
          'rounded-xl border border-border/60 bg-surface',
          !isStatic && 'sx-card-interactive cursor-pointer',
          className
        )}
        {...props}
      >
        {children}
      </div>
    );
  }
);

InteractiveCard.displayName = 'InteractiveCard';
