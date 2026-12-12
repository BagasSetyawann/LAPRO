import { NextFunction, Request, Response } from 'express';
import { sendSuccess } from '../../utils/response';
import { honorariumService } from './honorarium.service';

export const honorariumController = {
  async getWorkerHonorarium(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const month = typeof req.query.month === 'string' ? req.query.month : undefined;
      const refresh = req.query.refresh === 'true';
      const data = await honorariumService.getWorkerHonorarium(
        req.user!.id,
        req.user!.satkerCode,
        month,
        refresh,
      );
      sendSuccess(res, data);
    } catch (err) {
      next(err);
    }
  },

  async getAdminHonorarium(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const month = typeof req.query.month === 'string' ? req.query.month : undefined;
      const refresh = req.query.refresh === 'true';
      const data = await honorariumService.getAdminHonorarium(
        req.user!.satkerCode,
        month,
        refresh,
      );
      sendSuccess(res, data);
    } catch (err) {
      next(err);
    }
  },

  async getConfig(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const config = await honorariumService.getConfig(req.user!.satkerCode);
      sendSuccess(res, config);
    } catch (err) {
      next(err);
    }
  },

  async updateConfig(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const updated = await honorariumService.updateConfig(
        req.user!.satkerCode,
        req.user!.id,
        req.body,
      );
      sendSuccess(res, updated);
    } catch (err) {
      next(err);
    }
  },

  async syncUsers(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const month = typeof req.body?.month === 'string' ? req.body.month : undefined;
      const result = await honorariumService.syncUsersFromSheet(
        req.user!.satkerCode,
        req.user!.id,
        month,
      );
      sendSuccess(res, result);
    } catch (err) {
      next(err);
    }
  },
};
