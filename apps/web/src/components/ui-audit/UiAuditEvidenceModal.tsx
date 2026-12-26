import React, { useState, useEffect } from 'react';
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
} from '../icons';
import { AuditEvidence } from '../../types/audit';
import { getUiAuditScreenshotUrl } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { MotionModal } from '../common';
import { cn } from '../../lib/utils';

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
  const { authFetch } = useAuth();
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [isZoomed, setIsZoomed] = useState<boolean>(false);
  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const [isLoadingScreenshot, setIsLoadingScreenshot] = useState<boolean>(false);
  const [screenshotError, setScreenshotError] = useState<boolean>(false);

  const copyToClipboard = (text: string, fieldName: string) => {
    navigator.clipboard.writeText(text);
    setCopiedField(fieldName);
    setTimeout(() => setCopiedField(null), 2000);
  };

  const screenshotUrl = evidence?.screenshot_path
    ? getUiAuditScreenshotUrl(evidence.screenshot_path)
    : null;

  useEffect(() => {
    if (!isOpen || !screenshotUrl) {
      setBlobUrl(null);
      setScreenshotError(false);
      setIsLoadingScreenshot(false);
      return;
    }

    let active = true;
    let createdObjectUrl: string | null = null;
    const controller = new AbortController();

    setIsLoadingScreenshot(true);
    setScreenshotError(false);
    setBlobUrl(null);

    authFetch(screenshotUrl, { signal: controller.signal })
      .then(async (res) => {
        if (!res.ok) {
          throw new Error(`Screenshot request failed (${res.status})`);
        }
        return res.blob();
      })
      .then((blob) => {
        if (!active) return;
        createdObjectUrl = URL.createObjectURL(blob);
        setBlobUrl(createdObjectUrl);
      })
      .catch((err) => {
        if (!active || err?.name === 'AbortError') return;
        setScreenshotError(true);
      })
      .finally(() => {
        if (active) {
          setIsLoadingScreenshot(false);
        }
      });

    return () => {
      active = false;
      controller.abort();
      if (createdObjectUrl) {
        URL.revokeObjectURL(createdObjectUrl);
      }
    };
  }, [isOpen, screenshotUrl, authFetch]);

  const isMobileViewport =
    evidence?.viewport?.toLowerCase().includes('mobile') ||
    evidence?.viewport?.includes('390x');

  const isTabletViewport =
    evidence?.viewport?.toLowerCase().includes('tablet') ||
    evidence?.viewport?.includes('768x');

  return (
    <MotionModal
      isOpen={isOpen && Boolean(evidence)}
      onClose={onClose}
      maxWidthClassName="max-w-5xl"
      ariaLabelledBy="evidence-modal-title"
      className="overflow-hidden flex flex-col max-h-[90vh]"
    >
      {evidence && (
        <>
          {/* Header */}
          <div className="flex items-start justify-between p-4 sm:p-5 border-b border-[#4A111A]/25 dark:border-[#4A111A]/50 shrink-0 bg-[#FFF0DC]/50 dark:bg-[#171416]/40">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                {issueSeverity && (
                  <span
                    className={cn(
                      'px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider',
                      issueSeverity === 'CRITICAL' && 'bg-[#790B13]/10 text-[#790B13] dark:text-[#FFF0DC] border border-[var(--line)]',
                      issueSeverity === 'HIGH' && 'bg-[#4A111A]/10 text-[#4A111A] dark:text-[#FFF0DC] border border-[#4A111A]/20',
                      issueSeverity === 'MEDIUM' && 'bg-[#4A111A]/10 text-[#4A111A] dark:text-[#FFF0DC] border border-[#4A111A]/20',
                      issueSeverity === 'LOW' && 'bg-[#4A111A]/10 text-[#4A111A]/80 dark:text-[#FFF0DC]/70 border border-[#4A111A]/20'
                    )}
                  >
                    {issueSeverity}
                  </span>
                )}
                <span className="text-xs font-mono text-[#4A111A]/80 dark:text-[#FFF0DC]/70">
                  {evidence.route || 'Route Evidence'}
                </span>
              </div>
              <h2
                id="evidence-modal-title"
                className="text-base sm:text-lg font-semibold text-[#0B090A] dark:text-[#FFF0DC] line-clamp-1"
              >
                {issueTitle || 'Diagnostic Inspection & DOM Evidence'}
              </h2>
            </div>
            <button
              onClick={onClose}
              aria-label="Close Evidence Modal"
              className="p-1.5 rounded-lg text-[#4A111A]/60 hover:text-[#171416] dark:hover:text-[#FFF0DC] hover:bg-[#FFF0DC] dark:hover:bg-[#171416] active:scale-95 inline-flex items-center justify-center transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              <X className="w-5 h-5 shrink-0" />
            </button>
          </div>

          {/* Modal Body */}
          <div className="p-4 sm:p-6 overflow-y-auto space-y-6">
            {/* Viewport and Context Badges */}
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <div className="flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[#FFF0DC] dark:bg-[#171416]/80 text-[#171416] dark:text-[#FFF0DC]/70 font-medium">
                {isMobileViewport ? (
                  <Smartphone className="w-3.5 h-3.5 text-[#4A111A]" />
                ) : isTabletViewport ? (
                  <Tablet className="w-3.5 h-3.5 text-[#4A111A]" />
                ) : (
                  <Monitor className="w-3.5 h-3.5 text-[#4A111A]" />
                )}
                <span>Viewport: {evidence.viewport || 'desktop'}</span>
              </div>

              {evidence.theme && (
                <div className="flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[#FFF0DC] dark:bg-[#171416]/80 text-[#171416] dark:text-[#FFF0DC]/70 font-medium">
                  {evidence.theme.toLowerCase() === 'dark' ? (
                    <Moon className="w-3.5 h-3.5 text-[#4A111A]" />
                  ) : (
                    <Sun className="w-3.5 h-3.5 text-[#4A111A]" />
                  )}
                  <span>Theme: {evidence.theme}</span>
                </div>
              )}

              {evidence.route && (
                <div className="flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[#FFF0DC] dark:bg-[#171416]/80 text-[#171416] dark:text-[#FFF0DC]/70 font-mono text-[11px]">
                  <span>Route: {evidence.route}</span>
                </div>
              )}
            </div>

            {/* Visual Screenshot Evidence */}
            {screenshotUrl ? (
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs font-semibold text-[#171416] dark:text-[#FFF0DC]/70">
                  <span>Captured Screen State</span>
                  <button
                    onClick={() => setIsZoomed(!isZoomed)}
                    className="inline-flex items-center gap-1 text-[11px] text-[#4A111A] dark:text-[#FFF0DC] hover:underline whitespace-nowrap select-none leading-none active:scale-95 transition-all rounded p-0.5 focus:outline-none focus-visible:ring-1 focus-visible:ring-primary"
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
                    'rounded-xl border border-[#4A111A]/25 dark:border-[#4A111A]/50 bg-[#0B090A]/60 overflow-hidden flex items-center justify-center p-2 min-h-[140px]',
                    isZoomed ? 'overflow-auto max-h-[600px]' : 'max-h-[360px]'
                  )}
                >
                  {isLoadingScreenshot ? (
                    <span className="text-xs font-mono text-[#FFF0DC]/75">Loading authenticated screenshot evidence...</span>
                  ) : screenshotError || !blobUrl ? (
                    <div className="flex flex-col items-center gap-1.5 py-6 text-center text-xs text-[#FFF0DC]/75">
                      <AlertTriangle className="w-4 h-4 text-[#790B13] dark:text-[#FFF0DC]" />
                      <span>Unable to load screenshot evidence artifact.</span>
                    </div>
                  ) : (
                    <img
                      src={blobUrl}
                      alt={`Screenshot evidence for ${issueTitle || 'UI Audit finding'}`}
                      className={cn(
                        'rounded shadow-md object-contain transition-all duration-200',
                        isZoomed ? 'w-auto max-w-none' : 'max-h-[340px] w-auto'
                      )}
                      onError={() => setScreenshotError(true)}
                    />
                  )}
                </div>
              </div>
            ) : (
              <div className="rounded-xl border border-dashed border-[#4A111A]/25 dark:border-[#4A111A]/50 p-6 text-center text-xs text-[#4A111A]/80">
                No visual screenshot artifact associated with this finding.
              </div>
            )}

            {/* Failure Summary */}
            {evidence.failure_summary && (
              <div className="rounded-xl border border-[#4A111A]/20 bg-[#4A111A]/5 p-4 space-y-1">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-[#4A111A] dark:text-[#FFF0DC]">
                  <AlertTriangle className="w-3.5 h-3.5" />
                  <span>Failure Diagnostic Analysis</span>
                </div>
                <p className="text-xs text-[#171416] dark:text-[#FFF0DC]/70 leading-relaxed font-mono">
                  {evidence.failure_summary}
                </p>
              </div>
            )}

            {/* DOM Selector & Element Context */}
            {evidence.selector && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs font-semibold text-[#171416] dark:text-[#FFF0DC]/70">
                  <span>Target DOM Selector</span>
                  <button
                    onClick={() => copyToClipboard(evidence.selector!, 'selector')}
                    className="inline-flex items-center justify-center gap-1 text-[11px] text-[#4A111A]/80 hover:text-[#171416] dark:hover:text-[#FFF0DC] whitespace-nowrap select-none leading-none active:scale-95 transition-all rounded p-0.5 focus:outline-none focus-visible:ring-1 focus-visible:ring-primary"
                  >
                    {copiedField === 'selector' ? (
                      <>
                        <Check className="w-3 h-3 text-[#4A111A] shrink-0" /> Copied
                      </>
                    ) : (
                      <>
                        <Copy className="w-3 h-3 shrink-0" /> Copy Selector
                      </>
                    )}
                  </button>
                </div>
                <div className="p-2.5 rounded-lg border border-[#4A111A]/25 dark:border-[#4A111A]/50 bg-[#FFF0DC] dark:bg-[#171416] font-mono text-xs text-[#4A111A] dark:text-[#FFF0DC] select-all overflow-x-auto">
                  {evidence.selector}
                </div>
              </div>
            )}

            {/* HTML Snippet */}
            {evidence.html_snippet && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs font-semibold text-[#171416] dark:text-[#FFF0DC]/70">
                  <span>DOM Markup Snippet</span>
                  <button
                    onClick={() => copyToClipboard(evidence.html_snippet!, 'html')}
                    className="inline-flex items-center justify-center gap-1 text-[11px] text-[#4A111A]/80 hover:text-[#171416] dark:hover:text-[#FFF0DC] whitespace-nowrap select-none leading-none active:scale-95 transition-all rounded p-0.5 focus:outline-none focus-visible:ring-1 focus-visible:ring-primary"
                  >
                    {copiedField === 'html' ? (
                      <>
                        <Check className="w-3 h-3 text-[#4A111A] shrink-0" /> Copied
                      </>
                    ) : (
                      <>
                        <Copy className="w-3 h-3 shrink-0" /> Copy Snippet
                      </>
                    )}
                  </button>
                </div>
                <div className="p-3 rounded-xl border border-[#4A111A]/25 dark:border-[#4A111A]/50 bg-[#0B090A] text-[#FFF0DC] font-mono text-xs overflow-x-auto max-h-48 whitespace-pre-wrap select-all">
                  {evidence.html_snippet}
                </div>
              </div>
            )}

            {/* Computed Styles */}
            {evidence.computed_styles && Object.keys(evidence.computed_styles).length > 0 && (
              <div className="space-y-2">
                <span className="text-xs font-semibold text-[#171416] dark:text-[#FFF0DC]/70">
                  Computed Layout Properties
                </span>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {Object.entries(evidence.computed_styles).map(([key, value]) => (
                    <div
                      key={key}
                      className="p-2 rounded-lg border border-[#4A111A]/25 dark:border-[#4A111A]/50 bg-[#FFF0DC] dark:bg-[#171416]/60"
                    >
                      <div className="text-[10px] text-[#4A111A]/80 dark:text-[#FFF0DC]/70 uppercase tracking-wider font-semibold">
                        {key}
                      </div>
                      <div className="text-xs font-mono font-medium text-[#171416] dark:text-[#FFF0DC] truncate">
                        {value}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Footer */}
          <div className="p-4 border-t border-[#4A111A]/25 dark:border-[#4A111A]/50 bg-[#FFF0DC]/50 dark:bg-[#171416]/40 flex justify-end shrink-0">
            <button
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-medium border border-[#4A111A]/25 dark:border-[#4A111A]/50 bg-[#FFF0DC] dark:bg-[#171416] hover:bg-[#FFF0DC] dark:hover:bg-[#171416] text-[#171416] dark:text-[#FFF0DC] inline-flex items-center justify-center whitespace-nowrap select-none leading-none active:scale-[0.975] transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1 shadow-sm"
            >
              Close Viewer
            </button>
          </div>
        </>
      )}
    </MotionModal>
  );
};

