import { Router } from 'express';
import { authenticate } from '../../middlewares/auth';
import { requireRole } from '../../middlewares/role';
import { enforceSatkerScope } from '../../middlewares/satkerScope';
import { validateBody, validateQuery } from '../../middlewares/validate';
import { usersController } from './users.controller';
import { createUserSchema, listUsersQuerySchema, updateUserSchema } from './users.schema';

const router = Router();
router.use(authenticate, requireRole('admin_kabupaten'), enforceSatkerScope);

router.get('/', validateQuery(listUsersQuerySchema), usersController.list);
router.post('/', validateBody(createUserSchema), usersController.create);
router.patch('/:id', validateBody(updateUserSchema), usersController.update);

export const adminUserRoutes = router;
