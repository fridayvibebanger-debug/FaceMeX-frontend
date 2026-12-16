import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getWorkspaceDailyAIUsageLimit,
  getWorkspaceDailyAIUsageDay,
  getWorkspaceDailyAIUsageKey,
  readWorkspaceDailyAIUsage,
  recordWorkspaceDailyAIUsage,
} from './workspaceDailyAIUsage.js';

test('sets daily AI usage limits by tier and active teacher plan', () => {
  assert.equal(getWorkspaceDailyAIUsageLimit('free'), 3);
  assert.equal(getWorkspaceDailyAIUsageLimit('plus'), 30);
  assert.equal(getWorkspaceDailyAIUsageLimit('pro'), null);
  assert.equal(getWorkspaceDailyAIUsageLimit('creator'), null);
  assert.equal(getWorkspaceDailyAIUsageLimit('free', true), null);
  assert.equal(getWorkspaceDailyAIUsageLimit('plus', true), null);
  assert.equal(getWorkspaceDailyAIUsageLimit('free', false, true), null);
  assert.equal(getWorkspaceDailyAIUsageLimit('plus', false, true), null);
});

function createMemoryStorage() {
  const values = new Map();
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
  };
}

test('creates separate daily usage keys per account and AI feature', () => {
  const day = '2026-12-16';
  assert.notEqual(
    getWorkspaceDailyAIUsageKey('pdf_chat', 'user-1', day),
    getWorkspaceDailyAIUsageKey('career_guidance', 'user-1', day)
  );
  assert.notEqual(
    getWorkspaceDailyAIUsageKey('pdf_chat', 'user-1', day),
    getWorkspaceDailyAIUsageKey('pdf_chat', 'user-2', day)
  );
  assert.notEqual(
    getWorkspaceDailyAIUsageKey('pdf_chat', 'user-1', day),
    getWorkspaceDailyAIUsageKey('pdf_chat', 'user-1', '2026-12-17')
  );
});

test('reads and records daily AI usage without resetting other features', () => {
  const storage = createMemoryStorage();
  const day = '2026-12-16';
  assert.equal(readWorkspaceDailyAIUsage('pdf_chat', 'user-1', day, storage), 0);
  assert.equal(recordWorkspaceDailyAIUsage('pdf_chat', 'user-1', day, storage), 1);
  assert.equal(recordWorkspaceDailyAIUsage('pdf_chat', 'user-1', day, storage), 2);
  assert.equal(readWorkspaceDailyAIUsage('pdf_chat', 'user-1', day, storage), 2);
  assert.equal(readWorkspaceDailyAIUsage('career_guidance', 'user-1', day, storage), 0);
});

test('uses the local calendar day for daily quota rollover', () => {
  const firstDay = new Date(2026, 11, 16, 12);
  const nextDay = new Date(2026, 11, 17, 12);
  assert.equal(getWorkspaceDailyAIUsageDay(firstDay), '2026-12-16');
  assert.equal(getWorkspaceDailyAIUsageDay(nextDay), '2026-12-17');
});

test('rejects invalid stored usage instead of treating it as zero', () => {
  const storage = {
    getItem: () => 'not-a-count',
    setItem: () => undefined,
  };
  assert.throws(
    () => readWorkspaceDailyAIUsage('pdf_chat', 'user-1', '2026-12-16', storage),
    /saved daily AI usage count is invalid/i
  );
});
