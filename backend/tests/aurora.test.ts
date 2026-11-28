import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import jwt from 'jsonwebtoken';
import { app } from '../src/app.js';
import { env } from '../src/config/env.js';
import { UserRole } from '../src/types/index.js';

interface AuroraApiResponse {
  success: boolean;
  data?: { reply?: string };
  error?: { code?: string };
}

let server: http.Server;
let baseUrl: string;

const originalFetch = globalThis.fetch;
const originalGeminiApiKey = process.env.GEMINI_API_KEY;
const originalGeminiModel = process.env.GEMINI_MODEL;

test.before(async () => {
  await new Promise<void>((resolve) => {
    server = app.listen(0, '127.0.0.1', () => {
      const address = server.address() as { port: number };
      baseUrl = `http://127.0.0.1:${address.port}`;
      resolve();
    });
  });
});

test.after(async () => {
  globalThis.fetch = originalFetch;
  if (originalGeminiApiKey === undefined) delete process.env.GEMINI_API_KEY;
  else process.env.GEMINI_API_KEY = originalGeminiApiKey;
  if (originalGeminiModel === undefined) delete process.env.GEMINI_MODEL;
  else process.env.GEMINI_MODEL = originalGeminiModel;

  await new Promise<void>((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()));
  });
});

function signToken() {
  return jwt.sign({ userId: 'aurora-test-user', role: UserRole.MEMBER }, env.JWT_ACCESS_SECRET, {
    algorithm: 'HS256',
    expiresIn: '15m',
  });
}

function postAurora(body: unknown) {
  return new Promise<{ status: number; body: AuroraApiResponse }>((resolve, reject) => {
    const request = http.request(`${baseUrl}/api/v1/aurora`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${signToken()}`,
        'Content-Type': 'application/json',
      },
    }, (response) => {
      const chunks: Buffer[] = [];
      response.on('data', (chunk: Buffer) => chunks.push(chunk));
      response.on('end', () => {
        try {
          resolve({
            status: response.statusCode || 0,
            body: JSON.parse(Buffer.concat(chunks).toString()) as AuroraApiResponse,
          });
        } catch (error) {
          reject(error);
        }
      });
    });
    request.on('error', reject);
    request.end(JSON.stringify(body));
  });
}

test('Aurora reports missing Gemini configuration instead of returning a canned reply', async () => {
  delete process.env.GEMINI_API_KEY;
  let providerCalled = false;
  globalThis.fetch = async () => {
    providerCalled = true;
    throw new Error('Gemini should not be called without a configured key.');
  };

  const response = await postAurora({ message: 'I feel overwhelmed.', mode: 'reflect' });

  assert.equal(response.status, 503);
  assert.equal(response.body.error?.code, 'AI_NOT_CONFIGURED');
  assert.equal(response.body.success, false);
  assert.equal(providerCalled, false);
});

test('Aurora accepts the frontend reflect mode and calls the configured Gemini model', async () => {
  process.env.GEMINI_API_KEY = 'test-gemini-key';
  process.env.GEMINI_MODEL = 'gemini-3.5-flash-lite';

  let capturedUrl = '';
  let capturedApiKey = '';
  let capturedRequest: {
    systemInstruction?: { parts?: Array<{ text?: string }> };
    contents?: Array<{ role: string; parts: Array<{ text?: string }> }>;
  } = {};
  globalThis.fetch = async (input, init) => {
    capturedUrl = String(input);
    capturedApiKey = new Headers(init?.headers).get('x-goog-api-key') || '';
    capturedRequest = JSON.parse(String(init?.body));
    return Response.json({
      candidates: [{ content: { parts: [{ text: 'That sounds difficult. What feels most important right now?' }] } }],
    });
  };

  const response = await postAurora({
    message: 'I feel overwhelmed.',
    mode: 'reflect',
    history: [
      { role: 'assistant', content: 'I am here to listen.' },
      { role: 'user', content: 'Today has been hard.' },
    ],
  });
  const requestUrl = new URL(capturedUrl);

  assert.equal(response.status, 200);
  assert.equal(response.body.success, true);
  assert.equal(response.body.data?.reply, 'That sounds difficult. What feels most important right now?');
  assert.equal(requestUrl.pathname, '/v1beta/models/gemini-3.5-flash-lite:generateContent');
  assert.equal(requestUrl.searchParams.has('key'), false);
  assert.equal(capturedApiKey, 'test-gemini-key');
  assert.match(capturedRequest.systemInstruction?.parts?.[0]?.text || '', /self-inquiry/i);
  assert.deepEqual(capturedRequest.contents?.map((content) => content.role), ['model', 'user', 'user']);
});

test('Aurora surfaces Gemini provider errors instead of treating them as successful replies', async () => {
  process.env.GEMINI_API_KEY = 'test-gemini-key';
  globalThis.fetch = async () =>
    Response.json({ error: { message: 'Invalid key detail must not be exposed.' } }, { status: 403 });

  const response = await postAurora({ message: 'Can you help me reflect?', mode: 'reflect' });

  assert.equal(response.status, 502);
  assert.equal(response.body.error?.code, 'AI_PROVIDER_ERROR');
  assert.equal(response.body.success, false);
  assert.doesNotMatch(JSON.stringify(response.body), /Invalid key detail/);
});
