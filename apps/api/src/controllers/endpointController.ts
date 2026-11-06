import { Request, Response, NextFunction } from 'express';
import * as agentService from '../services/agentService.js';

export async function listEndpointsHandler(_req: Request, res: Response, next: NextFunction) {
  try {
    const endpoints = await agentService.listEndpoints();
    res.status(200).json({
      success: true,
      data: endpoints,
    });
  } catch (error) {
    next(error);
  }
}

export async function getEndpointHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const endpointId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    if (!endpointId) {
      throw new Error('Endpoint ID required');
    }
    const endpoint = await agentService.getEndpointById(endpointId);
    res.status(200).json({
      success: true,
      data: endpoint,
    });
  } catch (error) {
    next(error);
  }
}
