import { Router } from 'express';
import { authenticate } from '../../middlewares/auth';
import { requireRole } from '../../middlewares/role';
import { enforceSatkerScope } from '../../middlewares/satkerScope';
import { validateBody, validateQuery } from '../../middlewares/validate';
import { activitiesController } from './activities.controller';
import {
  assignWorkersSchema,
  createActivitySchema,
  listActivitiesQuerySchema,
  updateActivitySchema,
} from './activities.schema';

export const workerActivityRoutes = Router();
workerActivityRoutes.use(authenticate);
workerActivityRoutes.get('/', activitiesController.listWorker);
workerActivityRoutes.get('/compliance', activitiesController.workerCompliance);
workerActivityRoutes.get('/:id', activitiesController.detailWorker);

export const adminActivityRoutes = Router();
adminActivityRoutes.use(authenticate, requireRole('admin_kabupaten'), enforceSatkerScope);
adminActivityRoutes.get('/', validateQuery(listActivitiesQuerySchema), activitiesController.listAdmin);
adminActivityRoutes.post('/', validateBody(createActivitySchema), activitiesController.create);
adminActivityRoutes.get('/:id', activitiesController.detailAdmin);
adminActivityRoutes.put('/:id', validateBody(updateActivitySchema), activitiesController.update);
adminActivityRoutes.delete('/:id', activitiesController.close);
adminActivityRoutes.post(
  '/:id/assignments',
  validateBody(assignWorkersSchema),
  activitiesController.assign,
);
