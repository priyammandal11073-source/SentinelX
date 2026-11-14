import { Router } from 'express';
import {
  executeHuntHandler,
  listSavedQueriesHandler,
  createSavedQueryHandler,
  updateSavedQueryHandler,
  deleteSavedQueryHandler,
} from '../controllers/huntingController.js';
import { authenticate } from '../middleware/auth.js';

export const huntingRouter = Router();

// Threat Hunt execution endpoint
huntingRouter.post('/search', authenticate, executeHuntHandler);

// Saved Hunt Queries CRUD
huntingRouter.get('/saved', authenticate, listSavedQueriesHandler);
huntingRouter.post('/saved', authenticate, createSavedQueryHandler);
huntingRouter.put('/saved/:id', authenticate, updateSavedQueryHandler);
huntingRouter.delete('/saved/:id', authenticate, deleteSavedQueryHandler);
