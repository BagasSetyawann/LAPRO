import { Router } from 'express';
import { authenticate } from '../../middlewares/auth';
import { requireRole } from '../../middlewares/role';
import { enforceSatkerScope } from '../../middlewares/satkerScope';
import { validateBody, validateQuery } from '../../middlewares/validate';
import { honorariumController } from './honorarium.controller';
import {
  honorariumQuerySchema,
  syncHonorariumUsersSchema,
  updateHonorariumConfigSchema,
} from './honorarium.schema';

export const workerHonorariumRoutes = Router();
workerHonorariumRoutes.use(authenticate);
workerHonorariumRoutes.get(
  '/me',
  validateQuery(honorariumQuerySchema),
  honorariumController.getWorkerHonorarium,
);

export const adminHonorariumRoutes = Router();
adminHonorariumRoutes.use(
  authenticate,
  requireRole('admin_kabupaten'),
  enforceSatkerScope,
);
adminHonorariumRoutes.get(
  '/',
  validateQuery(honorariumQuerySchema),
  honorariumController.getAdminHonorarium,
);
adminHonorariumRoutes.get('/config', honorariumController.getConfig);
adminHonorariumRoutes.put(
  '/config',
  validateBody(updateHonorariumConfigSchema),
  honorariumController.updateConfig,
);
adminHonorariumRoutes.post(
  '/sync-users',
  validateBody(syncHonorariumUsersSchema),
  honorariumController.syncUsers,
);
adminHonorariumRoutes.post(
  '/sync',
  validateBody(syncHonorariumUsersSchema),
  honorariumController.syncUsers,
);
