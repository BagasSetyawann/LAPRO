import cors from 'cors';
import express, { Router } from 'express';
import helmet from 'helmet';
import { env } from './config/env';
import { authenticate } from './middlewares/auth';
import { errorHandler } from './middlewares/errorHandler';
import { requireRole } from './middlewares/role';
import { enforceSatkerScope } from './middlewares/satkerScope';
import { validateBody, validateQuery } from './middlewares/validate';
import {
  adminActivityRoutes,
  workerActivityRoutes,
} from './modules/activities/activities.routes';
import { authController } from './modules/auth/auth.controller';
import { authRoutes } from './modules/auth/auth.routes';
import { dashboardRoutes } from './modules/dashboard/dashboard.routes';
import {
  adminHonorariumRoutes,
  workerHonorariumRoutes,
} from './modules/honorarium/honorarium.routes';
import { photosController } from './modules/photos/photos.controller';
import { adminPhotoRoutes, workerPhotoRoutes } from './modules/photos/photos.routes';
import { mapPointsQuerySchema } from './modules/photos/photos.schema';
import { adminReportRoutes } from './modules/reports/reports.routes';
import { reviewsController } from './modules/reviews/reviews.controller';
import { reviewPhotoSchema } from './modules/reviews/reviews.schema';
import { storageRoutes } from './modules/storage/storage.routes';
import { adminUserRoutes } from './modules/users/users.routes';
import { AppError, sendSuccess } from './utils/response';

export function createApp() {
  const app = express();

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    }),
  );
  const configuredOrigins = env.FRONTEND_URL.split(',')
    .map((o) => o.trim())
    .filter(Boolean);
  const allowedOrigins = Array.from(
    new Set([...configuredOrigins, 'https://lapro-iota.vercel.app']),
  );

  app.use(
    cors({
      origin: env.NODE_ENV === 'production' ? allowedOrigins : true,
      credentials: true,
    }),
  );

  // Storage presigned route must run before express.json() so raw binary PUT works cleanly
  app.use('/api/v1/storage', storageRoutes);

  app.use(express.json({ limit: '2mb' }));

  app.get('/api/v1/health', (_req, res) => {
    sendSuccess(res, {
      status: 'ok',
      service: 'lapro-backend',
      storageDriver: env.STORAGE_DRIVER,
      queueDriver: env.QUEUE_DRIVER,
      satkerCode: env.DEFAULT_SATKER_CODE,
    });
  });

  const api = Router();

  // Auth & Profile
  api.use('/auth', authRoutes);
  api.get('/me', authenticate, authController.me);

  // Field Worker Endpoints
  api.get('/activities/:id/photos', authenticate, photosController.listWorker);
  api.use('/activities', workerActivityRoutes);
  api.use('/photos', workerPhotoRoutes);
  api.use('/honorarium', workerHonorariumRoutes);
  api.get('/sync/status', authenticate, photosController.syncStatus);

  // Admin Kabupaten Endpoints (Auth + Role + Satker Scope)
  api.use('/admin/dashboard', dashboardRoutes);
  api.use('/admin/activities', adminActivityRoutes);
  api.use('/admin/users', adminUserRoutes);
  api.use('/admin/honorarium', adminHonorariumRoutes);
  api.use('/admin/photos', adminPhotoRoutes);
  api.post(
    '/admin/photos/:id/review',
    authenticate,
    requireRole('admin_kabupaten'),
    enforceSatkerScope,
    validateBody(reviewPhotoSchema),
    reviewsController.reviewPhoto,
  );
  api.get(
    '/admin/map/points',
    authenticate,
    requireRole('admin_kabupaten'),
    enforceSatkerScope,
    validateQuery(mapPointsQuerySchema),
    photosController.mapPoints,
  );
  api.use('/admin/reports', adminReportRoutes);

  app.use('/api/v1', api);

  app.use((_req, _res, next) => {
    next(new AppError(404, 'ROUTE_NOT_FOUND', 'Endpoint API tidak ditemukan'));
  });

  app.use(errorHandler);

  return app;
}

const app = createApp();
export default app;
