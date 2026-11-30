import React, { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Copy, Check } from 'lucide-react';
import { cn } from '../../lib/utils';
import { useToast } from '../toast/ToastContext';

interface CopyButtonProps {
  value: string;
  label?: string;
  className?: string;
  iconSize?: 'sm' | 'md';
}

export const CopyButton: React.FC<CopyButtonProps> = ({
  value,
  label = 'Value',
  className,
  iconSize = 'sm',
}) => {
  const [copied, setCopied] = useState(false);
  const { toast } = useToast();

  const handleCopy = async (e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      toast.success(`${label} copied to clipboard`);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      toast.error('Failed to copy to clipboard');
    }
  };

  const isSmall = iconSize === 'sm';

  return (
    <button
      type="button"
      onClick={handleCopy}
      title={`Copy ${label}`}
      className={cn(
        'relative inline-flex items-center justify-center rounded-md p-1 min-h-[28px] min-w-[28px] text-muted-foreground hover:text-foreground hover:bg-surface-elevated transition-[transform,background-color,color] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.94] cursor-pointer select-none focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1',
        className
      )}
      aria-label={`Copy ${label}`}
    >
      <AnimatePresence mode="wait" initial={false}>
        {copied ? (
          <motion.span
            key="check"
            initial={{ scale: 0.85, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.85, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 500, damping: 25 }}
            className="text-status-online flex items-center justify-center"
          >
            <Check className={cn(isSmall ? 'h-3 w-3' : 'h-3.5 w-3.5', 'shrink-0')} />
          </motion.span>
        ) : (
          <motion.span
            key="copy"
            initial={{ scale: 0.85, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.85, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 500, damping: 25 }}
            className="flex items-center justify-center"
          >
            <Copy className={cn(isSmall ? 'h-3 w-3' : 'h-3.5 w-3.5', 'shrink-0')} />
          </motion.span>
        )}
      </AnimatePresence>
    </button>
  );
};

