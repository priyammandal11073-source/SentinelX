import { Router } from 'express';
import {
  listRulesHandler,
  getRuleHandler,
  createRuleHandler,
  toggleRuleHandler,
  getActiveRulesInternalHandler,
} from '../controllers/ruleController.js';
import { authenticate, authorizeRoles } from '../middleware/auth.js';
import { requireInternalServiceKey } from '../middleware/internalAuth.js';

export const ruleRouter = Router();

// Internal inter-service synchronization
ruleRouter.get('/internal/active', requireInternalServiceKey, getActiveRulesInternalHandler);

// Public authenticated API routes
ruleRouter.get('/', authenticate, listRulesHandler);
ruleRouter.get('/:id', authenticate, getRuleHandler);
ruleRouter.post('/', authenticate, authorizeRoles('ADMIN', 'SOC_MANAGER'), createRuleHandler);
ruleRouter.patch('/:id/toggle', authenticate, authorizeRoles('ADMIN', 'SOC_MANAGER'), toggleRuleHandler);

