import { Router } from 'express';
import {
  listIndicatorsHandler,
  lookupIndicatorHandler,
  createIndicatorHandler,
  getIndicatorDetailsHandler,
  updateIndicatorHandler,
  addIndicatorNoteHandler,
  deleteIndicatorHandler,
  listFeedsHandler,
  importFeedHandler,
  getOverviewHandler,
} from '../controllers/threatIntelController.js';
import { authenticate, authorizePermission } from '../middleware/auth.js';

export const threatIntelRouter = Router();

// All Threat Intelligence endpoints require authentication
threatIntelRouter.use(authenticate);

// 1. Overview & Instant Lookup
threatIntelRouter.get('/overview', authorizePermission('iocs', 'READ'), getOverviewHandler);
threatIntelRouter.get('/indicators/lookup', authorizePermission('iocs', 'READ'), lookupIndicatorHandler);

// 2. IOC Indicator CRUD
threatIntelRouter.get('/indicators', authorizePermission('iocs', 'READ'), listIndicatorsHandler);
threatIntelRouter.post('/indicators', authorizePermission('iocs', 'CREATE'), createIndicatorHandler);
threatIntelRouter.get('/indicators/:id', authorizePermission('iocs', 'READ'), getIndicatorDetailsHandler);
threatIntelRouter.patch('/indicators/:id', authorizePermission('iocs', 'UPDATE'), updateIndicatorHandler);
threatIntelRouter.post('/indicators/:id/notes', authorizePermission('iocs', 'UPDATE'), addIndicatorNoteHandler);
threatIntelRouter.delete('/indicators/:id', authorizePermission('iocs', 'DELETE'), deleteIndicatorHandler);

// 3. Local Threat Feeds & Bulk Import
threatIntelRouter.get('/feeds', authorizePermission('iocs', 'READ'), listFeedsHandler);
threatIntelRouter.post('/feeds/import', authorizePermission('iocs', 'CREATE'), importFeedHandler);
