import { Request, Response, NextFunction } from 'express';
import * as huntingService from '../services/huntingService.js';

export async function executeHuntHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const { query, page, limit } = req.body;
    const sortBy = req.body.sortBy || req.body.sort_by;
    const sortOrder = req.body.sortOrder || req.body.sort_order;

    const result = await huntingService.executeThreatHunt({
      query,
      page: page ? Number(page) : 1,
      limit: limit ? Number(limit) : 50,
      sortBy,
      sortOrder,
    });

    res.status(200).json({
      success: true,
      data: result.events,
      pagination: {
        total: result.total,
        page: result.page,
        limit: result.limit,
        totalPages: result.totalPages,
        total_pages: result.totalPages,
      },
    });
  } catch (error) {
    next(error);
  }
}

export async function listSavedQueriesHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const user = (req as any).user;
    const username = user?.username || 'admin';
    const isAdmin = user?.role === 'ADMIN';

    const queries = await huntingService.listSavedQueries(username, isAdmin);
    res.status(200).json({
      success: true,
      data: queries,
    });
  } catch (error) {
    next(error);
  }
}

export async function createSavedQueryHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const user = (req as any).user;
    const username = user?.username || 'admin';

    const query = await huntingService.createSavedQuery(req.body, username);
    res.status(201).json({
      success: true,
      data: query,
    });
  } catch (error) {
    next(error);
  }
}

export async function updateSavedQueryHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    const user = (req as any).user;
    const username = user?.username || 'admin';
    const isAdmin = user?.role === 'ADMIN';

    const updated = await huntingService.updateSavedQuery(id, req.body, username, isAdmin);
    res.status(200).json({
      success: true,
      data: updated,
    });
  } catch (error) {
    next(error);
  }
}

export async function deleteSavedQueryHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    const user = (req as any).user;
    const username = user?.username || 'admin';
    const isAdmin = user?.role === 'ADMIN';

    await huntingService.deleteSavedQuery(id, username, isAdmin);
    res.status(200).json({
      success: true,
      message: 'Saved hunt query deleted successfully',
    });
  } catch (error) {
    next(error);
  }
}
