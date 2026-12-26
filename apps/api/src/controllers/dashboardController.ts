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

function canReadAudit(req: Request): boolean {
  if (!req.user) return false;
  if (req.user.role === 'ADMIN') return true;
  return (req.user.permissions || []).some(
    (p) => (p.module === '*' || p.module.toLowerCase() === 'audit') && p.actions.includes('READ')
  );
}

function clampLimit(raw: unknown, defaultVal: number): number {
  const parsed = raw !== undefined ? parseInt(String(raw), 10) : defaultVal;
  if (!Number.isFinite(parsed)) return defaultVal;
  return Math.max(1, Math.min(100, parsed));
}

export async function getTopEndpointsHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const limit = clampLimit(req.query.limit, 5);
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
    const limit = clampLimit(req.query.limit, 10);
    const activity = await dashboardService.getRecentSecurityActivity(limit, canReadAudit(req));
    res.status(200).json({
      success: true,
      data: activity,
    });
  } catch (error) {
    next(error);
  }
}

