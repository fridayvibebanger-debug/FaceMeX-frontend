import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createCareerSearchHandler } from '../career-search.js';

const configuredEnv = {
  SUPABASE_URL: 'https://example.supabase.co',
  SUPABASE_ANON_KEY: 'public-anon-key',
  GOOGLE_CUSTOM_SEARCH_API_KEY: 'server-only-key',
  GOOGLE_CUSTOM_SEARCH_ENGINE_ID: 'engine-id',
};

function createEvent({ method = 'GET', query = 'software developer', authorization = 'Bearer valid-session' } = {}) {
  return {
    httpMethod: method,
    headers: { authorization },
    queryStringParameters: { query },
  };
}

function createVerifier(valid = true) {
  return () => ({
    auth: {
      getUser: async () => ({
        data: { user: valid ? { id: 'user-123' } : null },
        error: valid ? null : new Error('invalid token'),
      }),
    },
  });
}

test('requires authentication before calling Google Search', async () => {
  let providerCalls = 0;
  const handler = createCareerSearchHandler({
    env: configuredEnv,
    createClientFn: createVerifier(false),
    fetchImpl: async () => {
      providerCalls += 1;
      throw new Error('Google must not be called.');
    },
  });

  const response = await handler(createEvent());
  assert.equal(response.statusCode, 401);
  assert.equal(providerCalls, 0);
});

test('rejects invalid search queries without calling Google', async () => {
  let providerCalls = 0;
  const handler = createCareerSearchHandler({
    env: configuredEnv,
    createClientFn: createVerifier(),
    fetchImpl: async () => {
      providerCalls += 1;
      throw new Error('Google must not be called.');
    },
  });

  assert.equal((await handler(createEvent({ query: '' }))).statusCode, 400);
  assert.equal((await handler(createEvent({ query: 'x'.repeat(241) }))).statusCode, 400);
  assert.equal(providerCalls, 0);
});

test('searches Google in South Africa and returns bounded source links', async () => {
  let requestedUrl;
  const handler = createCareerSearchHandler({
    env: configuredEnv,
    createClientFn: createVerifier(),
    fetchImpl: async (url) => {
      requestedUrl = new URL(url);
      return new Response(JSON.stringify({
        items: [
          {
            title: 'Career path',
            link: 'https://example.org/careers',
            snippet: 'Study options and career routes.',
            displayLink: 'example.org',
            pagemap: { metatags: [{ 'article:published_time': '2024-06-10T09:30:00Z' }] },
          },
          { title: 'Unsafe', link: 'javascript:alert(1)', snippet: 'ignored' },
          { link: 'https://example.org/missing-title' },
        ],
      }), { status: 200, headers: { 'content-type': 'application/json' } });
    },
  });

  const response = await handler(createEvent());
  assert.equal(response.statusCode, 200);
  assert.equal(requestedUrl.searchParams.get('key'), configuredEnv.GOOGLE_CUSTOM_SEARCH_API_KEY);
  assert.equal(requestedUrl.searchParams.get('gl'), 'za');
  assert.match(requestedUrl.searchParams.get('q'), /software developer South Africa careers courses/);
  assert.ok(JSON.parse(response.body).searchedAt);
  assert.deepEqual(JSON.parse(response.body).results, [{
    title: 'Career path',
    link: 'https://example.org/careers',
    snippet: 'Study options and career routes.',
    displayLink: 'example.org',
    sourceDate: '2024-06-10T09:30:00.000Z',
  }]);
  assert.equal(response.body.includes(configuredEnv.GOOGLE_CUSTOM_SEARCH_API_KEY), false);
});

test('reports missing Google configuration and provider failures without exposing credentials', async () => {
  const missingConfig = createCareerSearchHandler({
    env: { ...configuredEnv, GOOGLE_CUSTOM_SEARCH_API_KEY: '' },
    createClientFn: createVerifier(),
  });
  assert.equal((await missingConfig(createEvent())).statusCode, 503);

  const providerFailure = createCareerSearchHandler({
    env: configuredEnv,
    createClientFn: createVerifier(),
    fetchImpl: async () => new Response('{}', { status: 429 }),
  });
  const response = await providerFailure(createEvent());
  assert.equal(response.statusCode, 502);
  assert.equal(response.body.includes(configuredEnv.GOOGLE_CUSTOM_SEARCH_API_KEY), false);
});
