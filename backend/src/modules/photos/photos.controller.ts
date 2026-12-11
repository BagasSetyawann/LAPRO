import { NextFunction, Request, Response } from 'express';
import { sendSuccess } from '../../utils/response';
import { ListPhotosQuery, MapPointsQuery } from './photos.schema';
import { photosService } from './photos.service';

export const photosController = {
  async initiate(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const result = await photosService.initiateUpload(
        req.body,
        req.user!.id,
        req.user!.satkerCode,
      );
      sendSuccess(res, result);
    } catch (err) {
      next(err);
    }
  },

  async complete(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const result = await photosService.completeUpload(req.params.id, req.user!.id);
      sendSuccess(res, result);
    } catch (err) {
      next(err);
    }
  },

  async listWorker(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const activityId =
        typeof req.params.id === 'string'
          ? req.params.id
          : typeof req.query.activityId === 'string'
            ? req.query.activityId
            : undefined;
      const items = await photosService.listForWorker(req.user!.id, activityId);
      sendSuccess(res, items);
    } catch (err) {
      next(err);
    }
  },

  async detailWorker(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const item = await photosService.getForWorker(req.params.id, req.user!.id);
      sendSuccess(res, item);
    } catch (err) {
      next(err);
    }
  },

  async syncStatus(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const status = await photosService.getWorkerSyncStatus(req.user!.id);
      sendSuccess(res, status);
    } catch (err) {
      next(err);
    }
  },

  async listAdmin(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const result = await photosService.listForAdmin(
        req.query as unknown as ListPhotosQuery,
        req.user!.satkerCode,
      );
      sendSuccess(res, result.items, result.meta);
    } catch (err) {
      next(err);
    }
  },

  async detailAdmin(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const item = await photosService.getForAdmin(req.params.id, req.user!.satkerCode);
      sendSuccess(res, item);
    } catch (err) {
      next(err);
    }
  },

  async mapPoints(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const points = await photosService.listMapPoints(
        req.query as unknown as MapPointsQuery,
        req.user!.satkerCode,
      );
      sendSuccess(res, points);
    } catch (err) {
      next(err);
    }
  },
};
