import { DetectionRule, IDetectionRule, RuleSeverity, RuleStatus, RuleType } from '../models/DetectionRule.js';
import { ApiError } from '../utils/errors.js';
import { recordAudit } from './auditService.js';

export interface ListRulesFilter {
  status?: RuleStatus;
  severity?: RuleSeverity;
  rule_type?: RuleType;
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

  const jsonStr = JSON.stringify(conditions).toLowerCase();
  const dangerousPatterns = ['eval', 'exec', '__import__', 'process.mainmodule', 'require(', 'child_process'];
  for (const pattern of dangerousPatterns) {
    if (jsonStr.includes(pattern)) {
      throw ApiError.badRequest(`Forbidden dangerous pattern detected in rule query_conditions: ${pattern}`);
    }
  }
}

export async function listRules(filter: ListRulesFilter = {}) {
  const query: Record<string, any> = {};
  if (filter.status) query.status = filter.status;
  if (filter.severity) query.severity = filter.severity;
  if (filter.rule_type) query.rule_type = filter.rule_type;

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
  return rule;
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

  return newRule;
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

  return rule;
}

