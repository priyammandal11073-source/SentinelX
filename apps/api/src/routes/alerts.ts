import { Router } from 'express';
import {
  listAlertsHandler,
  getAlertHandler,
  updateAlertStatusHandler,
  internalAlertWebhookHandler,
} from '../controllers/alertController.js';
import { authenticate } from '../middleware/auth.js';
import { requireInternalServiceKey } from '../middleware/internalAuth.js';

export const alertRouter = Router();

// Internal webhook for synthesized alert ingestion from Python Detection Engine
alertRouter.post('/internal', requireInternalServiceKey, internalAlertWebhookHandler);

// Public authenticated API routes
alertRouter.get('/', authenticate, listAlertsHandler);
alertRouter.get('/:id', authenticate, getAlertHandler);
alertRouter.patch('/:id/status', authenticate, updateAlertStatusHandler);

