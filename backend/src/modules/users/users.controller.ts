import { UserRole } from '@prisma/client';
import { NextFunction, Request, Response } from 'express';
import { sendSuccess } from '../../utils/response';
import { usersService } from './users.service';

export const usersController = {
  async list(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const result = await usersService.list({
        satkerCode: req.user!.satkerCode,
        role: req.query.role as UserRole | undefined,
        isActive: req.query.isActive as boolean | undefined,
        search: req.query.search as string | undefined,
        page: Number(req.query.page || 1),
        limit: Number(req.query.limit || 50),
      });
      sendSuccess(res, result.items, result.meta);
    } catch (err) {
      next(err);
    }
  },

  async create(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const created = await usersService.create(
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
      const updated = await usersService.update(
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
