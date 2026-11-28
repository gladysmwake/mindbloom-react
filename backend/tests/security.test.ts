import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import jwt from 'jsonwebtoken';
import { app } from '../src/app.js';
import { env } from '../src/config/env.js';
import { prisma } from '../src/config/database.js';
import { UserRole } from '../src/types/index.js';

interface ApiJson {
  data?: {
    pagination?: {
      page: number;
      per_page: number;
      total: number;
      totalPages: number;
    };
  };
  error?: {
    code?: string;
  };
}

const prismaMutable = prisma as unknown as Record<string, unknown>;

let server: http.Server;
let baseUrl: string;

test.before(async () => {
  await new Promise<void>((resolve) => {
    server = app.listen(0, '127.0.0.1', () => {
      const addr = server.address() as { port: number };
      baseUrl = `http://127.0.0.1:${addr.port}`;
      resolve();
    });
  });
});

test.after(async () => {
  await new Promise<void>((resolve, reject) => {
    server.close((err) => (err ? reject(err) : resolve()));
  });
});

function signToken(userId: string, role: UserRole, nickname = 'tester') {
  return jwt.sign({ userId, role, nickname }, env.JWT_ACCESS_SECRET, {
    algorithm: 'HS256',
    expiresIn: '15m',
  });
}

test('Cross-user isolation & pagination: GET /journal/mood/history scopes query to req.user.userId and paginates', async (t) => {
  let capturedFindArgs: { where: { userId: string }; skip: number; take: number } | null = null;
  let capturedCountWhere: { userId: string } | null = null;
  const origDelegate = prisma.moodCheckIn;
  t.after(() => {
    prismaMutable.moodCheckIn = origDelegate;
  });
  prismaMutable.moodCheckIn = {
    findMany: async (args: { where: { userId: string }; skip: number; take: number }) => {
      capturedFindArgs = args;
      return [
        {
          id: 'mood-1',
          userId: 'user-a',
          moodScore: 4,
          moodLabel: 'Calm',
          createdAt: new Date().toISOString(),
        },
      ];
    },
    count: async (args?: { where?: { userId: string } }) => {
      capturedCountWhere = args?.where ?? null;
      return 12;
    },
  };

  const tokenA = signToken('user-a', UserRole.MEMBER, 'alice');

  // Attempt to tamper with query params or custom headers to read user-b's mood history
  const res = await fetch(`${baseUrl}/api/v1/journal/mood/history?userId=user-b&page=2&per_page=5`, {
    headers: {
      Authorization: `Bearer ${tokenA}`,
      'X-User-Id': 'user-b',
    },
  });

  assert.equal(res.status, 200);
  const body = (await res.json()) as ApiJson;
  assert.ok(capturedFindArgs, 'Prisma findMany should have been called');
  const findArgs = capturedFindArgs as { where: { userId: string }; skip: number; take: number };
  const countWhere = capturedCountWhere as { userId: string } | null;
  assert.equal(findArgs.where.userId, 'user-a', 'Must scope strictly to authenticated user-a');
  assert.equal(countWhere?.userId, 'user-a');
  assert.equal(findArgs.skip, 5);
  assert.equal(findArgs.take, 5);
  assert.equal(body.data?.pagination?.page, 2);
  assert.equal(body.data?.pagination?.per_page, 5);
  assert.equal(body.data?.pagination?.total, 12);
  assert.equal(body.data?.pagination?.totalPages, 3);
  assert.ok(res.headers.get('x-request-id'), 'Response must include X-Request-Id correlation header');
});

test('RBAC: /journal/research-insights rejects unauthenticated and MEMBER users, allows MODERATOR', async (t) => {
  const origDelegate = prisma.moodCheckIn;
  t.after(() => {
    prismaMutable.moodCheckIn = origDelegate;
  });
  prismaMutable.moodCheckIn = {
    findMany: async () => [],
  };

  // 1. Unauthenticated -> 401
  const unauthRes = await fetch(`${baseUrl}/api/v1/journal/research-insights`);
  assert.equal(unauthRes.status, 401);

  // 2. Regular MEMBER -> 403
  const memberToken = signToken('user-member', UserRole.MEMBER);
  const memberRes = await fetch(`${baseUrl}/api/v1/journal/research-insights`, {
    headers: { Authorization: `Bearer ${memberToken}` },
  });
  assert.equal(memberRes.status, 403);

  // 3. MODERATOR -> 200
  const modToken = signToken('user-mod', UserRole.MODERATOR);
  const modRes = await fetch(`${baseUrl}/api/v1/journal/research-insights`, {
    headers: { Authorization: `Bearer ${modToken}` },
  });
  assert.equal(modRes.status, 200);
});

