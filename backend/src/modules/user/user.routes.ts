import { Router } from 'express';
import { UserController } from './user.controller.js';
import { authMiddleware } from '../../middleware/auth.middleware.js';
import { validateRequest } from '../../middleware/validate.middleware.js';
import { pinRateLimiter } from '../../middleware/rateLimiter.js';
import { updateProfileSchema, updateDiscreetPrivacySchema, verifyPinSchema } from './user.schema.js';

const router = Router();

// All user routes require authentication
router.use(authMiddleware);

router.get('/me', UserController.getMe);
router.patch('/profile', validateRequest(updateProfileSchema), UserController.updateProfile);
router.patch('/discreet-privacy', validateRequest(updateDiscreetPrivacySchema), UserController.updateDiscreetPrivacy);
router.post('/verify-pin', pinRateLimiter, validateRequest(verifyPinSchema), UserController.verifyPin);

// Push notification token registration (Expo push token from device)
router.post('/push-token', UserController.savePushToken);

export default router;
