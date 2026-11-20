import React from 'react';
import { cn } from '../../lib/utils';

interface UiAuditDiffViewerProps {
  diff: string;
  className?: string;
}

export const UiAuditDiffViewer: React.FC<UiAuditDiffViewerProps> = ({ diff, className }) => {
  if (!diff || !diff.trim()) {
    return (
      <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50/50 dark:bg-neutral-900/50 p-4 text-center text-xs text-neutral-500 dark:text-neutral-400 font-mono">
        No unified diff preview available for this proposal. Manual developer intervention required.
      </div>
    );
  }

  const lines = diff.split('\n');

  return (
    <div
      className={cn(
        'rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-950 text-neutral-100 font-mono text-xs overflow-hidden shadow-inner',
        className
      )}
    >
      <div className="flex items-center justify-between px-3 py-2 border-b border-neutral-800 bg-neutral-900/80 text-[11px] text-neutral-400">
        <span className="font-semibold tracking-wider uppercase">Unified Patch Diff Preview</span>
        <span className="text-[10px] bg-neutral-800 px-2 py-0.5 rounded text-neutral-300">
          {lines.length} lines
        </span>
      </div>
      <div className="overflow-x-auto max-h-96 divide-y divide-neutral-900/40 p-2">
        {lines.map((line, idx) => {
          let lineType: 'add' | 'del' | 'chunk' | 'file' | 'normal' = 'normal';

          if (line.startsWith('+++') || line.startsWith('---')) {
            lineType = 'file';
          } else if (line.startsWith('@@')) {
            lineType = 'chunk';
          } else if (line.startsWith('+')) {
            lineType = 'add';
          } else if (line.startsWith('-')) {
            lineType = 'del';
          }

          return (
            <div
              key={idx}
              className={cn(
                'flex items-start px-2 py-0.5 text-[11px] leading-relaxed transition-colors font-mono select-text',
                lineType === 'add' && 'bg-emerald-950/40 text-emerald-300 border-l-2 border-emerald-500',
                lineType === 'del' && 'bg-rose-950/40 text-rose-300 border-l-2 border-rose-500',
                lineType === 'chunk' && 'bg-cyan-950/30 text-cyan-400 font-semibold',
                lineType === 'file' && 'text-neutral-400 font-semibold',
                lineType === 'normal' && 'text-neutral-300'
              )}
            >
              <span className="w-8 select-none text-neutral-600 text-[10px] text-right mr-3 shrink-0">
                {idx + 1}
              </span>
              <span className="w-4 select-none shrink-0 font-bold">
                {lineType === 'add' ? '+' : lineType === 'del' ? '-' : ' '}
              </span>
              <span className="break-all whitespace-pre-wrap flex-1">
                {line.startsWith('+') || line.startsWith('-') ? line.slice(1) : line}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
};
