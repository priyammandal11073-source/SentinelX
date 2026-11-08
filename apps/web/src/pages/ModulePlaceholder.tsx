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
      <div className="border-b border-border pb-4">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-md bg-surface-elevated border border-border text-primary">
            <Icon className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-xl font-semibold tracking-tight text-foreground">
              {title}
            </h1>
            <p className="text-xs text-muted-foreground mt-0.5">
              SentinelX Core Platform Module — {moduleId}
            </p>
          </div>
        </div>
      </div>

      {/* Scaffolding Card */}
      <div className="rounded-lg border border-border bg-surface p-8 text-center max-w-2xl mx-auto my-12">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-surface-elevated border border-border text-muted-foreground mb-4">
          <Construction className="h-6 w-6 text-primary" />
        </div>
        <h2 className="text-base font-semibold text-foreground">
          {title} Module Scaffolding Ready
        </h2>
        <p className="text-xs text-muted-foreground mt-2 max-w-md mx-auto leading-relaxed">
          The routing, navigation shell, and theme tokens are operational. Feature implementation and API integrations will be linked in upcoming development stages.
        </p>

        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <span className="inline-flex items-center gap-1 rounded-sm border border-border bg-surface-elevated px-2.5 py-1 text-xs font-mono text-muted-foreground">
            Module ID: {moduleId}
          </span>
          <span className="inline-flex items-center gap-1 rounded-sm border border-border bg-surface-elevated px-2.5 py-1 text-xs font-mono text-status-online">
            Shell: Active
          </span>
        </div>

        <div className="mt-8 border-t border-border pt-4 text-xs text-muted-foreground flex items-center justify-center gap-2">
          <span>Explore architecture documentation in</span>
          <code className="font-mono text-foreground bg-surface-elevated px-1.5 py-0.5 rounded border border-border">
            docs/architecture/
          </code>
          <ArrowRight className="h-3 w-3" />
        </div>
      </div>
    </div>
  );
};
