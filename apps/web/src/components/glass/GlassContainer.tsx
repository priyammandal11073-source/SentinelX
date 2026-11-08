import React from 'react';
import { cn } from '../../lib/utils';

export interface GlassContainerProps extends React.HTMLAttributes<HTMLDivElement> {
  spacing?: 'sm' | 'md' | 'lg';
  orientation?: 'horizontal' | 'vertical';
  pill?: boolean;
}

export const GlassContainer: React.FC<GlassContainerProps> = ({
  spacing = 'sm',
  orientation = 'horizontal',
  pill = false,
  className,
  children,
  ...props
}) => {
  const spacingClass =
    spacing === 'sm' ? 'gap-1 p-1' : spacing === 'md' ? 'gap-2 p-1.5' : 'gap-3 p-2';

  return (
    <div
      className={cn(
        pill ? 'glass-pill rounded-full' : 'glass-container rounded-xl',
        'flex items-center',
        orientation === 'horizontal' ? 'flex-row' : 'flex-col',
        spacingClass,
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
};

