import React, { useState, useEffect } from 'react';
import {
  X,
  Save,
  Trash2,
  AlertCircle,
  Sliders,
  Shield,
  Code2,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../toast/ToastContext';
import { createDetectionRule, updateDetectionRule } from '../../services/api';
import {
  IDetectionRule,
  RuleSeverity,
  RuleStatus,
  RuleType,
  IMitreTechnique,
} from '../../types/detection';

interface RuleEditorModalProps {
  ruleToEdit: IDetectionRule | null;
  isOpen: boolean;
  onClose: () => void;
  onSaved: (rule: IDetectionRule) => void;
}

export const RuleEditorModal: React.FC<RuleEditorModalProps> = ({
  ruleToEdit,
  isOpen,
  onClose,
  onSaved,
}) => {
  const { authFetch } = useAuth();
  const { toast } = useToast();

  const isEditing = !!ruleToEdit;

  // Form State
  const [ruleId, setRuleId] = useState('');
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [severity, setSeverity] = useState<RuleSeverity>('HIGH');
  const [status, setStatus] = useState<RuleStatus>('ENABLED');
  const [ruleType, setRuleType] = useState<RuleType>('SINGLE_EVENT');
  const [confidence, setConfidence] = useState(85);
  const [suppressionWindow, setSuppressionWindow] = useState(300);
  const [changeSummary, setChangeSummary] = useState('');

  // MITRE Techniques
  const [mitreTechniques, setMitreTechniques] = useState<IMitreTechnique[]>([]);
  const [newTactic, setNewTactic] = useState('Execution');
  const [newTechId, setNewTechId] = useState('');
  const [newTechName, setNewTechName] = useState('');

  // Logic fields
  const [conditionsJson, setConditionsJson] = useState('{\n  "process.name": { "contains": "mimikatz" }\n}');
  const [exceptionsJson, setExceptionsJson] = useState('[]');
  const [windowSeconds, setWindowSeconds] = useState(60);
  const [thresholdCount, setThresholdCount] = useState(5);
  const [groupByFields, setGroupByFields] = useState('user.name, host.hostname');

  const [jsonError, setJsonError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (ruleToEdit) {
      setRuleId(ruleToEdit.rule_id);
      setName(ruleToEdit.name);
      setDescription(ruleToEdit.description || '');
      setSeverity(ruleToEdit.severity);
      setStatus(ruleToEdit.status);
      setRuleType(ruleToEdit.rule_type);
      setConfidence(ruleToEdit.confidence || 80);
      setSuppressionWindow(ruleToEdit.suppression_window_sec || 300);
      setMitreTechniques(ruleToEdit.mitre_techniques || []);
      setConditionsJson(JSON.stringify(ruleToEdit.detection_logic?.query_conditions || {}, null, 2));
      setExceptionsJson(JSON.stringify(ruleToEdit.detection_logic?.exceptions || [], null, 2));
      setWindowSeconds(ruleToEdit.detection_logic?.window_seconds || 60);
      setThresholdCount(ruleToEdit.detection_logic?.threshold_count || 5);
      setGroupByFields(ruleToEdit.detection_logic?.group_by_fields?.join(', ') || 'user.name, host.hostname');
      setChangeSummary('');
    } else {
      setRuleId(`RULE-2026-${Math.floor(1000 + Math.random() * 9000)}`);
      setName('');
      setDescription('');
      setSeverity('HIGH');
      setStatus('ENABLED');
      setRuleType('SINGLE_EVENT');
      setConfidence(85);
      setSuppressionWindow(300);
      setMitreTechniques([]);
      setConditionsJson('{\n  "process.name": { "contains": "mimikatz" }\n}');
      setExceptionsJson('[]');
      setWindowSeconds(60);
      setThresholdCount(5);
      setGroupByFields('user.name, host.hostname');
      setChangeSummary('');
    }
    setJsonError(null);
  }, [ruleToEdit, isOpen]);

  if (!isOpen) return null;

  const handleAddMitre = () => {
    if (!newTechId.trim() || !newTechName.trim()) {
      toast.error('Technique ID and Name are required.', 'Validation');
      return;
    }
    setMitreTechniques([
      ...mitreTechniques,
      {
        tactic: newTactic,
        technique_id: newTechId.trim().toUpperCase(),
        technique_name: newTechName.trim(),
      },
    ]);
    setNewTechId('');
    setNewTechName('');
  };

  const handleRemoveMitre = (idx: number) => {
    setMitreTechniques(mitreTechniques.filter((_, i) => i !== idx));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setJsonError(null);

    let parsedConditions: any;
    let parsedExceptions: any;

    try {
      parsedConditions = JSON.parse(conditionsJson);
    } catch (err: any) {
      setJsonError(`Conditions JSON Error: ${err.message}`);
      return;
    }

    try {
      parsedExceptions = JSON.parse(exceptionsJson);
      if (!Array.isArray(parsedExceptions)) {
        setJsonError('Exceptions must be a JSON array of condition objects.');
        return;
      }
    } catch (err: any) {
      setJsonError(`Exceptions JSON Error: ${err.message}`);
      return;
    }

    const payload: any = {
      rule_id: ruleId,
      name,
      description,
      severity,
      status,
      rule_type: ruleType,
      confidence: Number(confidence),
      suppression_window_sec: Number(suppressionWindow),
      mitre_techniques: mitreTechniques,
      detection_logic: {
        query_conditions: parsedConditions,
        exceptions: parsedExceptions,
        window_seconds: Number(windowSeconds),
        threshold_count: Number(thresholdCount),
        group_by_fields: groupByFields.split(',').map((f) => f.trim()).filter(Boolean),
      },
    };

    if (isEditing) {
      payload.change_summary = changeSummary.trim() || `Updated rule logic and parameters to v${(ruleToEdit.version || 1) + 1}`;
    }

    setIsSubmitting(true);
    try {
      let result: IDetectionRule;
      if (isEditing) {
        result = await updateDetectionRule(authFetch, ruleToEdit._id, payload);
        toast.success(`Rule ${result.name} updated to v${result.version}.`, 'Rule Updated');
      } else {
        result = await createDetectionRule(authFetch, payload);
        toast.success(`Rule ${result.name} created successfully.`, 'Rule Created');
      }
      onSaved(result);
      onClose();
    } catch (err: any) {
      toast.error(err.message || 'Failed to save rule', 'Save Failed');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-3xl bg-card border border-border rounded-2xl shadow-2xl flex flex-col max-h-[90vh] overflow-hidden text-foreground">
        {/* Header */}
        <div className="p-6 border-b border-border bg-muted/40 flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="p-2.5 rounded-xl bg-primary/10 text-primary border border-primary/20">
              <Sliders className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-foreground tracking-tight">
                {isEditing ? `Edit Rule: ${ruleToEdit.name}` : 'Create Detection Rule'}
              </h2>
              <p className="text-xs text-muted-foreground">
                {isEditing
                  ? `Editing version ${ruleToEdit.version || 1}. Changes create a snapshot with 1-click restore.`
                  : 'Define a declarative correlation rule evaluated against normalized CES telemetry.'}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 text-muted-foreground hover:text-foreground rounded-lg hover:bg-muted transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-6">
          {jsonError && (
            <div className="p-4 rounded-xl bg-red-500/10 border border-red-500/30 text-red-500 text-xs flex items-center space-x-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{jsonError}</span>
            </div>
          )}

          {/* Section 1: Basic Metadata */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-muted-foreground mb-1">Rule ID</label>
              <input
                type="text"
                value={ruleId}
                onChange={(e) => setRuleId(e.target.value)}
                required
                className="w-full px-3 py-2 rounded-xl bg-muted/50 border border-border text-foreground text-xs font-mono focus:border-primary focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-muted-foreground mb-1">Rule Name</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                placeholder="e.g. LSASS Memory Injection Attempt"
                className="w-full px-3 py-2 rounded-xl bg-muted/50 border border-border text-foreground text-xs focus:border-primary focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-muted-foreground mb-1">Description</label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={2}
              placeholder="Detailed explanation of the attack behavior and remediation steps..."
              className="w-full px-3 py-2 rounded-xl bg-muted/50 border border-border text-foreground text-xs focus:border-primary focus:outline-none"
            />
          </div>

          {/* Section 2: Severity, Status, Rule Type, Confidence */}
          <div className="grid grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-semibold text-muted-foreground mb-1">Severity</label>
              <select
                value={severity}
                onChange={(e) => setSeverity(e.target.value as RuleSeverity)}
                className="w-full px-3 py-2 rounded-xl bg-muted/50 border border-border text-foreground text-xs focus:border-primary focus:outline-none"
              >
                <option value="CRITICAL">CRITICAL</option>
                <option value="HIGH">HIGH</option>
                <option value="MEDIUM">MEDIUM</option>
                <option value="LOW">LOW</option>
                <option value="INFORMATIONAL">INFORMATIONAL</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-muted-foreground mb-1">Status</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as RuleStatus)}
                className="w-full px-3 py-2 rounded-xl bg-muted/50 border border-border text-foreground text-xs focus:border-primary focus:outline-none"
              >
                <option value="ENABLED">ENABLED</option>
                <option value="TESTING">TESTING (Dry-run)</option>
                <option value="DISABLED">DISABLED</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-muted-foreground mb-1">Rule Type</label>
              <select
                value={ruleType}
                onChange={(e) => setRuleType(e.target.value as RuleType)}
                className="w-full px-3 py-2 rounded-xl bg-muted/50 border border-border text-foreground text-xs focus:border-primary focus:outline-none"
              >
                <option value="SINGLE_EVENT">SINGLE_EVENT</option>
                <option value="THRESHOLD_WINDOW">THRESHOLD_WINDOW</option>
                <option value="CROSS_ENDPOINT">CROSS_ENDPOINT</option>
                <option value="MULTI_EVENT">MULTI_EVENT</option>
                <option value="SEQUENCE">SEQUENCE</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-muted-foreground mb-1">Confidence (%)</label>
              <input
                type="number"
                min={0}
                max={100}
                value={confidence}
                onChange={(e) => setConfidence(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-xl bg-muted/50 border border-border text-foreground text-xs font-mono focus:border-primary focus:outline-none"
              />
            </div>
          </div>

          {/* Section 3: Threshold & Suppression Windows */}
          {(ruleType === 'THRESHOLD_WINDOW' || ruleType === 'CROSS_ENDPOINT') && (
            <div className="p-4 rounded-xl bg-muted/30 border border-border space-y-4">
              <h4 className="text-xs font-semibold text-primary uppercase tracking-wider">
                Correlation Window & Threshold Parameters
              </h4>
              <div className="grid grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs text-muted-foreground mb-1">Threshold Event Count</label>
                  <input
                    type="number"
                    min={1}
                    value={thresholdCount}
                    onChange={(e) => setThresholdCount(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl bg-card border border-border text-foreground text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs text-muted-foreground mb-1">Sliding Window (Seconds)</label>
                  <input
                    type="number"
                    min={1}
                    value={windowSeconds}
                    onChange={(e) => setWindowSeconds(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl bg-card border border-border text-foreground text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs text-muted-foreground mb-1">Group By Fields</label>
                  <input
                    type="text"
                    value={groupByFields}
                    onChange={(e) => setGroupByFields(e.target.value)}
                    placeholder="user.name, host.hostname"
                    className="w-full px-3 py-2 rounded-xl bg-card border border-border text-foreground text-xs font-mono"
                  />
                </div>
              </div>
            </div>
          )}

          {/* Section 4: MITRE ATT&CK Techniques */}
          <div className="space-y-3">
            <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider flex items-center space-x-1.5">
              <Shield className="w-4 h-4 text-primary" />
              <span>MITRE ATT&CK Alignment</span>
            </h4>
            <div className="flex items-center space-x-2">
              <input
                type="text"
                placeholder="Tactic (e.g. Credential Access)"
                value={newTactic}
                onChange={(e) => setNewTactic(e.target.value)}
                className="w-1/3 px-3 py-2 rounded-xl bg-muted/50 border border-border text-xs text-foreground"
              />
              <input
                type="text"
                placeholder="Technique ID (e.g. T1003.001)"
                value={newTechId}
                onChange={(e) => setNewTechId(e.target.value)}
                className="w-1/4 px-3 py-2 rounded-xl bg-muted/50 border border-border text-xs font-mono text-foreground"
              />
              <input
                type="text"
                placeholder="Technique Name (e.g. LSASS Memory)"
                value={newTechName}
                onChange={(e) => setNewTechName(e.target.value)}
                className="flex-1 px-3 py-2 rounded-xl bg-muted/50 border border-border text-xs text-foreground"
              />
              <button
                type="button"
                onClick={handleAddMitre}
                className="px-3 py-2 rounded-xl border border-border bg-card hover:bg-muted text-foreground text-xs font-medium transition"
              >
                Add
              </button>
            </div>

            {mitreTechniques.length > 0 && (
              <div className="space-y-2">
                {mitreTechniques.map((tech, idx) => (
                  <div
                    key={idx}
                    className="p-2.5 rounded-lg bg-card border border-border flex items-center justify-between text-xs shadow-sm"
                  >
                    <div className="flex items-center space-x-2">
                      <span className="font-mono text-primary font-semibold">{tech.technique_id}</span>
                      <span className="text-foreground">{tech.technique_name}</span>
                      <span className="text-muted-foreground">({tech.tactic})</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRemoveMitre(idx)}
                      className="text-muted-foreground hover:text-red-500 transition"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Section 5: Query Conditions JSON */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider flex items-center space-x-1.5">
                <Code2 className="w-4 h-4 text-emerald-500" />
                <span>Detection Conditions (CES JSON)</span>
              </label>
              <span className="text-[11px] text-muted-foreground">
                Supports and, or, not, regex, in, contains, gte, lte
              </span>
            </div>
            <textarea
              value={conditionsJson}
              onChange={(e) => setConditionsJson(e.target.value)}
              rows={6}
              className="w-full px-3 py-2 rounded-xl bg-muted/40 border border-border text-emerald-600 dark:text-emerald-400 font-mono text-xs focus:border-primary focus:outline-none"
            />
          </div>

          {/* Section 6: Exceptions / Exclusions JSON */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-amber-500 uppercase tracking-wider flex items-center space-x-1.5">
                <AlertCircle className="w-4 h-4 text-amber-500" />
                <span>Rule Exceptions / Exclusions (JSON Array)</span>
              </label>
              <span className="text-[11px] text-muted-foreground">
                Matching events in this list will be suppressed
              </span>
            </div>
            <textarea
              value={exceptionsJson}
              onChange={(e) => setExceptionsJson(e.target.value)}
              rows={3}
              placeholder="[]"
              className="w-full px-3 py-2 rounded-xl bg-muted/40 border border-border text-amber-500 font-mono text-xs focus:border-primary focus:outline-none"
            />
          </div>

          {/* Change Summary (if editing) */}
          {isEditing && (
            <div>
              <label className="block text-xs font-semibold text-primary mb-1">
                Version Change Summary (Saved to snapshot history)
              </label>
              <input
                type="text"
                value={changeSummary}
                onChange={(e) => setChangeSummary(e.target.value)}
                placeholder="e.g. Refined regex pattern to suppress legitimate administrator powershell scripts"
                className="w-full px-3 py-2 rounded-xl bg-muted/50 border border-primary/30 text-foreground text-xs focus:border-primary focus:outline-none"
              />
            </div>
          )}

          {/* Footer Actions */}
          <div className="pt-4 border-t border-border flex items-center justify-end space-x-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-border bg-card hover:bg-muted text-foreground text-xs font-semibold transition"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex items-center space-x-2 px-5 py-2 rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-bold transition shadow-sm disabled:opacity-50"
            >
              <Save className="w-4 h-4" />
              <span>{isSubmitting ? 'Saving...' : isEditing ? 'Update & Snapshot' : 'Create Rule'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
