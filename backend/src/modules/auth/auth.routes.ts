import { Router } from 'express';
import { authenticate } from '../../middlewares/auth';
import { validateBody, validateQuery } from '../../middlewares/validate';
import { authController } from './auth.controller';
import {
  devLoginSchema,
  googleLoginSchema,
  mobileGoogleCompleteSchema,
  mobileGooglePollQuerySchema,
  passwordLoginSchema,
  refreshTokenSchema,
} from './auth.schema';

const router = Router();

router.post('/google', validateBody(googleLoginSchema), authController.googleLogin);
router.post('/login', validateBody(passwordLoginSchema), authController.passwordLogin);
router.post(
  '/mobile-google/complete',
  validateBody(mobileGoogleCompleteSchema),
  authController.mobileGoogleComplete,
);
router.get(
  '/mobile-google/poll',
  validateQuery(mobileGooglePollQuerySchema),
  authController.mobileGooglePoll,
);
router.post('/dev-login', validateBody(devLoginSchema), authController.devLogin);
router.get('/config', authController.devConfig);
router.post('/refresh', validateBody(refreshTokenSchema), authController.refresh);
router.post('/logout', authenticate, authController.logout);

export const authRoutes = router;
