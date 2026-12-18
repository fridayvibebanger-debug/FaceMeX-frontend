export type WorkspaceAIUsageFeature = 'pdf_chat' | 'career_guidance';

export interface WorkspaceAIUsageStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export function getWorkspaceDailyAIUsageLimit(
  tier: string | null | undefined,
  hasTeacherPlan?: boolean,
  hasSponsoredTeacherAccess?: boolean
): number | null;
export function getWorkspaceDailyAIUsageDay(now?: Date | number): string;
export function getWorkspaceDailyAIUsageKey(
  feature: WorkspaceAIUsageFeature,
  userId: string | null | undefined,
  usageDay?: string
): string;
export function readWorkspaceDailyAIUsage(
  feature: WorkspaceAIUsageFeature,
  userId: string | null | undefined,
  usageDay?: string,
  storage?: WorkspaceAIUsageStorage
): number;
export function recordWorkspaceDailyAIUsage(
  feature: WorkspaceAIUsageFeature,
  userId: string | null | undefined,
  usageDay?: string,
  storage?: WorkspaceAIUsageStorage
): number;
