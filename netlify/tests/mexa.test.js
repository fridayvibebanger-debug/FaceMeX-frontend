import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createMexaHandler } from '../functions/mexa.js';

function request(message, history = []) {
  return { httpMethod: 'POST', body: JSON.stringify({ message, history }) };
}

function responseBody(response) {
  return JSON.parse(response.body);
}

test('uses the same global instructions when MEXA falls back to DeepSeek', async () => {
  const requests = [];
  const handler = createMexaHandler({
    env: { OPENAI_API_KEY: 'test-openai-key', DEEPSEEK_API_KEY: 'test-deepseek-key' },
    fetchImpl: async (url, options) => {
      requests.push({ url, payload: JSON.parse(options.body) });
      if (url.includes('openai.com')) return new Response('unavailable', { status: 503 });
      return new Response(JSON.stringify({
        choices: [{ message: { content: 'Here is the verified answer.' } }],
      }), { status: 200 });
    },
  });

  const originalError = console.error;
  console.error = () => {};
  try {
    const response = await handler(request(
      'What is the current South African VAT threshold?',
      [{ role: 'user', content: 'I am asking about South Africa.' }],
    ));
    assert.equal(response.statusCode, 200);
    assert.deepEqual(responseBody(response), {
      ok: true,
      reply: 'Here is the verified answer.',
      provider: 'deepseek',
    });
  } finally {
    console.error = originalError;
  }

  assert.equal(requests.length, 2);
  assert.equal(requests[0].payload.messages[0].content, requests[1].payload.messages[0].content);
  assert.match(requests[0].payload.messages[0].content, /not verified as current/);
  assert.deepEqual(requests[1].payload.messages[1], {
    role: 'user',
    content: 'I am asking about South Africa.',
  });
});

test('reports missing and unavailable AI providers as failures, not successful replies', async () => {
  const missingProviderHandler = createMexaHandler({ env: {}, fetchImpl: async () => {
    throw new Error('fetch should not be called');
  } });
  const notConfigured = await missingProviderHandler(request('Explain photosynthesis.'));
  assert.equal(notConfigured.statusCode, 503);
  assert.equal(responseBody(notConfigured).ok, false);

  const unavailableHandler = createMexaHandler({
    env: { OPENAI_API_KEY: 'test-key' },
    fetchImpl: async () => new Response('unavailable', { status: 503 }),
  });
  const originalError = console.error;
  console.error = () => {};
  try {
    const unavailable = await unavailableHandler(request('Explain photosynthesis.'));
    assert.equal(unavailable.statusCode, 502);
    assert.equal(responseBody(unavailable).ok, false);
    assert.equal(responseBody(unavailable).error, 'ai_provider_unavailable');
  } finally {
    console.error = originalError;
  }
});

test('keeps local route navigation available without a configured provider', async () => {
  const handler = createMexaHandler({ env: {} });
  const response = await handler(request('Open career'));
  assert.equal(response.statusCode, 200);
  assert.equal(responseBody(response).route, '/career-ai');
});
