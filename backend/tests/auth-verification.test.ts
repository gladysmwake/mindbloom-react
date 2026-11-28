import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import { AuthService } from '../src/modules/auth/auth.service.js';
import { env } from '../src/config/env.js';
import { prisma } from '../src/config/database.js';
import { HashUtil } from '../src/utils/hash.js';
import { UserRole } from '../src/types/index.js';

const prismaMutable = prisma as unknown as Record<string, unknown>;

test('register creates a phone account and issues a session without OTP verification', async () => {
  const originalUser = prisma.user;
  const originalRefreshToken = prisma.refreshToken;
  const originalHash = HashUtil.hash;
  const user = {
    id: 'user-unverified',
    nickname: 'Kofi',
    contact: '+254712345678',
    contactVerified: false,
    role: UserRole.MEMBER,
    ageBand: null,
    discreetMode: false,
    createdAt: new Date(),
  };
  prismaMutable.user = {
    findUnique: async () => null,
    create: async () => user,
  };
  prismaMutable.refreshToken = { create: async () => ({}) };
  HashUtil.hash = async () => 'password-hash';

  try {
    const result = await AuthService.register({
      nickname: 'Kofi',
      contact: '0712345678',
      password: 'password123',
    });
    assert.equal(result.user, user);
    assert.equal(typeof result.accessToken, 'string');
    assert.equal(typeof result.refreshToken, 'string');
    assert.equal(user.contactVerified, false);
  } finally {
    prismaMutable.user = originalUser;
    prismaMutable.refreshToken = originalRefreshToken;
    HashUtil.hash = originalHash;
  }
});

test('login accepts an unverified phone account when its password is valid', async () => {
  const originalUser = prisma.user;
  const originalRefreshToken = prisma.refreshToken;
  const originalVerify = HashUtil.verify;
  const originalHash = HashUtil.hash;
  prismaMutable.user = {
    findUnique: async () => ({
      id: 'user-unverified',
      nickname: 'Kofi',
      contact: '+254712345678',
      contactVerified: false,
      passwordHash: 'password-hash',
      role: UserRole.MEMBER,
    }),
  };
  prismaMutable.refreshToken = { create: async () => ({}) };
  HashUtil.verify = async () => true;
  HashUtil.hash = async () => 'refresh-token-hash';

  try {
    const result = await AuthService.login({ identifier: '0712345678', password: 'password123' });
    assert.equal(result.user.contactVerified, false);
    assert.equal(typeof result.accessToken, 'string');
  } finally {
    prismaMutable.user = originalUser;
    prismaMutable.refreshToken = originalRefreshToken;
    HashUtil.verify = originalVerify;
    HashUtil.hash = originalHash;
  }
});

test('login allows email accounts without inbox OTP verification', async () => {
  const originalUser = prisma.user;
  const originalRefreshToken = prisma.refreshToken;
  const originalVerify = HashUtil.verify;
  const originalHash = HashUtil.hash;
  prismaMutable.user = {
    findUnique: async () => ({
      id: 'email-user',
      nickname: 'Amara',
      contact: 'amara@example.com',
      contactVerified: false,
      passwordHash: 'password-hash',
      role: UserRole.MEMBER,
    }),
  };
  prismaMutable.refreshToken = { create: async () => ({}) };
  HashUtil.verify = async () => true;
  HashUtil.hash = async () => 'refresh-token-hash';

  try {
    const result = await AuthService.login({
      identifier: 'amara@example.com',
      password: 'password123',
    });
    assert.equal(result.user.contactVerified, false);
    assert.equal(typeof result.accessToken, 'string');
  } finally {
    prismaMutable.user = originalUser;
    prismaMutable.refreshToken = originalRefreshToken;
    HashUtil.verify = originalVerify;
    HashUtil.hash = originalHash;
  }
});

