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
import { authenticate, authorizePermission, authorizeRoles } from '../middleware/auth.js';

const router = Router();

// Asset inventory endpoints (Read access)
router.get('/', authenticate, authorizePermission('endpoints', 'READ'), listEndpointsHandler);
router.get('/:id', authenticate, authorizePermission('endpoints', 'READ'), getEndpointHandler);
router.get('/:id/events', authenticate, authorizePermission('endpoints', 'READ'), getEndpointEventsHandler);
router.get('/:id/alerts', authenticate, authorizePermission('endpoints', 'READ'), getEndpointAlertsHandler);

// Administrative controls (Status toggle requires endpoints:UPDATE; key rotation and agent revocation require ADMIN)
router.patch('/:id/status', authenticate, authorizePermission('endpoints', 'UPDATE'), toggleEndpointStatusHandler);
router.post('/:id/rotate-key', authenticate, authorizeRoles('ADMIN'), rotateEndpointKeyHandler);
router.post('/:id/revoke', authenticate, authorizeRoles('ADMIN'), revokeEndpointAgentHandler);

export { router as endpointRouter };
