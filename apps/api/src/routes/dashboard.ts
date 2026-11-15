import { Router } from 'express';
import {
  getDashboardMetricsHandler,
  getAlertTrendsHandler,
  getTopEndpointsHandler,
  getRecentActivityHandler,
} from '../controllers/dashboardController.js';
import { authenticate, authorizePermission } from '../middleware/auth.js';

export const dashboardRouter = Router();

// All dashboard endpoints require authentication & dashboard READ permission
dashboardRouter.get('/metrics', authenticate, authorizePermission('dashboard', 'READ'), getDashboardMetricsHandler);
dashboardRouter.get('/trends', authenticate, authorizePermission('dashboard', 'READ'), getAlertTrendsHandler);
dashboardRouter.get('/top-endpoints', authenticate, authorizePermission('dashboard', 'READ'), getTopEndpointsHandler);
dashboardRouter.get('/recent-activity', authenticate, authorizePermission('dashboard', 'READ'), getRecentActivityHandler);

