import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Plus,
  Trash2,
  Clock,
  Bookmark,
  RotateCcw,
  Play,
  SlidersHorizontal,
} from 'lucide-react';
import { IHuntCondition, IStructuredHuntQuery, HuntOperator } from '../../types/detection';
import { useReducedMotionPreference } from '../../lib/motion';
import { AnimatedSelect } from '../common';
import { cn } from '../../lib/utils';

interface VisualQueryBuilderProps {
  query: IStructuredHuntQuery;
  onChange: (query: IStructuredHuntQuery) => void;
  onExecute: () => void;
  onOpenSaveModal: () => void;
  onOpenSavedQueries: () => void;
  isExecuting: boolean;
}

export const CES_ALLOWED_FIELDS = [
  { field: 'process.name', label: 'Process Name (process.name)' },
  { field: 'process.command_line', label: 'Command Line (process.command_line)' },
  { field: 'process.path', label: 'Process Path (process.path)' },
  { field: 'process.parent_name', label: 'Parent Process (process.parent_name)' },
  { field: 'process.hash_sha256', label: 'SHA-256 Hash (process.hash_sha256)' },
  { field: 'user.name', label: 'User Name (user.name)' },
  { field: 'user.domain', label: 'User Domain (user.domain)' },
  { field: 'host.hostname', label: 'Host Name (host.hostname)' },
  { field: 'host.ip', label: 'Host IP (host.ip)' },
  { field: 'host.os', label: 'Operating System (host.os)' },
  { field: 'event.code', label: 'Event Code (event.code)' },
  { field: 'event.action', label: 'Event Action (event.action)' },
  { field: 'event.category', label: 'Event Category (event.category)' },
  { field: 'event.severity', label: 'Event Severity (event.severity)' },
  { field: 'network.source_ip', label: 'Source IP (network.source_ip)' },
  { field: 'network.destination_ip', label: 'Destination IP (network.destination_ip)' },
  { field: 'network.destination_port', label: 'Destination Port (network.destination_port)' },
  { field: 'network.protocol', label: 'Protocol (network.protocol)' },
  { field: 'message', label: 'Log Message (message)' },
];

export const HUNT_OPERATORS: Array<{ operator: HuntOperator; label: string }> = [
  { operator: 'eq', label: 'equals (=)' },
  { operator: 'neq', label: 'does not equal (!=)' },
  { operator: 'contains', label: 'contains' },
  { operator: 'startswith', label: 'starts with' },
  { operator: 'endswith', label: 'ends with' },
  { operator: 'gt', label: 'greater than (>)' },
  { operator: 'gte', label: 'greater or equal (>=)' },
  { operator: 'lt', label: 'less than (<)' },
  { operator: 'lte', label: 'less or equal (<=)' },
  { operator: 'exists', label: 'field exists' },
];

