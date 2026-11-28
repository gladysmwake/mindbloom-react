import rateLimit from 'express-rate-limit';

export const apiRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 300,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many requests. Please take a brief pause and try again.',
    error: { code: 'RATE_LIMITED' },
  },
});

export const authRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 15,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many authentication attempts. Please wait 15 minutes before trying again.',
    error: { code: 'AUTH_RATE_LIMITED' },
  },
});

export const pinRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many PIN attempts. Please wait 15 minutes before trying again.',
    error: { code: 'PIN_RATE_LIMITED' },
  },
});

export const communityPostRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 12,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => req.user?.userId || req.ip || 'anonymous',
  message: {
    success: false,
    message: 'You are sharing very quickly. Please take a breath and try again in a moment.',
    error: { code: 'COMMUNITY_RATE_LIMITED' },
  },
});
