import React, { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Copy, Check } from 'lucide-react';
import { cn } from '../../lib/utils';
import { useToast } from '../toast/ToastContext';
import { EASING, useReducedMotionPreference } from '../../lib/motion';

export interface CopyStateIconProps {
  copied: boolean;
  size?: 'sm' | 'md';
  className?: string;
}

export const CopyStateIcon: React.FC<CopyStateIconProps> = ({
  copied,
  size = 'sm',
  className,
}) => {
  const isReduced = useReducedMotionPreference();
  const iconClass = cn(size === 'sm' ? 'h-3 w-3' : 'h-3.5 w-3.5', 'shrink-0', className);
  const initialAndExit = isReduced ? { opacity: 0 } : { scale: 0.92, opacity: 0 };
  const animateState = isReduced ? { opacity: 1 } : { scale: 1, opacity: 1 };
  const transition = { duration: 0.12, ease: EASING.enter };

  return (
    <AnimatePresence mode="wait" initial={false}>
      {copied ? (
        <motion.span
          key="check"
          initial={initialAndExit}
          animate={animateState}
          exit={initialAndExit}
          transition={transition}
          className="text-status-online inline-flex items-center justify-center"
        >
          <Check className={iconClass} />
        </motion.span>
      ) : (
        <motion.span
          key="copy"
          initial={initialAndExit}
          animate={animateState}
          exit={initialAndExit}
          transition={transition}
          className="inline-flex items-center justify-center"
        >
          <Copy className={iconClass} />
        </motion.span>
      )}
    </AnimatePresence>
  );
};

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

  return (
    <button
      type="button"
      onClick={handleCopy}
      title={`Copy ${label}`}
      className={cn(
        'relative inline-flex items-center justify-center rounded-md p-1 min-h-[28px] min-w-[28px] text-muted-foreground hover:text-foreground hover:bg-surface-elevated cursor-pointer select-none focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1',
        className
      )}
      aria-label={`Copy ${label}`}
    >
      <CopyStateIcon copied={copied} size={iconSize} />
    </button>
  );
};

