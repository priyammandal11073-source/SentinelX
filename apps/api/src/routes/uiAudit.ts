import { Router } from 'express';
import { authenticate, authorizeRoles } from '../middleware/auth.js';
import {
  getAuditOverviewHandler,
  getAuditIssuesHandler,
  getRepairProposalsHandler,
  getRepairProposalByIdHandler,
  approveProposalHandler,
  rejectProposalHandler,
  applyProposalHandler,
  rollbackProposalHandler,
  getScreenshotHandler,
  getAuditHistoryHandler,
} from '../controllers/uiAuditController.js';

export const uiAuditRouter = Router();

// Enforce strict authentication and administrative / SOC management access
uiAuditRouter.use(authenticate);
uiAuditRouter.use(authorizeRoles('ADMIN', 'SOC_MANAGER'));

// 1. Audit Overview & Execution History
uiAuditRouter.get('/overview', getAuditOverviewHandler);
uiAuditRouter.get('/history', getAuditHistoryHandler);

// 2. Issue Explorer
uiAuditRouter.get('/issues', getAuditIssuesHandler);

// 3. Evidence Screenshots (strictly bounded to screenshots dir)
uiAuditRouter.get('/evidence/screenshot/:filename', getScreenshotHandler);

// 4. Repair Proposal Centre & Approval Lifecycle
uiAuditRouter.get('/proposals', getRepairProposalsHandler);
uiAuditRouter.get('/proposals/:id', getRepairProposalByIdHandler);
uiAuditRouter.post('/proposals/:id/approve', approveProposalHandler);
uiAuditRouter.post('/proposals/:id/reject', rejectProposalHandler);
uiAuditRouter.post('/proposals/:id/apply', authorizeRoles('ADMIN'), applyProposalHandler);
uiAuditRouter.post('/proposals/:id/rollback', authorizeRoles('ADMIN'), rollbackProposalHandler);
