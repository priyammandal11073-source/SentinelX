import { Router } from 'express';
import { listEndpointsHandler, getEndpointHandler } from '../controllers/endpointController.js';
import { authenticate } from '../middleware/auth.js';

const router = Router();

// Asset inventory endpoints
router.get('/', authenticate, listEndpointsHandler);
router.get('/:id', authenticate, getEndpointHandler);

export { router as endpointRouter };

