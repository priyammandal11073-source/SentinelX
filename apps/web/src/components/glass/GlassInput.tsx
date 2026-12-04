import React from 'react';
import { X } from 'lucide-react';
import { cn } from '../../lib/utils';

export interface GlassInputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  icon?: React.ReactNode;
  clearable?: boolean;
  onClear?: () => void;
}

export const GlassInput = React.forwardRef<HTMLInputElement, GlassInputProps>(
  ({ icon, clearable, onClear, className, value, ...props }, ref) => {
    return (
      <div className="relative flex items-center w-full">
        {icon && (
          <div className="absolute left-3 text-muted-foreground pointer-events-none flex items-center justify-center">
            {icon}
          </div>
        )}
        <input
          ref={ref}
          value={value}
          className={cn(
            'glass-input w-full rounded-lg px-3 py-2 text-xs text-foreground placeholder:text-muted-foreground',
            'focus:outline-none focus:ring-1 focus:ring-primary/40',
            icon ? 'pl-9' : 'pl-3',
            clearable && value ? 'pr-8' : 'pr-3',
            className
          )}
          {...props}
        />
        {clearable && value && (
          <button
            type="button"
            onClick={onClear}
            className="absolute right-2.5 rounded-md p-0.5 text-muted-foreground hover:text-foreground transition-colors inline-flex items-center justify-center"
            title="Clear"
          >
            <span className="sr-only">Clear</span>
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>
    );
  }
);

GlassInput.displayName = 'GlassInput';

