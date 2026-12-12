import { ActivityStatus } from '@prisma/client';
import { NextFunction, Request, Response } from 'express';
import { sendSuccess } from '../../utils/response';
import { activitiesService } from './activities.service';

export const activitiesController = {
  async listWorker(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const items = await activitiesService.listForWorker(req.user!.id, req.user!.satkerCode);
      sendSuccess(res, items);
    } catch (err) {
      next(err);
    }
  },

  async workerCompliance(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const data = await activitiesService.getWorkerCompliance(
        req.user!.id,
        req.user!.satkerCode,
      );
      sendSuccess(res, data);
    } catch (err) {
      next(err);
    }
  },

  async detailWorker(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const item = await activitiesService.getForWorker(
        req.params.id,
        req.user!.id,
        req.user!.satkerCode,
      );
      sendSuccess(res, item);
    } catch (err) {
      next(err);
    }
  },

  async listAdmin(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const result = await activitiesService.listForAdmin({
        satkerCode: req.user!.satkerCode,
        status: req.query.status as ActivityStatus | undefined,
        search: req.query.search as string | undefined,
        page: Number(req.query.page || 1),
        limit: Number(req.query.limit || 20),
      });
      sendSuccess(res, result.items, result.meta);
    } catch (err) {
      next(err);
    }
  },

  async detailAdmin(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const item = await activitiesService.getForAdmin(req.params.id, req.user!.satkerCode);
      sendSuccess(res, item);
    } catch (err) {
      next(err);
    }
  },

  async create(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const created = await activitiesService.create(
        req.body,
        req.user!.id,
        req.user!.satkerCode,
      );
      sendSuccess(res, created, undefined, 201);
    } catch (err) {
      next(err);
    }
  },

  async update(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const updated = await activitiesService.update(
        req.params.id,
        req.body,
        req.user!.id,
        req.user!.satkerCode,
      );
      sendSuccess(res, updated);
    } catch (err) {
      next(err);
    }
  },

  async close(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const closed = await activitiesService.close(
        req.params.id,
        req.user!.id,
        req.user!.satkerCode,
      );
      sendSuccess(res, closed);
    } catch (err) {
      next(err);
    }
  },

  async assign(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const updated = await activitiesService.manageAssignments(
        req.params.id,
        req.body,
        req.user!.id,
        req.user!.satkerCode,
      );
      sendSuccess(res, updated);
    } catch (err) {
      next(err);
    }
  },
};
