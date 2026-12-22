import React from 'react';
import { Clock, Plus } from '../icons';

interface DashboardGreetingHeaderProps {
  onlineEndpoints: number;
  activeAlerts: number;
  onOpenAuditLog: () => void;
  onCreateIncident: () => void;
}

export const DashboardGreetingHeader: React.FC<DashboardGreetingHeaderProps> = ({
  onlineEndpoints,
  activeAlerts,
  onOpenAuditLog,
  onCreateIncident,
}) => {
  const dateString = new Date().toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });

  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2">
      {/* Left: Tactical Operational Header + Context Subtitle */}
      <div className="space-y-1">
        <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
          Incident Command &amp; Telemetry Stream
        </h1>
        <p className="text-xs font-mono text-[#4A111A]/80 dark:text-[#FFF0DC]/70 flex flex-wrap items-center gap-1.5">
          <span>{dateString}</span>
          <span className="text-[#4A111A]/60 dark:text-[#FFF0DC]/50">&bull;</span>
          <span className="text-[#4A111A] dark:text-[#FFF0DC] font-medium">
            {onlineEndpoints} monitored endpoints online
          </span>
          <span className="text-[#4A111A]/60 dark:text-[#FFF0DC]/50">&bull;</span>
          <span className="text-[#4A111A] dark:text-[#FFF0DC] font-medium">
            {activeAlerts} unacknowledged priority alerts
          </span>
        </p>
      </div>

      {/* Right: Quick Action Buttons */}
      <div className="flex items-center gap-2.5 shrink-0">
        <button
          onClick={onOpenAuditLog}
          className="h-9 px-4 rounded-lg border border-[var(--line)] bg-[var(--card)] hover:bg-[var(--card-subtle)] text-xs font-medium text-foreground inline-flex items-center justify-center gap-2 whitespace-nowrap select-none transition-colors duration-150 cursor-pointer active:scale-[0.98] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--fg)]"
        >
          <Clock className="w-4 h-4 text-muted-foreground shrink-0" strokeWidth={1.75} />
          <span className="leading-none">Activity Log</span>
        </button>

        <button
          onClick={onCreateIncident}
          className="h-9 px-4 rounded-lg bg-primary text-primary-foreground hover:bg-primary/90 text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap select-none shadow-xs transition-colors duration-150 cursor-pointer active:scale-[0.98] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--fg)]"
        >
          <Plus className="w-4 h-4 shrink-0" strokeWidth={1.75} />
          <span className="leading-none">Create Incident</span>
        </button>
      </div>
    </div>
  );
};
