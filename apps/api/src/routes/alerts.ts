import { Router } from 'express';
import {
  listAlertsHandler,
  getAlertDetailsHandler,
  updateAlertStatusHandler,
  assignAlertHandler,
  listAnalystsHandler,
  internalAlertWebhookHandler,
} from '../controllers/alertController.js';
import { authenticate, authorizePermission } from '../middleware/auth.js';
import { requireInternalServiceKey } from '../middleware/internalAuth.js';

export const alertRouter = Router();

// Internal webhook for synthesized alert ingestion from Python Detection Engine
alertRouter.post('/internal', requireInternalServiceKey, internalAlertWebhookHandler);

// Active analysts list for assignment dropdown
alertRouter.get('/analysts', authenticate, authorizePermission('alerts', 'READ'), listAnalystsHandler);

// Public authenticated API routes
alertRouter.get('/', authenticate, authorizePermission('alerts', 'READ'), listAlertsHandler);
alertRouter.get('/:id', authenticate, authorizePermission('alerts', 'READ'), getAlertDetailsHandler);
alertRouter.patch('/:id/status', authenticate, authorizePermission('alerts', 'UPDATE'), updateAlertStatusHandler);
alertRouter.patch('/:id/assign', authenticate, authorizePermission('alerts', 'UPDATE'), assignAlertHandler);
