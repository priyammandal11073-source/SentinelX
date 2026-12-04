import { Router } from 'express';
import {
  listLogSourcesHandler,
  getLogSourceMetricsHandler,
  getLogSourceDetailsHandler,
  createLogSourceHandler,
  updateLogSourceHandler,
  toggleLogSourceStatusHandler,
  deleteLogSourceHandler,
  getLogSourceEventsHandler,
} from '../controllers/logSourceController.js';
import { authenticate, authorizePermission } from '../middleware/auth.js';

const router = Router();

// Log Source Inventory & Metrics (Read access)
router.get('/', authenticate, authorizePermission('endpoints', 'READ'), listLogSourcesHandler);
router.get('/metrics', authenticate, authorizePermission('endpoints', 'READ'), getLogSourceMetricsHandler);
router.get('/:id', authenticate, authorizePermission('endpoints', 'READ'), getLogSourceDetailsHandler);
router.get('/:id/events', authenticate, authorizePermission('endpoints', 'READ'), getLogSourceEventsHandler);

// Source Management Controls (Create/Update/Delete access)
router.post('/', authenticate, authorizePermission('endpoints', 'CREATE'), createLogSourceHandler);
router.patch('/:id', authenticate, authorizePermission('endpoints', 'UPDATE'), updateLogSourceHandler);
router.patch('/:id/status', authenticate, authorizePermission('endpoints', 'UPDATE'), toggleLogSourceStatusHandler);
router.delete('/:id', authenticate, authorizePermission('endpoints', 'DELETE'), deleteLogSourceHandler);

export { router as logSourceRouter };
