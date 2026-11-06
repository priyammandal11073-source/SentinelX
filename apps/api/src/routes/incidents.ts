import { Router } from 'express';
import {
  createIncidentHandler,
  listIncidentsHandler,
  getIncidentDetailsHandler,
  updateIncidentStatusHandler,
  assignIncidentHandler,
  addAlertsHandler,
  removeAlertHandler,
  addCommentHandler,
  updateIncidentDetailsHandler,
} from '../controllers/incidentController.js';
import { authenticate, authorizePermission } from '../middleware/auth.js';

export const incidentRouter = Router();

// All routes require authenticated session
incidentRouter.use(authenticate);

// Listing and retrieval
incidentRouter.get('/', authorizePermission('incidents', 'READ'), listIncidentsHandler);
incidentRouter.get('/:id', authorizePermission('incidents', 'READ'), getIncidentDetailsHandler);

// Creation
incidentRouter.post('/', authorizePermission('incidents', 'CREATE'), createIncidentHandler);

// Incident lifecycle and modification
incidentRouter.patch(
  '/:id/status',
  authorizePermission('incidents', 'UPDATE'),
  updateIncidentStatusHandler
);
incidentRouter.patch(
  '/:id/assign',
  authorizePermission('incidents', 'UPDATE'),
  assignIncidentHandler
);
incidentRouter.post(
  '/:id/alerts',
  authorizePermission('incidents', 'UPDATE'),
  addAlertsHandler
);
incidentRouter.delete(
  '/:id/alerts/:alertId',
  authorizePermission('incidents', 'UPDATE'),
  removeAlertHandler
);
incidentRouter.post(
  '/:id/comments',
  authorizePermission('incidents', 'UPDATE'),
  addCommentHandler
);
incidentRouter.patch(
  '/:id/details',
  authorizePermission('incidents', 'UPDATE'),
  updateIncidentDetailsHandler
);

