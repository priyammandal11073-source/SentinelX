import { Router, Request, Response, NextFunction } from 'express';
import { getMitreCoverageOverview } from '../services/mitreService.js';
import { authenticate, authorizePermission } from '../middleware/auth.js';

export const mitreRouter = Router();

mitreRouter.get('/overview', authenticate, authorizePermission('rules', 'READ'), async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const overview = await getMitreCoverageOverview();
    res.status(200).json({
      success: true,
      data: overview,
    });
  } catch (error) {
    next(error);
  }
});
