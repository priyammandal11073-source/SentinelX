import React from 'react';
import { motion } from 'motion/react';
import { X, Shield, Clock, Terminal, User, Globe, FileCode } from 'lucide-react';
import { AuditLogEntry } from '../../types/admin';
import { drawerBackdropVariants, drawerPanelVariants, useReducedMotionPreference, getAccessibleVariants } from '../../lib/motion';

interface AuditMetadataDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  log: AuditLogEntry | null;
}

export const AuditMetadataDrawer: React.FC<AuditMetadataDrawerProps> = ({
  isOpen,
  onClose,
  log,
}) => {
  const isReduced = useReducedMotionPreference();
  if (!isOpen || !log) return null;

  return (
    <motion.div
      variants={getAccessibleVariants(drawerBackdropVariants, isReduced)}
      initial="initial"
      animate="animate"
      exit="exit"
      onClick={onClose}
      className="fixed inset-0 z-50 flex justify-end bg-black/60 backdrop-blur-sm"
    >
      <motion.div
        variants={getAccessibleVariants(drawerPanelVariants, isReduced)}
        initial="initial"
        animate="animate"
        exit="exit"
        onClick={(e) => e.stopPropagation()}
        className="bg-card border-l border-border w-full max-w-xl h-full shadow-2xl flex flex-col"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-border bg-muted/40">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-lg bg-primary/10 text-primary">
              <Terminal className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-bold text-foreground">Audit Record Details</h3>
                <span
                  className={`px-2 py-0.5 rounded text-[10px] font-bold border ${
                    log.status === 'SUCCESS'
                      ? 'bg-emerald-500/10 text-emerald-500 border-emerald-500/20'
                      : 'bg-destructive/10 text-destructive border-destructive/20'
                  }`}
                >
                  {log.status}
                </span>
              </div>
              <p className="text-xs font-mono text-muted-foreground mt-0.5">
                {log.action}
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 rounded-md text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body Content */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5 text-xs">
          {/* Metadata Cards */}
          <div className="grid grid-cols-2 gap-3">
            <div className="p-3 rounded-lg border border-border bg-background space-y-1">
              <div className="text-[11px] text-muted-foreground flex items-center gap-1.5">
                <User className="h-3.5 w-3.5 text-primary" /> Actor
              </div>
              <div className="font-bold text-foreground text-sm">
                {log.actor.username}
              </div>
              <div className="font-mono text-[10px] text-muted-foreground">
                Role: {log.actor.role || 'UNKNOWN'}
              </div>
            </div>

            <div className="p-3 rounded-lg border border-border bg-background space-y-1">
              <div className="text-[11px] text-muted-foreground flex items-center gap-1.5">
                <Globe className="h-3.5 w-3.5 text-primary" /> Network Origin
              </div>
              <div className="font-mono font-bold text-foreground text-sm">
                {log.actor.ip_address}
              </div>
              <div className="text-[10px] text-muted-foreground truncate" title={log.actor.user_agent}>
                {log.actor.user_agent || 'Unknown UA'}
              </div>
            </div>
          </div>

          {/* Target Resource */}
          <div className="p-3 rounded-lg border border-border bg-background space-y-1.5">
            <div className="text-[11px] text-muted-foreground flex items-center gap-1.5">
              <Shield className="h-3.5 w-3.5 text-primary" /> Target Resource
            </div>
            <div className="flex items-center gap-2 font-mono">
              <span className="px-2 py-0.5 rounded bg-muted text-foreground font-semibold">
                {log.target_resource.collection_name}
              </span>
              <span className="text-muted-foreground truncate">
                ID: {log.target_resource.resource_id}
              </span>
            </div>
            <div className="text-[11px] text-muted-foreground flex items-center gap-1 pt-1">
              <Clock className="h-3 w-3" /> Timestamp:{' '}
              <span className="font-mono font-medium text-foreground">
                {new Date(log.timestamp).toLocaleString()} ({new Date(log.timestamp).toISOString()})
              </span>
            </div>
          </div>

          {/* Change Delta */}
          {log.change_delta && (
            <div className="space-y-2">
              <div className="flex items-center gap-1.5 font-bold text-foreground">
                <FileCode className="h-4 w-4 text-primary" />
                <span>State Mutation Delta (Before / After)</span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {log.change_delta.before && (
                  <div className="space-y-1">
                    <span className="text-[11px] font-semibold text-rose-500">Before:</span>
                    <pre className="p-3 rounded-lg border border-border bg-muted/40 font-mono text-[10px] overflow-x-auto text-foreground max-h-60">
                      {JSON.stringify(log.change_delta.before, null, 2)}
                    </pre>
                  </div>
                )}

                {log.change_delta.after && (
                  <div className="space-y-1">
                    <span className="text-[11px] font-semibold text-emerald-500">After:</span>
                    <pre className="p-3 rounded-lg border border-border bg-muted/40 font-mono text-[10px] overflow-x-auto text-foreground max-h-60">
                      {JSON.stringify(log.change_delta.after, null, 2)}
                    </pre>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Additional Metadata */}
          {log.metadata && Object.keys(log.metadata).length > 0 && (
            <div className="space-y-2">
              <div className="flex items-center gap-1.5 font-bold text-foreground">
                <FileCode className="h-4 w-4 text-primary" />
                <span>Execution Metadata</span>
              </div>
              <pre className="p-3 rounded-lg border border-border bg-muted/40 font-mono text-[10px] overflow-x-auto text-foreground max-h-60">
                {JSON.stringify(log.metadata, null, 2)}
              </pre>
            </div>
          )}
        </div>
      </motion.div>
    </motion.div>
  );
};