test('refreshTokens allows sessions for unverified phone accounts', async () => {
  const originalUser = prisma.user;
  const originalRefreshToken = prisma.refreshToken;
  const originalVerify = HashUtil.verify;
  const originalHash = HashUtil.hash;
  let tokenRevoked = false;
  prismaMutable.refreshToken = {
    findMany: async () => [{ id: 'refresh-1', tokenHash: 'stored-hash' }],
    deleteMany: async () => {
      tokenRevoked = true;
      return { count: 1 };
    },
    create: async () => ({}),
  };
  prismaMutable.user = {
    findUnique: async () => ({
      id: 'user-unverified',
      nickname: 'Kofi',
      role: UserRole.MEMBER,
      contact: '+254712345678',
      contactVerified: false,
    }),
  };
  HashUtil.verify = async () => true;
  HashUtil.hash = async () => 'refresh-token-hash';
  const refreshToken = jwt.sign(
    { userId: 'user-unverified' },
    env.JWT_REFRESH_SECRET,
    { algorithm: 'HS256', expiresIn: '10m' }
  );

  try {
    const result = await AuthService.refreshTokens(refreshToken);
    assert.equal(tokenRevoked, true);
    assert.equal(typeof result.accessToken, 'string');
    assert.equal(typeof result.refreshToken, 'string');
  } finally {
    prismaMutable.user = originalUser;
    prismaMutable.refreshToken = originalRefreshToken;
    HashUtil.verify = originalVerify;
    HashUtil.hash = originalHash;
  }
});

test('refreshTokens rejects a refresh token already consumed by a concurrent request', async () => {
  const originalRefreshToken = prisma.refreshToken;
  const originalVerify = HashUtil.verify;
  prismaMutable.refreshToken = {
    findMany: async () => [{ id: 'refresh-1', tokenHash: 'stored-hash' }],
    deleteMany: async () => ({ count: 0 }),
  };
  HashUtil.verify = async () => true;
  const refreshToken = jwt.sign(
    { userId: 'user-unverified' },
    env.JWT_REFRESH_SECRET,
    { algorithm: 'HS256', expiresIn: '10m' }
  );

  try {
    await assert.rejects(
      AuthService.refreshTokens(refreshToken),
      /Invalid or expired session/
    );
  } finally {
    prismaMutable.refreshToken = originalRefreshToken;
    HashUtil.verify = originalVerify;
  }
});

test('contact OTP verification issues a session only after marking the account verified', async () => {
  const originalUser = prisma.user;
  const originalOtpCode = prisma.otpCode;
  const originalRefreshToken = prisma.refreshToken;
  const originalHash = HashUtil.hash;
  const code = '123456';
  const account = {
    id: 'user-to-verify',
    nickname: 'Amara',
    contact: '+254712345678',
    contactVerified: false,
    role: UserRole.MEMBER,
    ageBand: null,
    discreetMode: false,
    createdAt: new Date(),
  };
  prismaMutable.otpCode = {
    findFirst: async () => ({
      id: 'otp-1',
      codeHash: crypto.createHash('sha256').update(code).digest('hex'),
      attempts: 0,
    }),
    update: async () => ({}),
  };
  prismaMutable.user = {
    findUnique: async () => account,
    updateMany: async () => ({ count: 1 }),
  };
  prismaMutable.refreshToken = {
    create: async () => ({}),
  };
  HashUtil.hash = async () => 'refresh-token-hash';

  try {
    const result = await AuthService.verifyOtp({
      contact: '0712345678',
      code,
      purpose: 'VERIFY_CONTACT',
    });
    if (!('user' in result)) {
      throw new Error('Contact verification should return a user session.');
    }
    assert.equal(result.verified, true);
    assert.equal(result.user.contactVerified, true);
    assert.equal(typeof result.accessToken, 'string');
    assert.equal(typeof result.refreshToken, 'string');
  } finally {
    prismaMutable.user = originalUser;
    prismaMutable.otpCode = originalOtpCode;
    prismaMutable.refreshToken = originalRefreshToken;
    HashUtil.hash = originalHash;
  }
});
