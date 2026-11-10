import React from 'react';
import { NAV_ITEMS } from '../components/layout/Sidebar';
import { Shield, ArrowRight, Construction } from 'lucide-react';

interface ModulePlaceholderProps {
  moduleId: string;
}

export const ModulePlaceholder: React.FC<ModulePlaceholderProps> = ({ moduleId }) => {
  const item = NAV_ITEMS.find((n) => n.id === moduleId);
  const Icon = item?.icon || Shield;
  const title = item?.label || 'Module';

  return (
    <div className="space-y-6">
      {/* Module Header */}
      <div className="border-b border-black/[0.08] dark:border-white/[0.08] pb-4">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-500/15 border border-blue-500/30 text-blue-600 dark:text-blue-400 shadow-[0_0_12px_rgba(59,130,246,0.25)]">
            <Icon className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
              {title}
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 font-semibold mt-0.5">
              SentinelX Core Platform Module — {moduleId}
            </p>
          </div>
        </div>
      </div>

      {/* Scaffolding Card */}
      <div className="glass-regular glass-specular rounded-2xl p-8 text-center max-w-2xl mx-auto my-12 shadow-glass-regular">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-blue-500/15 border border-blue-500/30 text-blue-600 dark:text-blue-400 shadow-[0_0_16px_rgba(59,130,246,0.3)] mb-4">
          <Construction className="h-6 w-6" />
        </div>
        <h2 className="text-base font-bold text-slate-900 dark:text-white">
          {title} Module Scaffolding Ready
        </h2>
        <p className="text-xs text-slate-600 dark:text-slate-300 font-medium mt-2 max-w-md mx-auto leading-relaxed">
          The routing, navigation shell, and theme tokens are operational. Feature implementation and API integrations will be linked in upcoming development stages.
        </p>

        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <span className="glass-pill rounded-full inline-flex items-center gap-1 px-3 py-1 text-xs font-mono font-semibold text-slate-600 dark:text-slate-400">
            Module ID: {moduleId}
          </span>
          <span className="glass-pill rounded-full inline-flex items-center gap-1 border border-emerald-500/30 bg-emerald-500/15 px-3 py-1 text-xs font-mono font-bold text-emerald-700 dark:text-emerald-300">
            Shell: Active
          </span>
        </div>

        <div className="mt-8 border-t border-black/[0.08] dark:border-white/[0.08] pt-4 text-xs text-slate-500 dark:text-slate-400 font-medium flex items-center justify-center gap-2">
          <span>Explore architecture documentation in</span>
          <code className="font-mono font-bold text-slate-900 dark:text-white bg-black/[0.04] dark:bg-white/[0.06] px-2 py-0.5 rounded-lg border border-black/[0.08] dark:border-white/[0.1]">
            docs/architecture/
          </code>
          <ArrowRight className="h-3 w-3" />
        </div>
      </div>
    </div>
  );
};
