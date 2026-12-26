import { DetectionRule, IDetectionRule, RuleSeverity, RuleStatus, RuleType, IRuleVersionSnapshot } from '../models/DetectionRule.js';
import { Alert } from '../models/Alert.js';
import { ApiError } from '../utils/errors.js';
import { recordAudit } from './auditService.js';
import { env } from '../config/env.js';
import {
  escapeRegex,
  compileSafeRuleRegex,
  MAX_RULE_REGEX_TEST_INPUT_LENGTH,
} from '../utils/regex.js';

async function notifyDetectionRuleReload(): Promise<void> {
  if (env.NODE_ENV === 'test' || !env.DETECTION_SERVICE_URL) {
    return;
  }
  try {
    const url = `${env.DETECTION_SERVICE_URL.replace(/\/$/, '')}/internal/rules/reload`;
    await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Internal-Service-Key': env.INTERNAL_SERVICE_KEY || '',
      },
      signal: AbortSignal.timeout(2_000),
    });
  } catch (err: any) {
    console.warn('[RuleService] Detection engine rule reload notification failed:', err?.message || err);
  }
}

const MAX_RULE_VERSION_HISTORY = 50;
const DANGEROUS_CONDITION_PATTERNS: Array<{ label: string; pattern: RegExp }> = [
  { label: 'eval(', pattern: /\beval\s*\(/i },
  { label: 'exec(', pattern: /\bexec\s*\(/i },
  { label: '__import__', pattern: /__import__/i },
  { label: 'process.mainmodule', pattern: /process\.mainmodule/i },
  { label: 'require(', pattern: /\brequire\s*\(/i },
  { label: 'child_process', pattern: /child_process/i },
  { label: 'system(', pattern: /\bsystem\s*\(/i },
];

export interface ListRulesFilter {
  status?: RuleStatus;
  severity?: RuleSeverity;
  rule_type?: RuleType;
  mitre_technique?: string;
  search?: string;
  limit?: number;
  skip?: number;
}

/**
 * Validates condition tree structure without eval/exec.
 */
function validateConditionTree(conditions: any): void {
  if (!conditions || typeof conditions !== 'object') {
    throw ApiError.badRequest('query_conditions must be a valid non-empty object');
  }

  const jsonStr = JSON.stringify(conditions);
  for (const { label, pattern } of DANGEROUS_CONDITION_PATTERNS) {
    if (pattern.test(jsonStr)) {
      throw ApiError.badRequest(`Forbidden dangerous pattern detected in rule query_conditions: ${label}`);
    }
  }
}

export async function listRules(filter: ListRulesFilter = {}) {
  const query: Record<string, any> = {};
  if (filter.status) query.status = filter.status;
  if (filter.severity) query.severity = filter.severity;
  if (filter.rule_type) query.rule_type = filter.rule_type;
  if (filter.mitre_technique) {
    query['mitre_techniques.technique_id'] = { $regex: escapeRegex(filter.mitre_technique), $options: 'i' };
  }
  if (filter.search && filter.search.trim()) {
    const s = escapeRegex(filter.search.trim());
    query.$or = [
      { rule_id: { $regex: s, $options: 'i' } },
      { name: { $regex: s, $options: 'i' } },
      { description: { $regex: s, $options: 'i' } },
    ];
  }

  const limit = Math.min(filter.limit || 100, 500);
  const skip = Math.max(filter.skip || 0, 0);

  const [rules, total] = await Promise.all([
    DetectionRule.find(query).sort({ created_at: -1 }).skip(skip).limit(limit),
    DetectionRule.countDocuments(query),
  ]);

  return {
    rules,
    total,
    limit,
    skip,
  };
}

export async function getRuleById(ruleId: string) {
  const rule = await DetectionRule.findOne({ rule_id: ruleId });
  if (!rule) {
    throw ApiError.notFound(`Detection rule with ID '${ruleId}' not found`);
  }

  // Fetch recent linked alerts for this rule
  const recentAlerts = await Alert.find({ rule_id: ruleId })
    .sort({ created_at: -1 })
    .limit(10)
    .lean();

  return {
    rule,
    recent_alerts: recentAlerts,
  };
}

export async function getActiveRules() {
  return DetectionRule.find({ status: { $in: ['ENABLED', 'TESTING'] } }).sort({ rule_id: 1 });
}

export async function createRule(
  data: {
    rule_id: string;
    name: string;
    description: string;
    severity: RuleSeverity;
    status?: RuleStatus;
    rule_type: RuleType;
    confidence?: number;
    detection_logic: {
      query_conditions: Record<string, any>;
      exceptions?: Array<Record<string, any>>;
      window_seconds?: number;
      threshold_count?: number;
      group_by_fields?: string[];
      sequence_steps?: Array<Record<string, any>>;
    };
    mitre_techniques?: Array<{
      tactic: string;
      technique_id: string;
      technique_name: string;
    }>;
    suppression_window_sec?: number;
    author?: string;
  },
  actorUsername = 'system'
) {
  const existing = await DetectionRule.findOne({ rule_id: data.rule_id });
  if (existing) {
    throw ApiError.conflict(`Detection rule with rule_id '${data.rule_id}' already exists`);
  }

  // Safe condition validation
  validateConditionTree(data.detection_logic.query_conditions);

  const newRule = new DetectionRule({
    rule_id: data.rule_id,
    name: data.name,
    description: data.description,
    severity: data.severity,
    status: data.status || 'ENABLED',
    rule_type: data.rule_type,
    confidence: data.confidence ?? 80,
    detection_logic: data.detection_logic,
    mitre_techniques: data.mitre_techniques || [],
    suppression_window_sec: data.suppression_window_sec ?? 300,
    author: data.author || actorUsername,
    version: 1,
    version_history: [],
    execution_stats: {
      trigger_count: 0,
    },
  });

  await newRule.save();

  await recordAudit({
    actor: { username: actorUsername, ip_address: '127.0.0.1' },
    action: 'RULE_CREATED',
    target_resource: {
      collection_name: 'detection_rules',
      resource_id: newRule.rule_id,
    },
    status: 'SUCCESS',
    metadata: {
      rule_id: newRule.rule_id,
      name: newRule.name,
      severity: newRule.severity,
    },
  });

  await notifyDetectionRuleReload();

  return newRule;
}

export async function updateRule(
  ruleId: string,
  updateData: {
    name?: string;
    description?: string;
    severity?: RuleSeverity;
    status?: RuleStatus;
    rule_type?: RuleType;
    confidence?: number;
    detection_logic?: any;
    mitre_techniques?: any[];
    suppression_window_sec?: number;
    change_summary?: string;
  },
  actorUsername = 'system'
) {
  const rule = await DetectionRule.findOne({ rule_id: ruleId });
  if (!rule) {
    throw ApiError.notFound(`Detection rule with ID '${ruleId}' not found`);
  }

  // Archive current version to version_history snapshot
  const snapshot: IRuleVersionSnapshot = {
    version: rule.version,
    detection_logic: rule.detection_logic,
    severity: rule.severity,
    confidence: rule.confidence,
    status: rule.status,
    updated_at: new Date(),
    updated_by: actorUsername,
    change_summary: updateData.change_summary || `Updated to version ${rule.version + 1}`,
  };

  rule.version_history = rule.version_history || [];
  rule.version_history.push(snapshot);
  if (rule.version_history.length > MAX_RULE_VERSION_HISTORY) {
    rule.version_history = rule.version_history.slice(-MAX_RULE_VERSION_HISTORY);
  }
  rule.version += 1;

  if (updateData.detection_logic) {
    validateConditionTree(updateData.detection_logic.query_conditions);
    rule.detection_logic = updateData.detection_logic;
  }
  if (updateData.name) rule.name = updateData.name;
  if (updateData.description) rule.description = updateData.description;
  if (updateData.severity) rule.severity = updateData.severity;
  if (updateData.status) rule.status = updateData.status;
  if (updateData.rule_type) rule.rule_type = updateData.rule_type;
  if (updateData.confidence !== undefined) rule.confidence = updateData.confidence;
  if (updateData.mitre_techniques) rule.mitre_techniques = updateData.mitre_techniques;
  if (updateData.suppression_window_sec !== undefined) {
    rule.suppression_window_sec = updateData.suppression_window_sec;
  }

  rule.updated_at = new Date();
  await rule.save();

  await recordAudit({
    actor: { username: actorUsername, ip_address: '127.0.0.1' },
    action: 'RULE_UPDATED',
    target_resource: {
      collection_name: 'detection_rules',
      resource_id: rule.rule_id,
    },
    status: 'SUCCESS',
    metadata: {
      rule_id: rule.rule_id,
      version: rule.version,
    },
  });

  await notifyDetectionRuleReload();

  return rule;
}

export async function restoreRuleVersion(ruleId: string, targetVersion: number, actorUsername = 'system') {
  const rule = await DetectionRule.findOne({ rule_id: ruleId });
  if (!rule) {
    throw ApiError.notFound(`Detection rule with ID '${ruleId}' not found`);
  }

  const snapshot = rule.version_history?.find((h) => h.version === targetVersion);
  if (!snapshot) {
    throw ApiError.notFound(`Version ${targetVersion} snapshot not found for rule '${ruleId}'`);
  }

  // Create snapshot of current state before restoring
  const currentSnapshot: IRuleVersionSnapshot = {
    version: rule.version,
    detection_logic: rule.detection_logic,
    severity: rule.severity,
    confidence: rule.confidence,
    status: rule.status,
    updated_at: new Date(),
    updated_by: actorUsername,
    change_summary: `Pre-restoration snapshot before restoring version ${targetVersion}`,
  };

  rule.version_history = rule.version_history || [];
  rule.version_history.push(currentSnapshot);
  if (rule.version_history.length > MAX_RULE_VERSION_HISTORY) {
    rule.version_history = rule.version_history.slice(-MAX_RULE_VERSION_HISTORY);
  }

  rule.detection_logic = snapshot.detection_logic;
  rule.severity = snapshot.severity;
  rule.confidence = snapshot.confidence;
  rule.status = snapshot.status;
  rule.version += 1;
  rule.updated_at = new Date();

  await rule.save();

  await recordAudit({
    actor: { username: actorUsername, ip_address: '127.0.0.1' },
    action: 'RULE_VERSION_RESTORED',
    target_resource: {
      collection_name: 'detection_rules',
      resource_id: rule.rule_id,
    },
    status: 'SUCCESS',
    metadata: {
      rule_id: rule.rule_id,
      restored_from_version: targetVersion,
      new_version: rule.version,
    },
  });

  await notifyDetectionRuleReload();

  return rule;
}

export async function toggleRule(ruleId: string, status: RuleStatus, actorUsername = 'system') {
  const rule = await DetectionRule.findOne({ rule_id: ruleId });
  if (!rule) {
    throw ApiError.notFound(`Detection rule with ID '${ruleId}' not found`);
  }

  rule.status = status;
  rule.updated_at = new Date();
  await rule.save();

  await recordAudit({
    actor: { username: actorUsername, ip_address: '127.0.0.1' },
    action: 'RULE_STATUS_UPDATED',
    target_resource: {
      collection_name: 'detection_rules',
      resource_id: rule.rule_id,
    },
    status: 'SUCCESS',
    metadata: {
      rule_id: rule.rule_id,
      new_status: status,
    },
  });

  await notifyDetectionRuleReload();

  return rule;
}

export async function deleteRule(ruleId: string, actorUsername = 'system') {
  const rule = await DetectionRule.findOneAndDelete({ rule_id: ruleId });
  if (!rule) {
    throw ApiError.notFound(`Detection rule with ID '${ruleId}' not found`);
  }

  await recordAudit({
    actor: { username: actorUsername, ip_address: '127.0.0.1' },
    action: 'RULE_DELETED',
    target_resource: {
      collection_name: 'detection_rules',
      resource_id: rule.rule_id,
    },
    status: 'SUCCESS',
    metadata: {
      rule_id: rule.rule_id,
      name: rule.name,
    },
  });

  await notifyDetectionRuleReload();

  return { rule_id: rule.rule_id, deleted: true };
}

/**
 * Evaluates rule against a sample event without generating production alerts or mutating sliding windows.
 */
export async function testRuleDryRun(ruleData: any, sampleEvent: Record<string, any>) {
  if (!ruleData || !sampleEvent) {
    throw ApiError.badRequest('Both rule definition and sample event are required for testing');
  }

  validateConditionTree(ruleData.detection_logic?.query_conditions || ruleData.query_conditions);

  // Attempt evaluation through detection service endpoint if running
  if (env.DETECTION_SERVICE_URL) {
    try {
      const response = await fetch(`${env.DETECTION_SERVICE_URL.replace(/\/$/, '')}/api/v1/rules/test`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Internal-Service-Key': env.INTERNAL_SERVICE_KEY || '',
        },
        body: JSON.stringify({
          rule: ruleData,
          sample_event: sampleEvent,
        }),
        signal: AbortSignal.timeout(8_000),
      });

      if (response.ok) {
        return await response.json();
      }
    } catch {
      // Fallback to in-process evaluation
    }
  }

  // Fallback in-process safe test evaluator
  const queryConditions = ruleData.detection_logic?.query_conditions || ruleData.query_conditions || {};
  const exceptions = ruleData.detection_logic?.exceptions || ruleData.exceptions || [];

  const matchedConditions: string[] = [];

  function evaluateNode(node: any): boolean {
    if (node.field && node.operator) {
      const field = node.field;
      const op = String(node.operator).toLowerCase();
      const val = node.value;
      const parts = field.split('.');
      let actual: any = sampleEvent;
      for (const p of parts) {
        if (actual && typeof actual === 'object' && Object.prototype.hasOwnProperty.call(actual, p)) {
          actual = actual[p];
        } else {
          actual = undefined;
          break;
        }
      }

      let m = false;
      if (op === 'eq' || op === '==') m = String(actual).toLowerCase() === String(val).toLowerCase();
      else if (op === 'neq' || op === '!=') m = String(actual).toLowerCase() !== String(val).toLowerCase();
      else if (op === 'contains') m = actual !== undefined && String(actual).toLowerCase().includes(String(val).toLowerCase());
      else if (op === 'in') m = Array.isArray(val) && val.some((v) => String(v).toLowerCase() === String(actual).toLowerCase());
      else if (op === 'regex') {
        const patternStr = typeof val === 'string' ? val : String(val ?? '');
        const safeRegex = compileSafeRuleRegex(patternStr, 'i');
        if (!safeRegex) {
          throw ApiError.badRequest(
            'Unsafe, overly long, or invalid regular expression pattern in rule condition',
            'UNSAFE_REGEX_PATTERN'
          );
        }
        if (actual !== undefined) {
          const boundedInput = String(actual).slice(0, MAX_RULE_REGEX_TEST_INPUT_LENGTH);
          m = safeRegex.test(boundedInput);
        } else {
          m = false;
        }
      } else if (op === 'exists') m = actual !== undefined;

      if (m) {
        matchedConditions.push(`${field} ${op} ${JSON.stringify(val)} (actual: ${JSON.stringify(actual)})`);
      }
      return m;
    }

    if (node.and && Array.isArray(node.and)) return node.and.every(evaluateNode);
    if (node.or && Array.isArray(node.or)) return node.or.some(evaluateNode);
    if (node.not) return !evaluateNode(node.not);

    // Direct object key-value
    return Object.entries(node).every(([k, v]) => {
      const parts = k.split('.');
      let act: any = sampleEvent;
      for (const p of parts) {
        if (act && typeof act === 'object' && Object.prototype.hasOwnProperty.call(act, p)) act = act[p];
        else { act = undefined; break; }
      }
      const match = String(act).toLowerCase() === String(v).toLowerCase();
      if (match) matchedConditions.push(`${k} == ${JSON.stringify(v)}`);
      return match;
    });
  }

  const isMatched = evaluateNode(queryConditions);

  let excludedBy: string | null = null;
  if (isMatched && exceptions.length > 0) {
    for (const exc of exceptions) {
      if (evaluateNode(exc)) {
        excludedBy = `Excluded by rule exception: ${JSON.stringify(exc)}`;
        break;
      }
    }
  }

  return {
    matched: isMatched && !excludedBy,
    rule_id: ruleData.rule_id || 'TEST_RULE',
    matched_conditions: matchedConditions,
    excluded_by: excludedBy,
    details: {
      rule_name: ruleData.name || 'Test Rule',
      severity: ruleData.severity || 'MEDIUM',
      confidence: ruleData.confidence ?? 80,
    },
  };
}
