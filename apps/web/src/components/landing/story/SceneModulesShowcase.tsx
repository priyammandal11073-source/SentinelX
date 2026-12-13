import React, { useRef, useState } from 'react';
import { ArrowRight } from '../../icons';
import { IMPLEMENTED_SOC_MODULES } from './storyboard';
import {
  ConsoleModuleId,
  InteractiveSocConsole,
} from './InteractiveSocConsole';

export interface SceneModulesShowcaseProps {
  isReduced: boolean;
}

/**
 * SceneModulesShowcase — Beat 08 Command Centre featuring the interactive
 * SentinelX SOC console preview plus all 11 implemented module quick-selectors.
 */
export const SceneModulesShowcase: React.FC<SceneModulesShowcaseProps> = ({
  isReduced,
}) => {
  const [activeModule, setActiveModule] = useState<ConsoleModuleId>('dashboard');
  const consoleRef = useRef<HTMLDivElement>(null);

  const handleCardSelect = (id: string) => {
    setActiveModule(id as ConsoleModuleId);
    consoleRef.current?.scrollIntoView({
      behavior: isReduced ? 'auto' : 'smooth',
      block: 'center',
    });
  };

  return (
    <div className="w-full max-w-7xl mx-auto space-y-8">
      <div ref={consoleRef}>
        <InteractiveSocConsole
          activeModule={activeModule}
          onSelectModule={setActiveModule}
          isReduced={isReduced}
        />
      </div>

      {/* Eleven Implemented SOC Module Selectors */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {IMPLEMENTED_SOC_MODULES.map((mod) => {
          const isActive = activeModule === mod.id;
          return (
            <button
              key={mod.id}
              type="button"
              onClick={() => handleCardSelect(mod.id)}
              className={`group text-left rounded-2xl border-0 px-5 py-4 backdrop-blur-2xl shadow-[var(--sx-landing-shadow)] transition-[transform,background-color,box-shadow] duration-200 hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.985] cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--sx-landing-ring)] ${
                isActive
                  ? 'bg-[var(--sx-landing-glass-burgundy)]'
                  : 'bg-[var(--sx-landing-glass-subtle)] hover:bg-[var(--sx-landing-glass-burgundy)]'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-mono tracking-[0.01em] text-[var(--sx-landing-taupe)]">
                  {mod.group}
                </span>
                <ArrowRight className="h-3.5 w-3.5 text-[var(--sx-landing-rose-ink)] opacity-70 -translate-x-0.5 group-hover:opacity-100 group-hover:translate-x-0 transition-[transform,opacity] duration-200" />
              </div>
              <div className="mt-1.5 text-sm font-medium text-[var(--sx-landing-ivory)]">
                {mod.name}
              </div>
              <p className="mt-1 text-xs leading-relaxed text-[var(--sx-landing-ivory-soft)]/76">
                {mod.description}
              </p>
            </button>
          );
        })}
      </div>
    </div>
  );
};
