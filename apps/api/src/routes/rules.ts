import { Router } from 'express';
import {
  listRulesHandler,
  getRuleHandler,
  createRuleHandler,
  updateRuleHandler,
  restoreRuleVersionHandler,
  toggleRuleHandler,
  deleteRuleHandler,
  testRuleHandler,
  getActiveRulesInternalHandler,
} from '../controllers/ruleController.js';
import { authenticate, authorizeRoles, authorizePermission } from '../middleware/auth.js';
import { requireInternalServiceKey } from '../middleware/internalAuth.js';

export const ruleRouter = Router();

// Internal inter-service synchronization
ruleRouter.get('/internal/active', requireInternalServiceKey, getActiveRulesInternalHandler);

// Public authenticated API routes
ruleRouter.get('/', authenticate, authorizePermission('rules', 'READ'), listRulesHandler);
ruleRouter.post('/test', authenticate, authorizePermission('rules', 'READ'), testRuleHandler);
ruleRouter.get('/:id', authenticate, authorizePermission('rules', 'READ'), getRuleHandler);
ruleRouter.post('/', authenticate, authorizeRoles('ADMIN', 'SOC_MANAGER'), createRuleHandler);
ruleRouter.put('/:id', authenticate, authorizeRoles('ADMIN', 'SOC_MANAGER'), updateRuleHandler);
ruleRouter.delete('/:id', authenticate, authorizeRoles('ADMIN', 'SOC_MANAGER'), deleteRuleHandler);
ruleRouter.post('/:id/restore-version', authenticate, authorizeRoles('ADMIN', 'SOC_MANAGER'), restoreRuleVersionHandler);
ruleRouter.patch('/:id/toggle', authenticate, authorizeRoles('ADMIN', 'SOC_MANAGER'), toggleRuleHandler);
