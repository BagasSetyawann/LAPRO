import { Router } from 'express';
import { authenticate } from '../../middlewares/auth';
import { requireRole } from '../../middlewares/role';
import { enforceSatkerScope } from '../../middlewares/satkerScope';
import { validateBody, validateQuery } from '../../middlewares/validate';
import { photosController } from './photos.controller';
import {
  completePhotoSchema,
  initiatePhotoSchema,
  listPhotosQuerySchema,
} from './photos.schema';

export const workerPhotoRoutes = Router();
workerPhotoRoutes.use(authenticate);
workerPhotoRoutes.post('/initiate', validateBody(initiatePhotoSchema), photosController.initiate);
workerPhotoRoutes.post('/:id/complete', validateBody(completePhotoSchema), photosController.complete);
workerPhotoRoutes.get('/', photosController.listWorker);
workerPhotoRoutes.get('/:id', photosController.detailWorker);

export const adminPhotoRoutes = Router();
adminPhotoRoutes.use(authenticate, requireRole('admin_kabupaten'), enforceSatkerScope);
adminPhotoRoutes.get('/', validateQuery(listPhotosQuerySchema), photosController.listAdmin);
adminPhotoRoutes.get('/:id', photosController.detailAdmin);
