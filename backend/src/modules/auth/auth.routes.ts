import { Router } from 'express';
import { AuthController } from './auth.controller.js';
import { validateRequest } from '../../middleware/validate.middleware.js';
import { authMiddleware } from '../../middleware/auth.middleware.js';
import { authRateLimiter } from '../../middleware/rateLimiter.js';
import {
  registerSchema,
  loginSchema,
  refreshTokenSchema,
  sendOtpSchema,
  verifyOtpSchema,
  resetPasswordSchema,
  googleAuthSchema,
} from './auth.schema.js';

const router = Router();

// Public routes (rate-limited to prevent brute-force & credential stuffing)
router.post('/register', authRateLimiter, validateRequest(registerSchema), AuthController.register);
router.post('/login', authRateLimiter, validateRequest(loginSchema), AuthController.login);
router.post('/google', authRateLimiter, validateRequest(googleAuthSchema), AuthController.googleAuth);
router.post('/refresh', authRateLimiter, validateRequest(refreshTokenSchema), AuthController.refresh);
router.post('/send-otp', authRateLimiter, validateRequest(sendOtpSchema), AuthController.sendOtp);
router.post('/verify-otp', authRateLimiter, validateRequest(verifyOtpSchema), AuthController.verifyOtp);
router.post('/reset-password', authRateLimiter, validateRequest(resetPasswordSchema), AuthController.resetPassword);

// Protected logout ("Step away for a moment")
router.post('/logout', authMiddleware, AuthController.logout);

export default router;
