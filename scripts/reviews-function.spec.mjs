// Tests de netlify/functions/reviews.ts con fetch mockeado (sin red).
import { afterEach, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { handler } from '../netlify/functions/reviews.ts';

const WEBHOOK = 'https://n8n.test/webhook';
const originalFetch = globalThis.fetch;
const originalError = console.error;
const originalEnv = { ...process.env };
let calls;

function post(body) {
  return handler(
    {
      httpMethod: 'POST',
      headers: { origin: 'https://nomacoda.com' },
      body: JSON.stringify(body)
    },
    {}
  );
}

const valid = { fullName: 'Ana', email: 'ana@example.com', message: 'Genial', rating: 5 };

describe('reviews function', () => {
  beforeEach(() => {
    calls = [];
    process.env.PORTFOLIO_TOKEN = 'test';
    process.env.N8N_REVIEWS_WEBHOOK_URL = WEBHOOK;
    globalThis.fetch = async (url, init) => {
      calls.push({ url: String(url), body: JSON.parse(init.body) });
      return Response.json({});
    };
    console.error = () => {};
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    console.error = originalError;
    process.env = { ...originalEnv };
  });

  it('reenvía la reseña a n8n y no llama a nadie más', async () => {
    const response = await post(valid);

    assert.equal(response.statusCode, 200);
    assert.deepEqual(calls, [{ url: WEBHOOK, body: valid }]);
  });

  it('si falla n8n responde 500', async () => {
    globalThis.fetch = async () => new Response('', { status: 502 });
    assert.equal((await post(valid)).statusCode, 500);
  });

  for (const rating of [0, 6, 2.5, '5', undefined]) {
    it(`rating inválido (${String(rating)}) → 400 sin llamadas`, async () => {
      assert.equal((await post({ ...valid, rating })).statusCode, 400);
      assert.equal(calls.length, 0);
    });
  }
});
