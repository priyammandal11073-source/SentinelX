import React from 'react';
import { Keyboard, BookOpen, X } from '../icons';
import { MotionModal } from '../common/MotionModal';

interface HelpShortcutsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const SHORTCUTS = [
  { keys: 'Ctrl + K', label: 'Open Command Palette (jump to pages or search)' },
  { keys: 'Ctrl + B', label: 'Collapse or expand Kill-Chain Spine sidebar' },
  { keys: 'Ctrl + T', label: 'Toggle Dark / Light theme' },
  { keys: 'G then D', label: 'Go to Dashboard' },
  { keys: 'G then A', label: 'Go to Alerts queue' },
  { keys: 'G then I', label: 'Go to Incidents workspace' },
  { keys: 'G then E', label: 'Go to Endpoints inventory' },
  { keys: '?', label: 'Open this Shortcuts & Glossary panel' },
  { keys: 'Esc', label: 'Close active dialog, drawer, or popover' },
];

const GLOSSARY = [
  {
    term: 'EPS (Events Per Second)',
    definition: 'Live telemetry ingestion throughput across connected endpoint agents and log pipelines.',
  },
  {
    term: 'CES (Common Event Schema)',
    definition: 'Normalized telemetry format aligning Windows/Linux logs to consistent host, user, process, and network fields.',
  },
  {
    term: 'AST Detection Rules',
    definition: 'Structured, deterministic rule expressions evaluated in real time without relying on black-box heuristics.',
  },
  {
    term: 'MITRE ATT&CK Coverage',
    definition: 'Mapping of active detection rules and historical alerts across enterprise adversarial tactics and techniques.',
  },
  {
    term: 'Liquid Glass Tint & Refraction',
    definition: 'Workstation preferences in Settings controlling chrome translucency and optical edge highlights.',
  },
];

export const HelpShortcutsModal: React.FC<HelpShortcutsModalProps> = ({ isOpen, onClose }) => {
  return (
    <MotionModal
      isOpen={isOpen}
      onClose={onClose}
      maxWidthClassName="max-w-2xl"
      ariaLabel="Keyboard shortcuts and SOC glossary"
    >
      <div className="p-5 sm:p-6 space-y-5 max-h-[82vh] overflow-y-auto">
        <div className="flex items-center justify-between border-b border-[var(--line)] pb-3.5">
          <div>
            <h2 className="text-base font-semibold text-foreground">
              Keyboard Shortcuts &amp; SOC Glossary
            </h2>
            <p className="text-xs text-muted-foreground mt-0.5">
              Quick navigation accelerators and terminology used across SentinelX.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close help modal"
            className="rounded-lg p-1.5 text-muted-foreground hover:text-foreground hover:bg-[var(--card-subtle)] transition-colors cursor-pointer"
          >
            <X className="h-4 w-4" strokeWidth={1.75} />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <section className="space-y-2.5">
            <h3 className="text-[11px] font-mono font-semibold uppercase tracking-[0.1em] text-[#4A111A]/70 dark:text-[#FFF0DC]/55 flex items-center gap-1.5">
              <Keyboard className="h-3.5 w-3.5" strokeWidth={1.75} />
              <span>Keyboard Shortcuts</span>
            </h3>
            <div className="divide-y divide-[#4A111A]/8 dark:divide-[#FFF0DC]/[0.06] rounded-xl border border-[#4A111A]/12 dark:border-[#FFF0DC]/10 bg-[#4A111A]/[0.03] dark:bg-[#0B090A]/70 px-3">
              {SHORTCUTS.map((s) => (
                <div key={s.keys} className="py-2 flex items-center justify-between gap-3 text-xs">
                  <span className="text-[#4A111A]/80 dark:text-[#FFF0DC]/70 leading-snug">{s.label}</span>
                  <kbd className="shrink-0 inline-flex items-center h-5 px-1.5 rounded-[5px] border border-[#4A111A]/18 dark:border-[#FFF0DC]/14 bg-[#FFF0DC] dark:bg-[#171416] font-mono text-[10.5px] font-semibold text-foreground shadow-[0_1px_0_rgba(74,17,26,0.12)] dark:shadow-[0_1px_0_rgba(11,9,10,0.65)]">
                    {s.keys}
                  </kbd>
                </div>
              ))}
            </div>
          </section>

          <section className="space-y-2.5">
            <h3 className="text-[11px] font-mono font-semibold uppercase tracking-[0.1em] text-[#4A111A]/70 dark:text-[#FFF0DC]/55 flex items-center gap-1.5">
              <BookOpen className="h-3.5 w-3.5" strokeWidth={1.75} />
              <span>SOC Terminology</span>
            </h3>
            <dl className="space-y-2.5 rounded-xl border border-[#4A111A]/12 dark:border-[#FFF0DC]/10 bg-[#4A111A]/[0.03] dark:bg-[#0B090A]/70 p-3">
              {GLOSSARY.map((item) => (
                <div key={item.term} className="space-y-0.5">
                  <dt className="text-xs font-semibold text-foreground">{item.term}</dt>
                  <dd className="text-[11px] text-[#4A111A]/75 dark:text-[#FFF0DC]/60 leading-relaxed">{item.definition}</dd>
                </div>
              ))}
            </dl>
          </section>
        </div>
      </div>
    </MotionModal>
  );
};
