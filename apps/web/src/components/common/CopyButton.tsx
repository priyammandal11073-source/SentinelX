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
        'relative inline-flex items-center justify-center rounded p-1 text-muted-foreground hover:text-foreground hover:bg-surface-elevated transition-[transform,background-color] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] active:scale-[0.96] select-none',
        className
      )}
      aria-label={`Copy ${label}`}
    >
      <AnimatePresence mode="wait" initial={false}>
        {copied ? (
          <motion.span
            key="check"
            initial={{ scale: 0.6, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.6, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 500, damping: 25 }}
            className="text-status-online"
          >
            <Check className={isSmall ? 'h-3 w-3' : 'h-3.5 w-3.5'} />
          </motion.span>
        ) : (
          <motion.span
            key="copy"
            initial={{ scale: 0.6, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.6, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 500, damping: 25 }}
          >
            <Copy className={isSmall ? 'h-3 w-3' : 'h-3.5 w-3.5'} />
          </motion.span>
        )}
      </AnimatePresence>
    </button>
  );
};

