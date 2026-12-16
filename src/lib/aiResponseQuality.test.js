import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  FACEMEX_GLOBAL_AI_RESPONSE_POLICY,
  applyGlobalAIResponsePolicy,
  buildGlobalAIResponseInstruction,
  prepareAIRequestBody,
  requiresCurrentAIInformation,
} from './aiResponseQuality.js';

test('detects changing information without forcing freshness for stable questions', () => {
  assert.equal(requiresCurrentAIInformation('What is the current CIPC annual return fee?'), true);
  assert.equal(requiresCurrentAIInformation('What are the current university application deadlines?'), true);
  assert.equal(requiresCurrentAIInformation('Explain photosynthesis.'), false);
  assert.match(buildGlobalAIResponseInstruction('What is the current VAT threshold?'), /not verified as current/);
});

test('adds shared policy to provider messages once and preserves existing instructions', () => {
  const payload = { messages: [{ role: 'system', content: 'Keep responses focused.' }, { role: 'user', content: 'Explain photosynthesis.' }], task: 'general_chat' };
  const prepared = applyGlobalAIResponsePolicy(payload);
  assert.match(prepared.messages[0].content, new RegExp(FACEMEX_GLOBAL_AI_RESPONSE_POLICY.slice(0, 24)));
  assert.match(prepared.messages[0].content, /Keep responses focused\./);
  assert.strictEqual(applyGlobalAIResponsePolicy(prepared), prepared);
  assert.equal(payload.messages[0].content, 'Keep responses focused.');
});

test('prepares AI request bodies only for supported AI endpoints', () => {
  const body = JSON.stringify({ messages: [{ role: 'user', content: 'Explain photosynthesis.' }] });
  const prepared = JSON.parse(prepareAIRequestBody('/api/ai/deepseek', body));
  assert.match(prepared.messages[0].content, /FACE MEX GLOBAL RESPONSE QUALITY/);
  assert.equal(prepareAIRequestBody('/api/profile', body), body);
});