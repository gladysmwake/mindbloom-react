import test from 'node:test';
import assert from 'node:assert/strict';
import { AuthService } from '../src/modules/auth/auth.service.js';
import { env } from '../src/config/env.js';
import { prisma } from '../src/config/database.js';

const prismaMutable = prisma as unknown as Record<string, unknown>;

function mockOtpStore() {
  const originalOtpCode = prisma.otpCode;
  let invalidated = false;

  prismaMutable.otpCode = {
    updateMany: async () => ({ count: 0 }),
    create: async () => ({ id: 'otp-test-id' }),
    update: async () => {
      invalidated = true;
      return {};
    },
  };

  return {
    wasInvalidated: () => invalidated,
    restore: () => {
      prismaMutable.otpCode = originalOtpCode;
    },
  };
}

function withProductionOtpConfig(run: () => Promise<void>) {
  const originalNodeEnv = env.NODE_ENV;
  const originalResendApiKey = process.env.RESEND_API_KEY;
  const originalWebhookUrl = process.env.OTP_WEBHOOK_URL;
  const originalFromEmail = process.env.RESEND_FROM_EMAIL;
  const originalAfApiKey = process.env.AFRICASTALKING_API_KEY;
  const originalAfUsername = process.env.AFRICASTALKING_USERNAME;
  const originalAfSenderId = process.env.AFRICASTALKING_SENDER_ID;
  const originalAfApiUrl = process.env.AFRICASTALKING_API_URL;

  env.NODE_ENV = 'production';
  delete process.env.RESEND_API_KEY;
  delete process.env.OTP_WEBHOOK_URL;
  delete process.env.RESEND_FROM_EMAIL;
  delete process.env.AFRICASTALKING_API_KEY;
  delete process.env.AFRICASTALKING_USERNAME;
  delete process.env.AFRICASTALKING_SENDER_ID;
  delete process.env.AFRICASTALKING_API_URL;

  return run().finally(() => {
    env.NODE_ENV = originalNodeEnv;
    if (originalResendApiKey === undefined) delete process.env.RESEND_API_KEY;
    else process.env.RESEND_API_KEY = originalResendApiKey;
    if (originalWebhookUrl === undefined) delete process.env.OTP_WEBHOOK_URL;
    else process.env.OTP_WEBHOOK_URL = originalWebhookUrl;
    if (originalFromEmail === undefined) delete process.env.RESEND_FROM_EMAIL;
    else process.env.RESEND_FROM_EMAIL = originalFromEmail;
    if (originalAfApiKey === undefined) delete process.env.AFRICASTALKING_API_KEY;
    else process.env.AFRICASTALKING_API_KEY = originalAfApiKey;
    if (originalAfUsername === undefined) delete process.env.AFRICASTALKING_USERNAME;
    else process.env.AFRICASTALKING_USERNAME = originalAfUsername;
    if (originalAfSenderId === undefined) delete process.env.AFRICASTALKING_SENDER_ID;
    else process.env.AFRICASTALKING_SENDER_ID = originalAfSenderId;
    if (originalAfApiUrl === undefined) delete process.env.AFRICASTALKING_API_URL;
    else process.env.AFRICASTALKING_API_URL = originalAfApiUrl;
  });
}

test('sendOtp rejects when production delivery is not configured and invalidates the code', async () => {
  await withProductionOtpConfig(async () => {
    const otpStore = mockOtpStore();
    try {
      await assert.rejects(
        AuthService.sendOtp({ contact: '0712345678', purpose: 'VERIFY_CONTACT' }),
        (error: Error & { statusCode?: number; code?: string }) => {
          assert.equal(error.statusCode, 503);
          assert.equal(error.code, 'OTP_DELIVERY_UNAVAILABLE');
          return true;
        }
      );
      assert.equal(otpStore.wasInvalidated(), true);
    } finally {
      otpStore.restore();
    }
  });
});

test('sendOtp rejects failed delivery responses and invalidates the code', async () => {
  await withProductionOtpConfig(async () => {
    const originalFetch = globalThis.fetch;
    const otpStore = mockOtpStore();
    process.env.OTP_WEBHOOK_URL = 'https://otp.example.test';
    globalThis.fetch = async () => new Response(null, { status: 503 });

    try {
      await assert.rejects(
        AuthService.sendOtp({ contact: '0712345678', purpose: 'VERIFY_CONTACT' }),
        (error: Error & { statusCode?: number; code?: string }) => {
          assert.equal(error.statusCode, 502);
          assert.equal(error.code, 'OTP_DELIVERY_FAILED');
          return true;
        }
      );
      assert.equal(otpStore.wasInvalidated(), true);
    } finally {
      globalThis.fetch = originalFetch;
      otpStore.restore();
    }
  });
});

test('sendOtp sends Kenyan phone numbers to Africa’s Talking and accepts queued responses', async () => {
  await withProductionOtpConfig(async () => {
    const originalFetch = globalThis.fetch;
    const otpStore = mockOtpStore();
    let capturedUrl = '';
    let capturedApiKey = '';
    let capturedBody = '';
    process.env.AFRICASTALKING_API_KEY = 'test-api-key';
    process.env.AFRICASTALKING_USERNAME = 'test-app';
    process.env.AFRICASTALKING_SENDER_ID = 'MINDBLOOM';
    globalThis.fetch = async (input, init) => {
      capturedUrl = String(input);
      capturedApiKey = new Headers(init?.headers).get('apiKey') || '';
      capturedBody = String(init?.body);
      return Response.json({
        SMSMessageData: {
          Recipients: [{ statusCode: 102 }],
        },
      });
    };

    try {
      const result = await AuthService.sendOtp({
        contact: '0712345678',
        purpose: 'VERIFY_CONTACT',
      });
      const formData = new URLSearchParams(capturedBody);
      assert.equal(result.sent, true);
      assert.equal(capturedUrl, 'https://api.africastalking.com/version1/messaging');
      assert.equal(capturedApiKey, 'test-api-key');
      assert.equal(formData.get('username'), 'test-app');
      assert.equal(formData.get('to'), '+254712345678');
      assert.equal(formData.get('from'), 'MINDBLOOM');
      assert.match(formData.get('message') || '', /6-digit|code is \d{6}/);
      assert.equal(otpStore.wasInvalidated(), false);
    } finally {
      globalThis.fetch = originalFetch;
      otpStore.restore();
    }
  });
});

test('sendOtp invalidates the code when Africa’s Talking rejects the SMS', async () => {
  await withProductionOtpConfig(async () => {
    const originalFetch = globalThis.fetch;
    const otpStore = mockOtpStore();
    process.env.AFRICASTALKING_API_KEY = 'test-api-key';
    process.env.AFRICASTALKING_USERNAME = 'test-app';
    globalThis.fetch = async () =>
      Response.json({
        SMSMessageData: {
          Recipients: [{ statusCode: 401 }],
        },
      });

    try {
      await assert.rejects(
        AuthService.sendOtp({ contact: '0712345678', purpose: 'VERIFY_CONTACT' }),
        (error: Error & { statusCode?: number; code?: string }) => {
          assert.equal(error.statusCode, 502);
          assert.equal(error.code, 'OTP_DELIVERY_FAILED');
          return true;
        }
      );
      assert.equal(otpStore.wasInvalidated(), true);
    } finally {
      globalThis.fetch = originalFetch;
      otpStore.restore();
    }
  });
});
