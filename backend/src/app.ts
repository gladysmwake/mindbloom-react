import crypto from 'crypto';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { env } from './config/env.js';
import routes from './routes/index.js';
import { ResponseUtil } from './utils/response.js';
import { getErrorDetails } from './utils/errors.js';
import { apiRateLimiter } from './middleware/rateLimiter.js';

export const app = express();

// Hide framework fingerprint
app.disable('x-powered-by');

// Render forwards the original client address through one trusted proxy hop.
app.set('trust proxy', env.NODE_ENV === 'production' ? 1 : false);

// Request correlation ID — attaches a safe per-request ID without logging body/PII
const SAFE_REQ_ID_RE = /^[a-zA-Z0-9_-]{1,64}$/;
app.use((req, res, next) => {
  const incoming = req.header('x-request-id');
  const requestId = incoming && SAFE_REQ_ID_RE.test(incoming) ? incoming : crypto.randomUUID();
  req.requestId = requestId;
  res.setHeader('X-Request-Id', requestId);
  next();
});

// Helmet: comprehensive security headers (CSP, HSTS, referrer policy, XSS filter, etc.)
app.use(
  helmet({
    contentSecurityPolicy: false, // disabled for API — no HTML served
    hsts: env.NODE_ENV === 'production' ? { maxAge: 31536000, includeSubDomains: true } : false,
  })
);

// Additional fine-grained headers not covered by helmet defaults
app.use((_req, res, next) => {
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'geolocation=(), camera=()');
  next();
});

// Strict CORS allowlist
app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || env.CORS_ORIGIN.includes(origin)) {
        return callback(null, true);
      }
      return callback(new Error('Origin not allowed by CORS policy.'));
    },
    credentials: true,
  })
);

// Allow larger base64 voice note payloads (up to 1hr voice-optimized audio) only on circle chat
app.use('/api/v1/community/circles', express.json({ limit: '22mb' }));
app.use(express.json({ limit: '100kb' }));
app.use(express.urlencoded({ extended: true, limit: '100kb' }));
app.use('/api/v1', apiRateLimiter);

// Central API Router
app.use('/api/v1', routes);

// 404 handler
app.use((_req, res) => {
  ResponseUtil.error(res, 'The requested sanctuary route does not exist.', 404, null, 'NOT_FOUND');
});

// Global error handler — never expose stack traces in production or log request bodies
app.use((err: unknown, req: express.Request, res: express.Response, _next: express.NextFunction) => {
  const reqId = req.requestId ?? 'unknown';
  const { message } = getErrorDetails(err, 'Unknown error');
  if (env.NODE_ENV === 'production') {
    console.error(`[Unhandled Error] [reqId=${reqId}] ${req.method} ${req.path}:`, message);
  } else {
    console.error(`[Unhandled Error] [reqId=${reqId}] ${req.method} ${req.path}:`, err);
  }
  ResponseUtil.error(res, 'An unexpected moment occurred. Please try again.', 500, null, 'INTERNAL_SERVER_ERROR');
});
