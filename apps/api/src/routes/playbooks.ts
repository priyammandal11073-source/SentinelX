import { Router } from 'express';
import {
  listPlaybooksHandler,
  getPlaybookHandler,
  createPlaybookHandler,
  updatePlaybookHandler,
  togglePlaybookHandler,
  deletePlaybookHandler,
  requestExecutionHandler,
  listExecutionsHandler,
  getPendingApprovalsHandler,
  getExecutionByIdHandler,
  approveExecutionHandler,
  rejectExecutionHandler,
  cancelExecutionHandler,
} from '../controllers/playbookController.js';
import { authenticate, authorizePermission, authorizeRoles } from '../middleware/auth.js';

export const playbookRouter = Router();

// All routes require authenticated session
playbookRouter.use(authenticate);

// Execution History & Pending Approvals (Mounted BEFORE :id to avoid param conflict)
playbookRouter.get(
  '/executions',
  authorizePermission('playbooks', 'READ'),
  listExecutionsHandler
);
playbookRouter.get(
  '/executions/pending',
  authorizePermission('playbooks', 'READ'),
  getPendingApprovalsHandler
);
playbookRouter.get(
  '/executions/:executionId',
  authorizePermission('playbooks', 'READ'),
  getExecutionByIdHandler
);
playbookRouter.post(
  '/executions/:executionId/approve',
  authorizeRoles('ADMIN', 'SOC_MANAGER'),
  approveExecutionHandler
);
playbookRouter.post(
  '/executions/:executionId/reject',
  authorizeRoles('ADMIN', 'SOC_MANAGER'),
  rejectExecutionHandler
);
playbookRouter.post(
  '/executions/:executionId/cancel',
  authorizePermission('playbooks', 'EXECUTE'),
  cancelExecutionHandler
);

// Playbook Definition CRUD & Trigger
playbookRouter.get(
  '/',
  authorizePermission('playbooks', 'READ'),
  listPlaybooksHandler
);
playbookRouter.post(
  '/',
  authorizePermission('playbooks', 'CREATE'),
  createPlaybookHandler
);
playbookRouter.get(
  '/:id',
  authorizePermission('playbooks', 'READ'),
  getPlaybookHandler
);
playbookRouter.patch(
  '/:id',
  authorizeRoles('ADMIN', 'SOC_MANAGER'),
  authorizePermission('playbooks', 'UPDATE'),
  updatePlaybookHandler
);
playbookRouter.patch(
  '/:id/toggle',
  authorizeRoles('ADMIN', 'SOC_MANAGER'),
  authorizePermission('playbooks', 'UPDATE'),
  togglePlaybookHandler
);
playbookRouter.delete(
  '/:id',
  authorizePermission('playbooks', 'DELETE'),
  deletePlaybookHandler
);
playbookRouter.post(
  '/:id/execute',
  authorizePermission('playbooks', 'EXECUTE'),
  requestExecutionHandler
);