test('Age cohort and gender immutability: PATCH /user/profile never forwards them to Prisma', async (t) => {
  let capturedUpdateData: Record<string, unknown> | null = null;
  const origDelegate = prisma.user;
  t.after(() => {
    prismaMutable.user = origDelegate;
  });
  prismaMutable.user = {
    update: async (args?: { data?: Record<string, unknown> }) => {
      capturedUpdateData = args?.data ?? null;
      return {
        id: 'user-a',
        nickname: (args?.data?.nickname as string | undefined) ?? 'alice',
        ageBand: '18-24',
      };
    },
  };

  const token = signToken('user-a', UserRole.MEMBER, 'alice');
  const res = await fetch(`${baseUrl}/api/v1/user/profile`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      nickname: 'alice_updated',
      ageBand: '35-44',
      gender: 'MALE',
      genderCustom: 'must not be applied',
      primaryStruggles: ['anxiety', 'sleep'],
    }),
  });

  assert.equal(res.status, 200);
  assert.ok(capturedUpdateData, 'Prisma user.update should have been called');
  const updateData = capturedUpdateData as Record<string, unknown>;
  assert.equal(updateData.nickname, 'alice_updated');
  assert.equal('ageBand' in updateData, false, 'ageBand must never be forwarded to Prisma update');
  assert.equal('gender' in updateData, false, 'gender must never be forwarded to Prisma update');
  assert.equal('genderCustom' in updateData, false, 'genderCustom must never be forwarded to Prisma update');
  assert.deepEqual(updateData.primaryStruggles, ['anxiety', 'sleep']);
});

test('Profile updates reject more than three primary struggles', async () => {
  const token = signToken('user-a', UserRole.MEMBER, 'alice');
  const res = await fetch(`${baseUrl}/api/v1/user/profile`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      primaryStruggles: ['anxiety', 'sleep', 'burnout', 'grief'],
    }),
  });

  assert.equal(res.status, 422);
});

test('JWT algorithm confusion: unsigned alg=none token is rejected with 401', async () => {
  const header = Buffer.from(JSON.stringify({ alg: 'none', typ: 'JWT' })).toString('base64url');
  const payload = Buffer.from(
    JSON.stringify({ userId: 'attacker', role: 'ADMIN', nickname: 'root' })
  ).toString('base64url');
  const forgedToken = `${header}.${payload}.`;

  const res = await fetch(`${baseUrl}/api/v1/journal/mood/history`, {
    headers: { Authorization: `Bearer ${forgedToken}` },
  });

  assert.equal(res.status, 401);
});

test('IDOR ownership enforcement: PATCH/DELETE /journal/mood/:id and /arcade/sessions/:gameId return 404 for non-owners', async (t) => {
  const origMood = prisma.moodCheckIn;
  const origSession = prisma.gameSession;
  t.after(() => {
    prismaMutable.moodCheckIn = origMood;
    prismaMutable.gameSession = origSession;
  });

  prismaMutable.moodCheckIn = {
    findFirst: async () => null,
    deleteMany: async () => ({ count: 0 }),
  };
  prismaMutable.gameSession = {
    findUnique: async () => null,
    deleteMany: async () => ({ count: 0 }),
  };

  const tokenA = signToken('user-a', UserRole.MEMBER);

  const patchMood = await fetch(`${baseUrl}/api/v1/journal/mood/other-users-mood`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tokenA}` },
    body: JSON.stringify({ moodScore: 5 }),
  });
  assert.equal(patchMood.status, 404);

  const delMood = await fetch(`${baseUrl}/api/v1/journal/mood/other-users-mood`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${tokenA}` },
  });
  assert.equal(delMood.status, 404);

  const patchSession = await fetch(`${baseUrl}/api/v1/arcade/sessions/bubble_pop`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tokenA}` },
    body: JSON.stringify({ score: 999 }),
  });
  assert.equal(patchSession.status, 404);

  const delSession = await fetch(`${baseUrl}/api/v1/arcade/sessions/bubble_pop`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${tokenA}` },
  });
  assert.equal(delSession.status, 404);
});

