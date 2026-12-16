import { useCallback, useEffect, useState } from 'react';
import {
  getWorkspaceDailyAIUsageLimit,
  getWorkspaceDailyAIUsageKey,
  getWorkspaceDailyAIUsageDay,
  readWorkspaceDailyAIUsage,
  recordWorkspaceDailyAIUsage,
  type WorkspaceAIUsageFeature,
} from '@/lib/workspaceDailyAIUsage.js';

export function useWorkspaceDailyAIQuota(
  feature: WorkspaceAIUsageFeature,
  userId: string | null | undefined,
  tier: string | null | undefined,
  hasTeacherPlan: boolean,
  hasSponsoredTeacherAccess = false,
) {
  const [usageDay, setUsageDay] = useState(() => getWorkspaceDailyAIUsageDay());
  const [usage, setUsage] = useState<number | null>(null);
  const [loadedKey, setLoadedKey] = useState('');
  const [storageError, setStorageError] = useState('');
  const limit = getWorkspaceDailyAIUsageLimit(tier, hasTeacherPlan, hasSponsoredTeacherAccess);
  const normalizedUserId = userId || 'guest';
  const key = getWorkspaceDailyAIUsageKey(feature, normalizedUserId, usageDay);

  useEffect(() => {
    setLoadedKey('');
    try {
      setUsage(readWorkspaceDailyAIUsage(feature, normalizedUserId, usageDay));
      setStorageError('');
    } catch (reason) {
      setUsage(null);
      setStorageError("Could not read today's AI usage from this browser. Check browser storage settings and reload.");
      console.error('FaceMeX could not read daily AI usage', reason);
    }
    setLoadedKey(key);
  }, [feature, key, normalizedUserId, usageDay]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      const currentDay = getWorkspaceDailyAIUsageDay();
      setUsageDay((previous) => previous === currentDay ? previous : currentDay);
    }, 60_000);
    return () => window.clearInterval(timer);
  }, []);

  const recordUsage = useCallback((): string | null => {
    if (limit === null) return null;
    try {
      setUsage(recordWorkspaceDailyAIUsage(feature, normalizedUserId, usageDay));
      setStorageError('');
      setLoadedKey(key);
      return null;
    } catch (reason) {
      const message = "The response is ready, but today's AI usage could not be saved in this browser. Check browser storage settings before sending another request.";
      setStorageError(message);
      setLoadedKey(key);
      console.error('FaceMeX could not record daily AI usage', reason);
      return message;
    }
  }, [feature, key, limit, normalizedUserId, usageDay]);

  const isReady = loadedKey === key && usage !== null && !storageError;
  const canUseAI = limit === null || (isReady && (usage ?? 0) < limit);
  const remaining = limit === null || !isReady ? null : Math.max(0, limit - (usage ?? 0));
  const statusText = limit === null
    ? 'Unlimited AI usage each day'
    : isReady
      ? `${usage ?? 0} of ${limit} AI uses used today`
      : storageError || "Checking today's AI usage...";
  const blockedMessage = storageError || (isReady
    ? `You've reached today's limit of ${limit} AI uses. Your limit resets tomorrow.`
    : "Today's AI usage is still loading. Please try again in a moment.");

  return {
    limit,
    usage: usage ?? 0,
    remaining,
    isReady,
    canUseAI,
    statusText,
    blockedMessage,
    storageError,
    recordUsage,
  };
}
