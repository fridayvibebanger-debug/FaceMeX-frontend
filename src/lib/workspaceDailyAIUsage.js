import { isTierAtLeast } from './subscriptionEntitlements.js';

const SUPPORTED_FEATURES = new Set(['pdf_chat', 'career_guidance']);

export function getWorkspaceDailyAIUsageLimit(
  tier,
  hasTeacherPlan = false,
  hasSponsoredTeacherAccess = false,
) {
  if (hasTeacherPlan || hasSponsoredTeacherAccess || isTierAtLeast(tier, 'pro')) return null;
  if (isTierAtLeast(tier, 'plus')) return 30;
  return 3;
}

export function getWorkspaceDailyAIUsageDay(now = new Date()) {
  const date = now instanceof Date ? now : new Date(now);
  if (!Number.isFinite(date.getTime())) throw new Error('The daily usage date is invalid.');

  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getWorkspaceDailyAIUsageKey(feature, userId, usageDay = getWorkspaceDailyAIUsageDay()) {
  if (!SUPPORTED_FEATURES.has(feature)) throw new Error('The AI usage feature is invalid.');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(usageDay)) throw new Error('The daily usage date is invalid.');

  const accountId = encodeURIComponent(String(userId || 'guest'));
  return `facemex_daily_ai_usage_v1:${feature}:${accountId}:${usageDay}`;
}

export function readWorkspaceDailyAIUsage(
  feature,
  userId,
  usageDay = getWorkspaceDailyAIUsageDay(),
  storage = globalThis.localStorage,
) {
  const stored = storage.getItem(getWorkspaceDailyAIUsageKey(feature, userId, usageDay));
  if (stored === null) return 0;

  if (!stored.trim()) throw new Error('The saved daily AI usage count is invalid.');
  const usage = Number(stored);
  if (!Number.isSafeInteger(usage) || usage < 0) {
    throw new Error('The saved daily AI usage count is invalid.');
  }
  return usage;
}

export function recordWorkspaceDailyAIUsage(
  feature,
  userId,
  usageDay = getWorkspaceDailyAIUsageDay(),
  storage = globalThis.localStorage,
) {
  const key = getWorkspaceDailyAIUsageKey(feature, userId, usageDay);
  const nextUsage = readWorkspaceDailyAIUsage(feature, userId, usageDay, storage) + 1;
  storage.setItem(key, String(nextUsage));
  return nextUsage;
}
