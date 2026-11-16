import React, { useState } from 'react';
import { motion } from 'motion/react';
import {
  X,
  Copy,
  Check,
  Terminal,
  Server,
  User,
  Filter,
  Network,
  Cpu,
} from 'lucide-react';
import { ISecurityEvent } from '../../types/detection';
import { drawerBackdropVariants, drawerPanelVariants, useReducedMotionPreference, getAccessibleVariants } from '../../lib/motion';

interface EventDetailsDrawerProps {
  event: ISecurityEvent | null;
  onClose: () => void;
  onPivotField?: (field: string, value: string) => void;
}

export const EventDetailsDrawer: React.FC<EventDetailsDrawerProps> = ({
  event,
  onClose,
  onPivotField,
}) => {
  const isReduced = useReducedMotionPreference();
  const [copied, setCopied] = useState(false);

  if (!event) return null;

  const handleCopyJson = () => {
    navigator.clipboard.writeText(JSON.stringify(event, null, 2));
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <motion.div
      variants={getAccessibleVariants(drawerBackdropVariants, isReduced)}
      initial="initial"
      animate="animate"
      exit="exit"
      onClick={onClose}
      className="fixed inset-0 z-50 overflow-hidden bg-black/60 backdrop-blur-sm flex justify-end"
    >
      <motion.div
        variants={getAccessibleVariants(drawerPanelVariants, isReduced)}
        initial="initial"
        animate="animate"
        exit="exit"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl bg-card border-l border-border h-full flex flex-col shadow-2xl text-foreground"
      >
        {/* Drawer Header */}
        <div className="p-6 border-b border-border bg-muted/40 flex items-start justify-between">
          <div>
            <div className="flex items-center space-x-2 mb-2">
              <span className="font-mono text-xs px-2 py-0.5 rounded bg-muted text-muted-foreground font-medium border border-border">
                {event.event_id || 'CES-EVENT'}
              </span>
              <span className="text-xs px-2 py-0.5 rounded bg-primary/10 text-primary border border-primary/20 font-medium font-mono">
                {event.event?.action || 'event'}
              </span>
              <span className="text-xs text-muted-foreground">
                {new Date(event['@timestamp']).toLocaleString()}
              </span>
            </div>
            <h2 className="text-base font-bold text-foreground tracking-tight">
              {event.process?.name || event.message || 'Telemetry Event'}
            </h2>
          </div>
          <button
            onClick={onClose}
            className="p-2 text-muted-foreground hover:text-foreground rounded-lg hover:bg-muted transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Pivot Quick Actions */}
        {onPivotField && (
          <div className="px-6 py-3 border-b border-border bg-muted/20 flex flex-wrap items-center gap-2">
            <span className="text-xs text-muted-foreground font-semibold uppercase tracking-wider flex items-center space-x-1">
              <Filter className="w-3.5 h-3.5 text-primary" />
              <span>Pivot Hunt:</span>
            </span>
            {event.host?.hostname && (
              <button
                type="button"
                onClick={() => onPivotField('host.hostname', event.host.hostname!)}
                className="px-2.5 py-1 rounded-lg bg-card hover:bg-muted border border-border text-xs text-primary font-mono transition"
              >
                Host: {event.host.hostname}
              </button>
            )}
            {event.user?.name && (
              <button
                type="button"
                onClick={() => onPivotField('user.name', event.user!.name!)}
                className="px-2.5 py-1 rounded-lg bg-card hover:bg-muted border border-border text-xs text-primary font-mono transition"
              >
                User: {event.user.name}
              </button>
            )}
            {event.process?.name && (
              <button
                type="button"
                onClick={() => onPivotField('process.name', event.process!.name!)}
                className="px-2.5 py-1 rounded-lg bg-card hover:bg-muted border border-border text-xs text-primary font-mono transition"
              >
                Process: {event.process.name}
              </button>
            )}
          </div>
        )}

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* Key Properties Grid */}
          <div className="grid grid-cols-2 gap-4">
            <div className="p-4 rounded-xl bg-card border border-border space-y-1 shadow-sm">
              <div className="flex items-center space-x-1.5 text-xs text-muted-foreground">
                <Server className="w-3.5 h-3.5 text-primary" />
                <span>Host Telemetry</span>
              </div>
              <div className="text-sm font-semibold text-foreground font-mono">
                {event.host?.hostname || 'Unknown Host'}
              </div>
              <div className="text-xs text-muted-foreground font-mono">
                {event.host?.ip || 'No IP'} • {event.host?.os || 'Unknown OS'}
              </div>
            </div>

            <div className="p-4 rounded-xl bg-card border border-border space-y-1 shadow-sm">
              <div className="flex items-center space-x-1.5 text-xs text-muted-foreground">
                <User className="w-3.5 h-3.5 text-primary" />
                <span>Account Identity</span>
              </div>
              <div className="text-sm font-semibold text-foreground font-mono">
                {event.user?.name || 'SYSTEM'}
              </div>
              <div className="text-xs text-muted-foreground font-mono">
                Domain: {event.user?.domain || 'LOCAL'}
              </div>
            </div>
          </div>

          {/* Process Telemetry */}
          {event.process && (
            <div className="p-4 rounded-xl bg-card border border-border space-y-3 shadow-sm">
              <div className="flex items-center space-x-1.5 text-xs font-semibold text-foreground">
                <Cpu className="w-4 h-4 text-emerald-500" />
                <span>Process Execution Details</span>
              </div>
              <div className="space-y-2 text-xs">
                <div>
                  <span className="text-muted-foreground block mb-0.5">Command Line:</span>
                  <div className="p-2.5 rounded-lg bg-muted/50 border border-border font-mono text-emerald-600 dark:text-emerald-400 text-xs break-all">
                    {event.process.command_line || event.process.name}
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2 text-muted-foreground">
                  <div>
                    <span className="text-muted-foreground">Process Path: </span>
                    <span className="text-foreground font-mono break-all">{event.process.path || 'N/A'}</span>
                  </div>
                  <div>
                    <span className="text-muted-foreground">PID / Parent: </span>
                    <span className="text-foreground font-mono">{event.process.pid || 'N/A'} / {event.process.parent_name || 'N/A'}</span>
                  </div>
                </div>
                {event.process.hash_sha256 && (
                  <div>
                    <span className="text-muted-foreground block mb-0.5">SHA-256 Hash:</span>
                    <span className="font-mono text-[11px] text-foreground break-all">{event.process.hash_sha256}</span>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Network Telemetry */}
          {event.network && (
            <div className="p-4 rounded-xl bg-card border border-border space-y-2 shadow-sm">
              <div className="flex items-center space-x-1.5 text-xs font-semibold text-foreground">
                <Network className="w-4 h-4 text-purple-500" />
                <span>Network Activity</span>
              </div>
              <div className="grid grid-cols-2 gap-2 text-xs text-muted-foreground">
                <div>
                  <span className="text-muted-foreground">Source: </span>
                  <span className="text-foreground font-mono">{event.network.source_ip || 'N/A'}</span>
                </div>
                <div>
                  <span className="text-muted-foreground">Destination: </span>
                  <span className="text-foreground font-mono">
                    {event.network.destination_ip || 'N/A'}:{event.network.destination_port || ''}
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* Raw Normalized CES JSON */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider flex items-center space-x-1.5">
                <Terminal className="w-4 h-4 text-primary" />
                <span>Full Normalized CES JSON</span>
              </span>
              <button
                type="button"
                onClick={handleCopyJson}
                className="inline-flex items-center space-x-1.5 px-3 py-1 rounded-lg border border-border bg-card hover:bg-muted text-foreground text-xs font-medium transition"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? 'Copied' : 'Copy JSON'}</span>
              </button>
            </div>
            <div className="p-4 rounded-xl bg-muted/40 border border-border text-primary font-mono text-xs overflow-x-auto max-h-80">
              <pre>{JSON.stringify(event, null, 2)}</pre>
            </div>
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
};
