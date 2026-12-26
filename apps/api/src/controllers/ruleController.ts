import { Request, Response, NextFunction } from 'express';
import * as ruleService from '../services/ruleService.js';
import { RuleSeverity, RuleStatus, RuleType } from '../models/DetectionRule.js';

export async function listRulesHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const { status, severity, rule_type, mitre_technique, search, limit, skip } = req.query;
    const result = await ruleService.listRules({
      status: status as RuleStatus,
      severity: severity as RuleSeverity,
      rule_type: rule_type as RuleType,
      mitre_technique: mitre_technique as string,
      search: search as string,
      limit: limit ? parseInt(limit as string, 10) : undefined,
      skip: skip ? parseInt(skip as string, 10) : undefined,
    });
    res.status(200).json({
      success: true,
      data: result.rules,
      pagination: {
        total: result.total,
        limit: result.limit,
        skip: result.skip,
      },
    });
  } catch (error) {
    next(error);
  }
}

export async function getRuleHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    const result = await ruleService.getRuleById(id);
    res.status(200).json({
      success: true,
      data: result.rule,
      recent_alerts: result.recent_alerts,
    });
  } catch (error) {
    next(error);
  }
}

export async function createRuleHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const user = (req as any).user;
    const author = user?.username || 'admin';
    const rule = await ruleService.createRule(req.body, author);
    res.status(201).json({
      success: true,
      data: rule,
    });
  } catch (error) {
    next(error);
  }
}

export async function updateRuleHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    const user = (req as any).user;
    const author = user?.username || 'admin';
    const rule = await ruleService.updateRule(id, req.body, author);
    res.status(200).json({
      success: true,
      data: rule,
    });
  } catch (error) {
    next(error);
  }
}

export async function restoreRuleVersionHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    const { version } = req.body;
    const user = (req as any).user;
    const author = user?.username || 'admin';
    const rule = await ruleService.restoreRuleVersion(id, Number(version), author);
    res.status(200).json({
      success: true,
      data: rule,
    });
  } catch (error) {
    next(error);
  }
}

export async function toggleRuleHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    const { status } = req.body;
    const user = (req as any).user;
    const author = user?.username || 'admin';
    const rule = await ruleService.toggleRule(id, status as RuleStatus, author);
    res.status(200).json({
      success: true,
      data: rule,
    });
  } catch (error) {
    next(error);
  }
}

export async function testRuleHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const { rule, sample_event } = req.body;
    const result = await ruleService.testRuleDryRun(rule, sample_event);
    res.status(200).json({
      success: true,
      data: result,
    });
  } catch (error) {
    next(error);
  }
}

export async function deleteRuleHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    const user = (req as any).user;
    const author = user?.username || 'admin';
    const result = await ruleService.deleteRule(id, author);
    res.status(200).json({
      success: true,
      data: result,
    });
  } catch (error) {
    next(error);
  }
}

export async function getActiveRulesInternalHandler(_req: Request, res: Response, next: NextFunction) {
  try {
    const rules = await ruleService.getActiveRules();
    res.status(200).json(rules);
  } catch (error) {
    next(error);
  }
}
