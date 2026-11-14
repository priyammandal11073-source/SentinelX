import React from 'react';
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
          <div className="flex items-center rounded-xl bg-muted/60 p-1 border border-border">
            <button
              type="button"
              onClick={() => handleGroupOperatorChange('AND')}
              className={`px-3 py-1 rounded-lg text-xs font-bold transition ${
                query.group_operator === 'AND'
                  ? 'bg-primary text-primary-foreground shadow-sm'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              AND (Match All)
            </button>
            <button
              type="button"
              onClick={() => handleGroupOperatorChange('OR')}
              className={`px-3 py-1 rounded-lg text-xs font-bold transition ${
                query.group_operator === 'OR'
                  ? 'bg-primary text-primary-foreground shadow-sm'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              OR (Match Any)
            </button>
          </div>

          <div className="flex items-center space-x-1.5 text-xs text-muted-foreground">
            <Clock className="w-3.5 h-3.5" />
            <select
              value={query.time_range || '24h'}
              onChange={(e) => handleTimeRangeChange(e.target.value)}
              className="px-2.5 py-1 rounded-lg bg-muted/60 border border-border text-xs text-foreground focus:outline-none"
            >
              <option value="15m">Last 15 minutes</option>
              <option value="1h">Last 1 hour</option>
              <option value="24h">Last 24 hours</option>
              <option value="7d">Last 7 days</option>
              <option value="30d">Last 30 days</option>
            </select>
          </div>
        </div>

        <div className="flex items-center space-x-2">
          <button
            type="button"
            onClick={onOpenSavedQueries}
            className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-xl border border-border bg-card hover:bg-muted text-foreground text-xs font-semibold transition"
          >
            <Bookmark className="w-3.5 h-3.5 text-amber-500" />
            <span>Saved Hunts</span>
          </button>
          <button
            type="button"
            onClick={onOpenSaveModal}
            className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-xl border border-border bg-card hover:bg-muted text-foreground text-xs font-semibold transition"
          >
            <SlidersHorizontal className="w-3.5 h-3.5 text-primary" />
            <span>Save Query</span>
          </button>
          <button
            type="button"
            onClick={handleReset}
            className="p-1.5 rounded-xl border border-border bg-card hover:bg-muted text-muted-foreground hover:text-foreground transition"
            title="Reset Filters"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Conditions Rows */}
      <div className="space-y-2.5">
        {query.conditions.map((condition, idx) => (
          <div
            key={idx}
            className="flex items-center gap-2 p-2 rounded-xl bg-muted/30 border border-border"
          >
            {/* Field Dropdown */}
            <select
              value={condition.field}
              onChange={(e) => handleUpdateCondition(idx, { field: e.target.value })}
              className="w-1/3 px-3 py-1.5 rounded-lg bg-card border border-border text-xs text-primary font-mono font-medium focus:outline-none"
            >
              {CES_ALLOWED_FIELDS.map((f) => (
                <option key={f.field} value={f.field}>
                  {f.label}
                </option>
              ))}
            </select>

            {/* Operator Dropdown */}
            <select
              value={condition.operator}
              onChange={(e) => handleUpdateCondition(idx, { operator: e.target.value as HuntOperator })}
              className="w-1/4 px-3 py-1.5 rounded-lg bg-card border border-border text-xs text-foreground font-medium focus:outline-none"
            >
              {HUNT_OPERATORS.map((op) => (
                <option key={op.operator} value={op.operator}>
                  {op.label}
                </option>
              ))}
            </select>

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
                className="flex-1 px-3 py-1.5 rounded-lg bg-card border border-border text-xs text-foreground font-mono placeholder:text-muted-foreground focus:border-primary focus:outline-none"
              />
            ) : (
              <div className="flex-1 px-3 py-1.5 text-xs text-muted-foreground italic">
                Checks presence of field
              </div>
            )}

            {/* Remove Condition */}
            <button
              type="button"
              onClick={() => handleRemoveCondition(idx)}
              disabled={query.conditions.length <= 1}
              className="p-1.5 text-muted-foreground hover:text-red-500 transition disabled:opacity-30 disabled:hover:text-muted-foreground"
              title="Remove condition"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        ))}
      </div>

      {/* Bottom Bar: Add Condition & Execute */}
      <div className="flex items-center justify-between pt-2">
        <button
          type="button"
          onClick={handleAddCondition}
          className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-xl border border-border bg-card hover:bg-muted text-foreground text-xs font-semibold transition"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Add Condition</span>
        </button>

        <button
          type="button"
          onClick={onExecute}
          disabled={isExecuting}
          className="inline-flex items-center space-x-2 px-6 py-2 rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-bold transition shadow-sm active:scale-[0.98] disabled:opacity-50"
        >
          <Play className="w-3.5 h-3.5 fill-current" />
          <span>{isExecuting ? 'Hunting...' : 'Run Hunt Query'}</span>
        </button>
      </div>
    </div>
  );
};