export const VisualQueryBuilder: React.FC<VisualQueryBuilderProps> = ({
  query,
  onChange,
  onExecute,
  onOpenSaveModal,
  onOpenSavedQueries,
  isExecuting,
}) => {
  const isReduced = useReducedMotionPreference();

  const handleGroupOperatorChange = (op: 'AND' | 'OR') => {
    onChange({ ...query, group_operator: op });
  };

  const handleTimeRangeChange = (range: string) => {
    onChange({ ...query, time_range: range });
  };

  const handleAddCondition = () => {
    const newCond: IHuntCondition = {
      field: 'process.name',
      operator: 'contains',
      value: '',
    };
    onChange({
      ...query,
      conditions: [...query.conditions, newCond],
    });
  };

  const handleUpdateCondition = (index: number, updates: Partial<IHuntCondition>) => {
    const updated = query.conditions.map((c, i) => (i === index ? { ...c, ...updates } : c));
    onChange({ ...query, conditions: updated });
  };

  const handleRemoveCondition = (index: number) => {
    const filtered = query.conditions.filter((_, i) => i !== index);
    onChange({ ...query, conditions: filtered });
  };

  const handleReset = () => {
    onChange({
      group_operator: 'AND',
      conditions: [{ field: 'event.category', operator: 'eq', value: 'process' }],
      time_range: '24h',
    });
  };

  return (
    <div className="p-5 rounded-2xl bg-card border border-border shadow-sm backdrop-blur-md space-y-4">
      {/* Top Controls: Logic Group & Time Range & Saved Queries */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-border">
        <div className="flex items-center space-x-3">
          <div className="relative flex items-center rounded-xl bg-muted/60 p-1 border border-border">
            <motion.button
              whileHover={{ scale: 1.03 }}
              whileTap={{ scale: 0.95 }}
              type="button"
              onClick={() => handleGroupOperatorChange('AND')}
              className={cn(
                "relative z-10 px-3 py-1 rounded-lg text-xs font-mono font-bold transition-colors cursor-pointer select-none",
                query.group_operator === 'AND'
                  ? 'text-white'
                  : 'text-muted-foreground hover:text-foreground'
              )}
            >
              {query.group_operator === 'AND' && (
                <motion.div
                  layoutId="hunt-operator-pill"
                  className="absolute inset-0 z-[-1] rounded-lg bg-[#E52D20] dark:bg-[#F04444] shadow-xs"
                  transition={{ type: 'spring', stiffness: 500, damping: 35 }}
                />
              )}
              AND (Match All)
            </motion.button>
            <motion.button
              whileHover={{ scale: 1.03 }}
              whileTap={{ scale: 0.95 }}
              type="button"
              onClick={() => handleGroupOperatorChange('OR')}
              className={cn(
                "relative z-10 px-3 py-1 rounded-lg text-xs font-mono font-bold transition-colors cursor-pointer select-none",
                query.group_operator === 'OR'
                  ? 'text-white'
                  : 'text-muted-foreground hover:text-foreground'
              )}
            >
              {query.group_operator === 'OR' && (
                <motion.div
                  layoutId="hunt-operator-pill"
                  className="absolute inset-0 z-[-1] rounded-lg bg-[#E52D20] dark:bg-[#F04444] shadow-xs"
                  transition={{ type: 'spring', stiffness: 500, damping: 35 }}
                />
              )}
              OR (Match Any)
            </motion.button>
          </div>

          <div className="flex items-center space-x-1.5 text-xs text-muted-foreground font-mono">
            <Clock className="w-3.5 h-3.5" />
            <AnimatedSelect
              value={query.time_range || '24h'}
              onChange={handleTimeRangeChange}
              options={[
                { value: '15m', label: 'Last 15 minutes' },
                { value: '1h', label: 'Last 1 hour' },
                { value: '24h', label: 'Last 24 hours' },
                { value: '7d', label: 'Last 7 days' },
                { value: '30d', label: 'Last 30 days' },
              ]}
              className="w-36 font-sans"
              size="sm"
            />
          </div>
        </div>

        <div className="flex items-center space-x-2">
          <motion.button
            whileHover={isReduced ? {} : { scale: 1.03, y: -1 }}
            whileTap={isReduced ? {} : { scale: 0.96, y: 1 }}
            type="button"
            onClick={onOpenSavedQueries}
            className="group relative overflow-hidden inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-xl border border-border bg-card hover:bg-muted text-foreground text-xs font-semibold transition shadow-xs cursor-pointer"
          >
            <span className="absolute inset-0 w-full h-full bg-gradient-to-r from-transparent via-white/15 to-transparent -translate-x-full group-hover:translate-x-full transition-transform duration-700 pointer-events-none" />
            <Bookmark className="w-3.5 h-3.5 text-amber-500 relative z-10 transition-transform duration-200 group-hover:scale-110" />
            <span className="relative z-10">Saved Hunts</span>
          </motion.button>
          <motion.button
            whileHover={isReduced ? {} : { scale: 1.03, y: -1 }}
            whileTap={isReduced ? {} : { scale: 0.96, y: 1 }}
            type="button"
            onClick={onOpenSaveModal}
            className="group relative overflow-hidden inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-xl border border-border bg-card hover:bg-muted text-foreground text-xs font-semibold transition shadow-xs cursor-pointer"
          >
            <span className="absolute inset-0 w-full h-full bg-gradient-to-r from-transparent via-white/15 to-transparent -translate-x-full group-hover:translate-x-full transition-transform duration-700 pointer-events-none" />
            <SlidersHorizontal className="w-3.5 h-3.5 text-primary relative z-10 transition-transform duration-200 group-hover:rotate-45" />
            <span className="relative z-10">Save Query</span>
          </motion.button>
          <motion.button
            whileHover={isReduced ? {} : { scale: 1.05 }}
            whileTap={isReduced ? {} : { scale: 0.95 }}
            type="button"
            onClick={handleReset}
            className="group relative overflow-hidden p-1.5 rounded-xl border border-border bg-card hover:bg-muted text-muted-foreground hover:text-foreground transition shadow-xs cursor-pointer"
            title="Reset Filters"
          >
            <span className="absolute inset-0 w-full h-full bg-gradient-to-r from-transparent via-white/15 to-transparent -translate-x-full group-hover:translate-x-full transition-transform duration-700 pointer-events-none" />
            <RotateCcw className="w-3.5 h-3.5 relative z-10 transition-transform duration-300 group-hover:-rotate-90" />
          </motion.button>
        </div>
      </div>

      {/* Conditions Rows with Smooth Entrance/Exit Animations */}
      <div className="space-y-2.5">
        <AnimatePresence initial={false}>
          {query.conditions.map((condition, idx) => (
            <motion.div
              key={idx}
              layout
              initial={{ opacity: 0, y: -6, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -6, scale: 0.98 }}
              transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
              className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 p-2 rounded-xl bg-muted/30 border border-border"
            >
              {/* Field Dropdown */}
              <div className="w-full sm:w-1/3 min-w-0">
                <AnimatedSelect
                  value={condition.field}
                  onChange={(val) => handleUpdateCondition(idx, { field: val })}
                  options={CES_ALLOWED_FIELDS.map((f) => ({ value: f.field, label: f.label }))}
                  className="w-full font-mono text-primary text-xs"
                  size="sm"
                />
              </div>

              {/* Operator Dropdown */}
              <div className="w-full sm:w-1/4 min-w-0">
                <AnimatedSelect
                  value={condition.operator}
                  onChange={(val) => handleUpdateCondition(idx, { operator: val as HuntOperator })}
                  options={HUNT_OPERATORS.map((op) => ({ value: op.operator, label: op.label }))}
                  className="w-full text-xs"
                  size="sm"
                />
              </div>

              {/* Value Input */}
              {condition.operator !== 'exists' ? (
                <input
                  type="text"
                  placeholder="Value..."
                  value={condition.value || ''}
                  onChange={(e) => handleUpdateCondition(idx, { value: e.target.value })}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') onExecute();
                  }}
                  className="w-full sm:flex-1 min-w-0 px-3 py-1.5 rounded-lg bg-white/80 dark:bg-[#11141C]/80 border border-[#E4E2DC] dark:border-[#292E3A] text-xs text-[#20232B] dark:text-[#F4F5F8] font-mono placeholder:text-[#646C7B] dark:placeholder:text-[#A6AFBF] focus:border-primary focus:outline-none"
                />
              ) : (
                <div className="w-full sm:flex-1 min-w-0 px-3 py-1.5 text-xs text-muted-foreground italic">
                  Checks presence of field
                </div>
              )}

              {/* Remove Condition */}
              <motion.button
                whileHover={{ scale: 1.1 }}
                whileTap={{ scale: 0.95 }}
                type="button"
                onClick={() => handleRemoveCondition(idx)}
                disabled={query.conditions.length <= 1}
                className="p-1.5 text-muted-foreground hover:text-red-500 transition disabled:opacity-30 disabled:hover:text-muted-foreground cursor-pointer"
                title="Remove condition"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </motion.button>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>

      {/* Bottom Bar: Add Condition & Execute */}
      <div className="flex items-center justify-between pt-2">
        <motion.button
          whileHover={isReduced ? {} : { scale: 1.03, y: -1 }}
          whileTap={isReduced ? {} : { scale: 0.96, y: 1 }}
          type="button"
          onClick={handleAddCondition}
          className="group relative overflow-hidden inline-flex items-center space-x-1.5 px-3.5 py-1.5 rounded-xl border border-border bg-card hover:bg-muted text-foreground text-xs font-semibold transition shadow-xs cursor-pointer"
        >
          <span className="absolute inset-0 w-full h-full bg-gradient-to-r from-transparent via-white/15 to-transparent -translate-x-full group-hover:translate-x-full transition-transform duration-700 pointer-events-none" />
          <Plus className="w-3.5 h-3.5 relative z-10 transition-transform duration-200 group-hover:rotate-90 group-hover:scale-110" />
          <span className="relative z-10">Add Condition</span>
        </motion.button>

        <motion.button
          whileHover={isReduced ? {} : { scale: 1.03, y: -1 }}
          whileTap={isReduced ? {} : { scale: 0.96, y: 1 }}
          type="button"
          onClick={onExecute}
          disabled={isExecuting}
          className="group relative overflow-hidden inline-flex items-center space-x-2 px-6 py-2 rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-bold transition shadow-sm active:scale-[0.98] disabled:opacity-50 cursor-pointer"
        >
          <span className="absolute inset-0 w-full h-full bg-gradient-to-r from-transparent via-white/20 to-transparent -translate-x-full group-hover:translate-x-full transition-transform duration-700 pointer-events-none" />
          <Play className="w-3.5 h-3.5 fill-current relative z-10 transition-transform duration-200 group-hover:scale-110" />
          <span className="relative z-10">{isExecuting ? 'Hunting...' : 'Run Hunt Query'}</span>
        </motion.button>
      </div>
    </div>
  );
};
