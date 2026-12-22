import React from 'react';
import { cn } from '../../lib/utils';

interface UiAuditDiffViewerProps {
  diff: string;
  className?: string;
}

export const UiAuditDiffViewer: React.FC<UiAuditDiffViewerProps> = ({ diff, className }) => {
  if (!diff || !diff.trim()) {
    return (
      <div className="rounded-xl border border-[#4A111A]/25 dark:border-[#4A111A]/50 bg-[#FFF0DC]/50 dark:bg-[#171416]/50 p-4 text-center text-xs text-[#4A111A]/80 dark:text-[#FFF0DC]/70 font-mono">
        No unified diff preview available for this proposal. Manual developer intervention required.
      </div>
    );
  }

  const lines = diff.split('\n');

  return (
    <div
      className={cn(
        'rounded-xl border border-[#4A111A]/25 dark:border-[#4A111A]/50 bg-[#0B090A] text-[#FFF0DC] font-mono text-xs overflow-hidden shadow-inner',
        className
      )}
    >
      <div className="flex items-center justify-between px-3 py-2 border-b border-[#4A111A]/25 bg-[#0B090A]/80 text-[11px] text-[#4A111A]/60">
        <span className="font-semibold tracking-wider uppercase">Unified Patch Diff Preview</span>
        <span className="text-[10px] bg-[#171416] px-2 py-0.5 rounded text-[#4A111A]/60">
          {lines.length} lines
        </span>
      </div>
      <div className="overflow-x-auto max-h-96 divide-y divide-[#4A111A]/40 p-2">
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
                lineType === 'add' && 'bg-[#2B090E]/40 text-[#FFF0DC] border-l-2 border-[#4A111A]/25',
                lineType === 'del' && 'bg-[#2B090E]/40 text-[#FFF0DC] border-l-2 border-border',
                lineType === 'chunk' && 'bg-[#2B090E]/30 text-[#4A111A] font-semibold',
                lineType === 'file' && 'text-[#4A111A]/60 font-semibold',
                lineType === 'normal' && 'text-[#4A111A]/60'
              )}
            >
              <span className="w-8 select-none text-[#4A111A]/80 text-[10px] text-right mr-3 shrink-0">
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