test('Community IDOR & user scoping: circle message edit/delete enforce ownership and RSVP toggles scope to req.user.userId', async (t) => {
  const origCircleMessage = prisma.circleMessage;
  const origEventRsvp = prisma.eventRsvp;
  let capturedRsvpUserId: string | null = null;

  t.after(() => {
    prismaMutable.circleMessage = origCircleMessage;
    prismaMutable.eventRsvp = origEventRsvp;
  });

  prismaMutable.circleMessage = {
    findFirst: async () => null,
    deleteMany: async () => ({ count: 0 }),
  };

  prismaMutable.eventRsvp = {
    findUnique: async (args?: { where?: { userId_eventId?: { userId?: string } } }) => {
      capturedRsvpUserId = args?.where?.userId_eventId?.userId ?? null;
      return null;
    },
    create: async () => ({ id: 'rsvp-1' }),
    count: async () => 1,
  };

  const tokenA = signToken('user-a', UserRole.MEMBER, 'alice');

  const patchMsg = await fetch(`${baseUrl}/api/v1/community/circles/circle-1/messages/other-msg`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tokenA}` },
    body: JSON.stringify({ text: 'hijack attempt' }),
  });
  assert.equal(patchMsg.status, 404);

  const delMsg = await fetch(`${baseUrl}/api/v1/community/circles/circle-1/messages/other-msg`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${tokenA}` },
  });
  assert.equal(delMsg.status, 404);

  const rsvpRes = await fetch(`${baseUrl}/api/v1/community/events/ev1/rsvp`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tokenA}` },
    body: JSON.stringify({ userId: 'user-b' }),
  });
  assert.equal(rsvpRes.status, 200);
  assert.equal(capturedRsvpUserId, 'user-a', 'RSVP must ignore body userId and scope to authenticated user-a');
});

test('Auth uniqueness & reset security: duplicate contact returns 409 CONTACT_TAKEN and resetPassword rejects standard access JWTs', async (t) => {
  const origUser = prisma.user;
  let capturedWhereContact: string | null = null;

  t.after(() => {
    prismaMutable.user = origUser;
  });

  prismaMutable.user = {
    findUnique: async (args?: { where?: { contact?: string } }) => {
      capturedWhereContact = args?.where?.contact ?? null;
      return { id: 'existing-user' };
    },
  };

  const dupRes = await fetch(`${baseUrl}/api/v1/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      nickname: 'Kofi',
      contact: '0712 345 678',
      password: 'Password123!',
    }),
  });

  assert.equal(dupRes.status, 409);
  const dupBody = (await dupRes.json()) as ApiJson;
  assert.equal(dupBody.error?.code, 'CONTACT_TAKEN');
  assert.equal(capturedWhereContact, '+254712345678', 'Phone number must be normalized to E.164 before uniqueness check');

  // Weak passwords must be rejected on registration
  const weakRes = await fetch(`${baseUrl}/api/v1/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      nickname: 'WeakPassUser',
      contact: 'weak@mindbloom.test',
      password: 'password123',
    }),
  });
  assert.equal(weakRes.status, 422);

  // A normal access JWT must NOT be accepted as a password reset token
  const normalToken = signToken('user-a', UserRole.MEMBER, 'alice');
  const resetRes = await fetch(`${baseUrl}/api/v1/auth/reset-password`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      resetToken: normalToken,
      newPassword: 'NewPassword123!',
    }),
  });
  assert.equal(resetRes.status, 400);
});

test('Community safety filter: blocks crisis & harm-encouragement posts with 422 before DB write', async () => {
  const token = signToken('user-a', UserRole.MEMBER, 'alice');

  const crisisRes = await fetch(`${baseUrl}/api/v1/community/circles/circle-1/messages`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ text: 'I want to kill myself tonight' }),
  });
  assert.equal(crisisRes.status, 422);
  const crisisBody = (await crisisRes.json()) as ApiJson;
  assert.equal(crisisBody.error?.code, 'SAFETY_CRISIS_INTERVENTION');

  const harmRes = await fetch(`${baseUrl}/api/v1/community/wins`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ title: 'go die already', isPublic: true }),
  });
  assert.equal(harmRes.status, 422);
  const harmBody = (await harmRes.json()) as ApiJson;
  assert.equal(harmBody.error?.code, 'CONTENT_BLOCKED');
});

test('Community moderation & reporting: MEMBER cannot list reports (403); MODERATOR can remove reported message', async (t) => {
  const origMsg = prisma.circleMessage;
  const origReport = prisma.messageReport;
  let deletedMsgId: string | null = null;

  t.after(() => {
    prismaMutable.circleMessage = origMsg;
    prismaMutable.messageReport = origReport;
  });

  prismaMutable.circleMessage = {
    findFirst: async () => ({ id: 'bad-msg-1' }),
    deleteMany: async (args?: { where?: { id?: string } }) => {
      deletedMsgId = args?.where?.id ?? null;
      return { count: 1 };
    },
  };

  prismaMutable.messageReport = {
    upsert: async () => ({ id: 'rep-1' }),
    findMany: async () => [{ id: 'rep-1', messageId: 'bad-msg-1', status: 'OPEN' }],
    count: async () => 1,
    findUnique: async () => ({ id: 'rep-1', circleId: 'c1', messageId: 'bad-msg-1', status: 'OPEN' }),
    updateMany: async () => ({ count: 1 }),
  };

  const memberToken = signToken('user-a', UserRole.MEMBER, 'alice');
  const modToken = signToken('mod-1', UserRole.MODERATOR, 'mod');

  const repRes = await fetch(`${baseUrl}/api/v1/community/circles/c1/messages/bad-msg-1/report`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${memberToken}` },
    body: JSON.stringify({ reason: 'safety' }),
  });
  assert.equal(repRes.status, 201);

  const memberList = await fetch(`${baseUrl}/api/v1/community/reports`, {
    headers: { Authorization: `Bearer ${memberToken}` },
  });
  assert.equal(memberList.status, 403);

  const modList = await fetch(`${baseUrl}/api/v1/community/reports`, {
    headers: { Authorization: `Bearer ${modToken}` },
  });
  assert.equal(modList.status, 200);

  const modAct = await fetch(`${baseUrl}/api/v1/community/reports/rep-1`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${modToken}` },
    body: JSON.stringify({ action: 'REMOVE_MESSAGE' }),
  });
  assert.equal(modAct.status, 200);
  assert.equal(deletedMsgId, 'bad-msg-1');
});
