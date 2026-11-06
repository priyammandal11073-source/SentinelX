import { Router } from 'express';
import {
  listAlertsHandler,
  getAlertDetailsHandler,
  updateAlertStatusHandler,
  assignAlertHandler,
  listAnalystsHandler,
  internalAlertWebhookHandler,
} from '../controllers/alertController.js';
import { authenticate } from '../middleware/auth.js';
import { requireInternalServiceKey } from '../middleware/internalAuth.js';

export const alertRouter = Router();

// Internal webhook for synthesized alert ingestion from Python Detection Engine
alertRouter.post('/internal', requireInternalServiceKey, internalAlertWebhookHandler);

// Active analysts list for assignment dropdown
alertRouter.get('/analysts', authenticate, listAnalystsHandler);

// Public authenticated API routes
alertRouter.get('/', authenticate, listAlertsHandler);
alertRouter.get('/:id', authenticate, getAlertDetailsHandler);
alertRouter.patch('/:id/status', authenticate, updateAlertStatusHandler);
alertRouter.patch('/:id/assign', authenticate, assignAlertHandler);
