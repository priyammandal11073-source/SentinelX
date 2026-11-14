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
import {
  getUnifiedTimelineHandler,
  listEvidenceHandler,
  createEvidenceHandler,
  verifyEvidenceHandler,
  deleteEvidenceHandler,
  getProcessTreeHandler,
  getRelationshipGraphHandler,
  listFindingsHandler,
  createFindingHandler,
  updateFindingHandler,
  deleteFindingHandler,
  getForensicReportHandler,
} from '../controllers/forensicsController.js';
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

// Stage 15: Digital Forensics & Advanced Investigation routes
incidentRouter.get(
  '/:id/forensics/timeline',
  authorizePermission('incidents', 'READ'),
  getUnifiedTimelineHandler
);
incidentRouter.get(
  '/:id/forensics/processes',
  authorizePermission('incidents', 'READ'),
  getProcessTreeHandler
);
incidentRouter.get(
  '/:id/forensics/graph',
  authorizePermission('incidents', 'READ'),
  getRelationshipGraphHandler
);
incidentRouter.get(
  '/:id/forensics/report',
  authorizePermission('incidents', 'READ'),
  getForensicReportHandler
);

// Evidence management
incidentRouter.get(
  '/:id/evidence',
  authorizePermission('incidents', 'READ'),
  listEvidenceHandler
);
incidentRouter.post(
  '/:id/evidence',
  authorizePermission('incidents', 'UPDATE'),
  createEvidenceHandler
);
incidentRouter.post(
  '/:id/evidence/:evidenceId/verify',
  authorizePermission('incidents', 'UPDATE'),
  verifyEvidenceHandler
);
incidentRouter.delete(
  '/:id/evidence/:evidenceId',
  authorizePermission('incidents', 'UPDATE'),
  deleteEvidenceHandler
);

// Structured Findings
incidentRouter.get(
  '/:id/findings',
  authorizePermission('incidents', 'READ'),
  listFindingsHandler
);
incidentRouter.post(
  '/:id/findings',
  authorizePermission('incidents', 'UPDATE'),
  createFindingHandler
);
incidentRouter.patch(
  '/:id/findings/:findingId',
  authorizePermission('incidents', 'UPDATE'),
  updateFindingHandler
);
incidentRouter.delete(
  '/:id/findings/:findingId',
  authorizePermission('incidents', 'UPDATE'),
  deleteFindingHandler
);

