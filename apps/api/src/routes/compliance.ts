import { Router } from 'express';
import {
  getComplianceMatrixHandler,
  updateControlMappingHandler,
} from '../controllers/complianceController.js';
import { authenticate, authorizePermission } from '../middleware/auth.js';

export const complianceRouter = Router();

// Enforce authentication across all compliance endpoints
complianceRouter.use(authenticate);

// Get compliance framework matrix with live platform evidence
complianceRouter.get(
  '/matrix',
  authorizePermission('compliance', 'READ'),
  getComplianceMatrixHandler
);

// Update reference control status, rationale, and linked rules
complianceRouter.patch(
  '/controls/:control_id',
  authorizePermission('compliance', 'UPDATE'),
  updateControlMappingHandler
);
