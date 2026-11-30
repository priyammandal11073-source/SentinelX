import { Router } from 'express';
import {
  executeHuntHandler,
  listSavedQueriesHandler,
  createSavedQueryHandler,
  updateSavedQueryHandler,
  deleteSavedQueryHandler,
} from '../controllers/huntingController.js';
import { authenticate, authorizePermission } from '../middleware/auth.js';

export const huntingRouter = Router();

// Threat Hunt execution endpoint (support both /search and /execute for API contract compatibility)
huntingRouter.post('/search', authenticate, authorizePermission('events', 'READ'), executeHuntHandler);
huntingRouter.post('/execute', authenticate, authorizePermission('events', 'READ'), executeHuntHandler);

// Saved Hunt Queries CRUD (Requires events:READ permission and checks query ownership)
huntingRouter.get('/saved', authenticate, authorizePermission('events', 'READ'), listSavedQueriesHandler);
huntingRouter.post('/saved', authenticate, authorizePermission('events', 'READ'), createSavedQueryHandler);
huntingRouter.put('/saved/:id', authenticate, authorizePermission('events', 'READ'), updateSavedQueryHandler);
huntingRouter.delete('/saved/:id', authenticate, authorizePermission('events', 'READ'), deleteSavedQueryHandler);
