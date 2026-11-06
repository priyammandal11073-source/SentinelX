import { Request, Response, NextFunction } from 'express';
import * as dashboardService from '../services/dashboardService.js';

export async function getDashboardMetricsHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const timeWindow = (req.query.time_window as string) || '24h';
    const metrics = await dashboardService.getDashboardMetrics(timeWindow);
    res.status(200).json({
      success: true,
      data: metrics,
    });
  } catch (error) {
    next(error);
  }
}

export async function getAlertTrendsHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const timeWindow = (req.query.time_window as string) || '24h';
    const trends = await dashboardService.getAlertTrends(timeWindow);
    res.status(200).json({
      success: true,
      data: trends,
    });
  } catch (error) {
    next(error);
  }
}

export async function getTopEndpointsHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const limit = req.query.limit ? parseInt(req.query.limit as string, 10) : 5;
    const endpoints = await dashboardService.getTopAffectedEndpoints(limit);
    res.status(200).json({
      success: true,
      data: endpoints,
    });
  } catch (error) {
    next(error);
  }
}

export async function getRecentActivityHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const limit = req.query.limit ? parseInt(req.query.limit as string, 10) : 10;
    const activity = await dashboardService.getRecentSecurityActivity(limit);
    res.status(200).json({
      success: true,
      data: activity,
    });
  } catch (error) {
    next(error);
  }
}

