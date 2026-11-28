import crypto from 'crypto';
import dotenv from 'dotenv';
dotenv.config();

const isProd = process.env.NODE_ENV === 'production';

function requireSecret(name: string): string {
  const val = process.env[name];
  if (val && val.length >= 32) return val;
  if (isProd) {
    throw new Error(`[SECURITY FATAL] Missing or weak ${name} in production environment.`);
  }
  console.warn(`[SECURITY WARN] ${name} is not set or <32 chars; generating ephemeral dev secret.`);
  return crypto.randomBytes(32).toString('hex');
}

export const env = {
  NODE_ENV: process.env.NODE_ENV || 'development',
  PORT: parseInt(process.env.PORT || '5000', 10),
  DATABASE_URL: process.env.DATABASE_URL || '',
  JWT_ACCESS_SECRET: requireSecret('JWT_ACCESS_SECRET'),
  JWT_REFRESH_SECRET: requireSecret('JWT_REFRESH_SECRET'),
  JWT_ACCESS_EXPIRES_IN: '15m',
  JWT_REFRESH_EXPIRES_DAYS: 30,
  CORS_ORIGIN: (process.env.CORS_ORIGIN || 'http://localhost:8081,http://localhost:19006')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean),
};
