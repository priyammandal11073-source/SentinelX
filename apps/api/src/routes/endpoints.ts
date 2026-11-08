import { Router } from 'express';
import {
  listEndpointsHandler,
  getEndpointHandler,
  getEndpointEventsHandler,
  getEndpointAlertsHandler,
  toggleEndpointStatusHandler,
  rotateEndpointKeyHandler,
  revokeEndpointAgentHandler,
} from '../controllers/endpointController.js';
import { authenticate, authorizePermission } from '../middleware/auth.js';

const router = Router();

// Asset inventory endpoints (Read access)
router.get('/', authenticate, authorizePermission('endpoints', 'READ'), listEndpointsHandler);
router.get('/:id', authenticate, authorizePermission('endpoints', 'READ'), getEndpointHandler);
router.get('/:id/events', authenticate, authorizePermission('endpoints', 'READ'), getEndpointEventsHandler);
router.get('/:id/alerts', authenticate, authorizePermission('endpoints', 'READ'), getEndpointAlertsHandler);

// Administrative controls (Update access)
router.patch('/:id/status', authenticate, authorizePermission('endpoints', 'UPDATE'), toggleEndpointStatusHandler);
router.post('/:id/rotate-key', authenticate, authorizePermission('endpoints', 'UPDATE'), rotateEndpointKeyHandler);
router.post('/:id/revoke', authenticate, authorizePermission('endpoints', 'UPDATE'), revokeEndpointAgentHandler);

export { router as endpointRouter };
