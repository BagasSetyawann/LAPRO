import { NextFunction, Request, Response } from 'express';
import { sendSuccess } from '../../utils/response';
import { authService } from './auth.service';

export const authController = {
  async googleLogin(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const result = await authService.loginWithGoogle(req.body);
      sendSuccess(res, result);
    } catch (err) {
      next(err);
    }
  },

  async devLogin(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const result = await authService.loginDev(req.body);
      sendSuccess(res, result);
    } catch (err) {
      next(err);
    }
  },

  async devConfig(_req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const result = await authService.getDevConfig();
      sendSuccess(res, result);
    } catch (err) {
      next(err);
    }
  },

  async refresh(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const result = await authService.refresh(req.body);
      sendSuccess(res, result);
    } catch (err) {
      next(err);
    }
  },

  async logout(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const result = await authService.logout(req.user!.sessionId, req.user!.id);
      sendSuccess(res, result);
    } catch (err) {
      next(err);
    }
  },

  async me(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const result = await authService.getMe(req.user!.id);
      sendSuccess(res, result);
    } catch (err) {
      next(err);
    }
  },
};
