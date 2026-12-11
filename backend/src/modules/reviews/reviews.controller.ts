import { NextFunction, Request, Response } from 'express';
import { sendSuccess } from '../../utils/response';
import { reviewsService } from './reviews.service';

export const reviewsController = {
  async reviewPhoto(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const result = await reviewsService.reviewPhoto(
        req.params.id,
        req.body,
        req.user!.id,
        req.user!.satkerCode,
      );
      sendSuccess(res, result);
    } catch (err) {
      next(err);
    }
  },
};
