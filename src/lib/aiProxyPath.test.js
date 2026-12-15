import assert from 'node:assert/strict';
import { test } from 'node:test';
import { resolveAIEndpointPath } from './aiProxyPath.js';

test('AI routes retain the public API path for the Netlify redirect', () => {
  assert.equal(
    resolveAIEndpointPath('/api/ai/reply'),
    '/api/ai/reply',
  );
  assert.equal(
    resolveAIEndpointPath('/api/ai/pro/job-assistant'),
    '/api/ai/pro/job-assistant',
  );
});

test('other API routes keep their original path', () => {
  assert.equal(resolveAIEndpointPath('/api/users/me'), '/api/users/me');
});
