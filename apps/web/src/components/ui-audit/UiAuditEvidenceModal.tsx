import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  X,
  Maximize2,
  Minimize2,
  Copy,
  Check,
  AlertTriangle,
  Smartphone,
  Tablet,
  Monitor,
  Sun,
  Moon,
} from 'lucide-react';
import { AuditEvidence } from '../../types/audit';
import { getUiAuditScreenshotUrl } from '../../services/api';
import { cn } from '../../lib/utils';
import { useReducedMotionPreference } from '../../lib/motion';

interface UiAuditEvidenceModalProps {
  isOpen: boolean;
  onClose: () => void;
  evidence: AuditEvidence | null;
  issueTitle?: string;
  issueSeverity?: string;
}

export const UiAuditEvidenceModal: React.FC<UiAuditEvidenceModalProps> = ({
  isOpen,
  onClose,
  evidence,
  issueTitle,
  issueSeverity,
}) => {
  const isReduced = useReducedMotionPreference();
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [isZoomed, setIsZoomed] = useState<boolean>(false);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    if (isOpen) {
      window.addEventListener('keydown', handleKeyDown);
      document.body.style.overflow = 'hidden';
    }
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = '';
    };
  }, [isOpen, onClose]);

  const copyToClipboard = (text: string, fieldName: string) => {
    navigator.clipboard.writeText(text);
    setCopiedField(fieldName);
    setTimeout(() => setCopiedField(null), 2000);
  };

  if (!isOpen || !evidence) return null;

  const screenshotUrl = evidence.screenshot_path
    ? getUiAuditScreenshotUrl(evidence.screenshot_path)
    : null;

  const isMobileViewport =
    evidence.viewport?.toLowerCase().includes('mobile') ||
    evidence.viewport?.includes('390x');

  const isTabletViewport =
    evidence.viewport?.toLowerCase().includes('tablet') ||
    evidence.viewport?.includes('768x');

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 overflow-y-auto">
        {/* Backdrop */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: isReduced ? 0 : 0.2 }}
          onClick={onClose}
          className="fixed inset-0 bg-neutral-950/75"
        />

        {/* Modal Dialog Content */}
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-labelledby="evidence-modal-title"
          initial={isReduced ? { opacity: 0 } : { opacity: 0, scale: 0.95, y: 10 }}
          animate={isReduced ? { opacity: 1 } : { opacity: 1, scale: 1, y: 0 }}
          exit={isReduced ? { opacity: 0 } : { opacity: 0, scale: 0.95, y: 10 }}
          transition={{ duration: isReduced ? 0 : 0.2 }}
          className={cn(
            'relative w-full max-w-5xl rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#11141C] shadow-2xl overflow-hidden z-10 flex flex-col max-h-[90vh]'
          )}
        >
          {/* Header */}
          <div className="flex items-start justify-between p-4 sm:p-5 border-b border-neutral-200 dark:border-neutral-800 shrink-0 bg-neutral-50/50 dark:bg-neutral-900/40">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                {issueSeverity && (
                  <span
                    className={cn(
                      'px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider',
                      issueSeverity === 'CRITICAL' && 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-[var(--line)]',
                      issueSeverity === 'HIGH' && 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20',
                      issueSeverity === 'MEDIUM' && 'bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20',
                      issueSeverity === 'LOW' && 'bg-neutral-500/10 text-neutral-600 dark:text-neutral-400 border border-neutral-500/20'
                    )}
                  >
                    {issueSeverity}
                  </span>
                )}
                <span className="text-xs font-mono text-neutral-500 dark:text-neutral-400">
                  {evidence.route || 'Route Evidence'}
                </span>
              </div>
              <h2
                id="evidence-modal-title"
                className="text-base sm:text-lg font-semibold text-neutral-900 dark:text-neutral-100 line-clamp-1"
              >
                {issueTitle || 'Diagnostic Inspection & DOM Evidence'}
              </h2>
            </div>
            <button
              onClick={onClose}
              aria-label="Close Evidence Modal"
              className="p-1.5 rounded-lg text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 active:scale-95 inline-flex items-center justify-center transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              <X className="w-5 h-5 shrink-0" />
            </button>
          </div>

          {/* Modal Body */}
          <div className="p-4 sm:p-6 overflow-y-auto space-y-6">
            {/* Viewport and Context Badges */}
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <div className="flex items-center gap-1.5 px-3 py-1 rounded-lg bg-neutral-100 dark:bg-neutral-800/80 text-neutral-700 dark:text-neutral-300 font-medium">
                {isMobileViewport ? (
                  <Smartphone className="w-3.5 h-3.5 text-blue-500" />
                ) : isTabletViewport ? (
                  <Tablet className="w-3.5 h-3.5 text-amber-500" />
                ) : (
                  <Monitor className="w-3.5 h-3.5 text-emerald-500" />
                )}
                <span>Viewport: {evidence.viewport || 'desktop'}</span>
              </div>

              {evidence.theme && (
                <div className="flex items-center gap-1.5 px-3 py-1 rounded-lg bg-neutral-100 dark:bg-neutral-800/80 text-neutral-700 dark:text-neutral-300 font-medium">
                  {evidence.theme.toLowerCase() === 'dark' ? (
                    <Moon className="w-3.5 h-3.5 text-cyan-400" />
                  ) : (
                    <Sun className="w-3.5 h-3.5 text-amber-500" />
                  )}
                  <span>Theme: {evidence.theme}</span>
                </div>
              )}

              {evidence.route && (
                <div className="flex items-center gap-1.5 px-3 py-1 rounded-lg bg-neutral-100 dark:bg-neutral-800/80 text-neutral-700 dark:text-neutral-300 font-mono text-[11px]">
                  <span>Route: {evidence.route}</span>
                </div>
              )}
            </div>

            {/* Visual Screenshot Evidence */}
            {screenshotUrl ? (
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs font-semibold text-neutral-700 dark:text-neutral-300">
                  <span>Captured Screen State</span>
                  <button
                    onClick={() => setIsZoomed(!isZoomed)}
                    className="inline-flex items-center gap-1 text-[11px] text-blue-600 dark:text-blue-400 hover:underline whitespace-nowrap select-none leading-none active:scale-95 transition-all rounded p-0.5 focus:outline-none focus-visible:ring-1 focus-visible:ring-primary"
                  >
                    {isZoomed ? (
                      <>
                        <Minimize2 className="w-3 h-3 shrink-0" /> Fit to Container
                      </>
                    ) : (
                      <>
                        <Maximize2 className="w-3 h-3 shrink-0" /> Expand Full Resolution
                      </>
                    )}
                  </button>
                </div>
                <div
                  className={cn(
                    'rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-900/60 overflow-hidden flex items-center justify-center p-2',
                    isZoomed ? 'overflow-auto max-h-[600px]' : 'max-h-[360px]'
                  )}
                >
                  <img
                    src={screenshotUrl}
                    alt={`Screenshot evidence for ${issueTitle}`}
                    className={cn(
                      'rounded shadow-md object-contain transition-all duration-200',
                      isZoomed ? 'w-auto max-w-none' : 'max-h-[340px] w-auto'
                    )}
                    onError={(e) => {
                      (e.target as HTMLElement).style.display = 'none';
                    }}
                  />
                </div>
              </div>
            ) : (
              <div className="rounded-xl border border-dashed border-neutral-300 dark:border-neutral-800 p-6 text-center text-xs text-neutral-500">
                No visual screenshot artifact associated with this finding.
              </div>
            )}

            {/* Failure Summary */}
            {evidence.failure_summary && (
              <div className="rounded-xl border border-amber-500/20 bg-amber-500/5 p-4 space-y-1">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-600 dark:text-amber-400">
                  <AlertTriangle className="w-3.5 h-3.5" />
                  <span>Failure Diagnostic Analysis</span>
                </div>
                <p className="text-xs text-neutral-700 dark:text-neutral-300 leading-relaxed font-mono">
                  {evidence.failure_summary}
                </p>
              </div>
            )}

            {/* DOM Selector & Element Context */}
            {evidence.selector && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs font-semibold text-neutral-700 dark:text-neutral-300">
                  <span>Target DOM Selector</span>
                  <button
                    onClick={() => copyToClipboard(evidence.selector!, 'selector')}
                    className="inline-flex items-center justify-center gap-1 text-[11px] text-neutral-500 hover:text-neutral-800 dark:hover:text-neutral-200 whitespace-nowrap select-none leading-none active:scale-95 transition-all rounded p-0.5 focus:outline-none focus-visible:ring-1 focus-visible:ring-primary"
                  >
                    {copiedField === 'selector' ? (
                      <>
                        <Check className="w-3 h-3 text-emerald-500 shrink-0" /> Copied
                      </>
                    ) : (
                      <>
                        <Copy className="w-3 h-3 shrink-0" /> Copy Selector
                      </>
                    )}
                  </button>
                </div>
                <div className="p-2.5 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900 font-mono text-xs text-blue-600 dark:text-blue-400 select-all overflow-x-auto">
                  {evidence.selector}
                </div>
              </div>
            )}

            {/* HTML Snippet */}
            {evidence.html_snippet && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs font-semibold text-neutral-700 dark:text-neutral-300">
                  <span>DOM Markup Snippet</span>
                  <button
                    onClick={() => copyToClipboard(evidence.html_snippet!, 'html')}
                    className="inline-flex items-center justify-center gap-1 text-[11px] text-neutral-500 hover:text-neutral-800 dark:hover:text-neutral-200 whitespace-nowrap select-none leading-none active:scale-95 transition-all rounded p-0.5 focus:outline-none focus-visible:ring-1 focus-visible:ring-primary"
                  >
                    {copiedField === 'html' ? (
                      <>
                        <Check className="w-3 h-3 text-emerald-500 shrink-0" /> Copied
                      </>
                    ) : (
                      <>
                        <Copy className="w-3 h-3 shrink-0" /> Copy Snippet
                      </>
                    )}
                  </button>
                </div>
                <div className="p-3 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-950 text-neutral-200 font-mono text-xs overflow-x-auto max-h-48 whitespace-pre-wrap select-all">
                  {evidence.html_snippet}
                </div>
              </div>
            )}

            {/* Computed Styles */}
            {evidence.computed_styles && Object.keys(evidence.computed_styles).length > 0 && (
              <div className="space-y-2">
                <span className="text-xs font-semibold text-neutral-700 dark:text-neutral-300">
                  Computed Layout Properties
                </span>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {Object.entries(evidence.computed_styles).map(([key, value]) => (
                    <div
                      key={key}
                      className="p-2 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900/60"
                    >
                      <div className="text-[10px] text-neutral-500 dark:text-neutral-400 uppercase tracking-wider font-semibold">
                        {key}
                      </div>
                      <div className="text-xs font-mono font-medium text-neutral-800 dark:text-neutral-200 truncate">
                        {value}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Footer */}
          <div className="p-4 border-t border-neutral-200 dark:border-neutral-800 bg-neutral-50/50 dark:bg-neutral-900/40 flex justify-end shrink-0">
            <button
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-medium border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 hover:bg-neutral-50 dark:hover:bg-neutral-700 text-neutral-800 dark:text-neutral-200 inline-flex items-center justify-center whitespace-nowrap select-none leading-none active:scale-[0.975] transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1 shadow-sm"
            >
              Close Viewer
            </button>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};

