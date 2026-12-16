// Tests de netlify/functions/reviews.ts con fetch mockeado (sin red).
import { afterEach, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { handler } from '../netlify/functions/reviews.ts';

const WEBHOOK = 'https://n8n.test/webhook';
const originalFetch = globalThis.fetch;
const originalError = console.error;
const originalEnv = { ...process.env };
let calls;
let sanityResponse;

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
    sanityResponse = () => Response.json({});
    process.env.PORTFOLIO_TOKEN = 'test';
    process.env.N8N_REVIEWS_WEBHOOK_URL = WEBHOOK;
    process.env.SANITY_WRITE_TOKEN = 'test';
    process.env.SANITY_DATASET = 'development';
    globalThis.fetch = async (url, init) => {
      calls.push({ url: String(url), body: JSON.parse(init.body) });
      return String(url) === WEBHOOK ? Response.json({}) : sanityResponse();
    };
    console.error = () => {};
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    console.error = originalError;
    process.env = { ...originalEnv };
  });

  it('envía a n8n y crea un borrador en Sanity, sin email', async () => {
    const response = await post(valid);

    assert.equal(response.statusCode, 200);
    assert.equal(calls.length, 2);
    assert.equal(calls[0].url, WEBHOOK);
    const doc = calls[1].body.mutations[0].create;
    assert.match(doc._id, /^drafts\./);
    assert.deepEqual(Object.keys(doc).sort(), [
      '_id',
      '_type',
      'createdAt',
      'message',
      'name',
      'rating'
    ]);
  });

  it('sin nombre usa "Anónimo"', async () => {
    await post({ ...valid, fullName: '' });
    assert.equal(calls[1].body.mutations[0].create.name, 'Anónimo');
  });

  it('un fallo de Sanity no rompe la respuesta', async () => {
    sanityResponse = () => new Response('boom', { status: 500 });
    assert.equal((await post(valid)).statusCode, 200);
  });

  it('si falla n8n no se escribe en Sanity', async () => {
    globalThis.fetch = async (url) => {
      calls.push({ url: String(url) });
      return new Response('', { status: 502 });
    };
    assert.equal((await post(valid)).statusCode, 500);
    assert.equal(calls.length, 1);
  });

  for (const rating of [0, 6, 2.5, '5', undefined]) {
    it(`rating inválido (${String(rating)}) → 400 sin llamadas`, async () => {
      assert.equal((await post({ ...valid, rating })).statusCode, 400);
      assert.equal(calls.length, 0);
    });
  }
});
