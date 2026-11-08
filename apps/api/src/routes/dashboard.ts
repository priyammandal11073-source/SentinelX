import { Router } from 'express';
import {
  getDashboardMetricsHandler,
  getAlertTrendsHandler,
  getTopEndpointsHandler,
  getRecentActivityHandler,
} from '../controllers/dashboardController.js';
import { authenticate } from '../middleware/auth.js';

export const dashboardRouter = Router();

// All dashboard endpoints require authentication
dashboardRouter.get('/metrics', authenticate, getDashboardMetricsHandler);
dashboardRouter.get('/trends', authenticate, getAlertTrendsHandler);
dashboardRouter.get('/top-endpoints', authenticate, getTopEndpointsHandler);
dashboardRouter.get('/recent-activity', authenticate, getRecentActivityHandler);

