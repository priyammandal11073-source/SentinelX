import { Router } from 'express';
import {
  generateReportHandler,
  previewReportHandler,
  listReportsHandler,
  getReportByIdHandler,
  downloadReportHandler,
  deleteReportHandler,
} from '../controllers/reportingController.js';
import { authenticate, authorizePermission } from '../middleware/auth.js';

export const reportRouter = Router();

// Enforce authentication across all reporting endpoints
reportRouter.use(authenticate);

// Report preview (no persistence)
reportRouter.post(
  '/preview',
  authorizePermission('reports', 'READ'),
  previewReportHandler
);

// Report generation & export persistence
reportRouter.post(
  '/generate',
  authorizePermission('reports', 'CREATE'),
  generateReportHandler
);

// List generated reports
reportRouter.get(
  '/',
  authorizePermission('reports', 'READ'),
  listReportsHandler
);

// Download report artifact (mounted before generic :id to prevent shadowing)
reportRouter.get(
  '/:id/download/:format',
  authorizePermission('reports', 'READ'),
  downloadReportHandler
);

// Get single report metadata & preview
reportRouter.get(
  '/:id',
  authorizePermission('reports', 'READ'),
  getReportByIdHandler
);

// Delete report and stored artifacts
reportRouter.delete(
  '/:id',
  authorizePermission('reports', 'DELETE'),
  deleteReportHandler
);
