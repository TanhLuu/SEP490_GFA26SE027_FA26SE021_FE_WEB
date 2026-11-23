/**
 * Which plan quotas belong to which feature, for the feature detail sheet. Platform keeps quotas and
 * features as separate catalogs, so this grouping is a Web display rule; a quota missing here is not
 * shown under any feature.
 */
export const FEATURE_QUOTA_CODES: Readonly<Record<string, readonly string[]>> = {
  MEMBERSHIP_ACTIVATION: ['ACTIVE_MEMBERS'],
  EVENT_CREATION: ['EVENTS_PER_MONTH'],
  AI_ACCESS: [
    'AI_QUESTIONS_PER_MEMBER_MONTH',
    'AI_CONCURRENT_REQUESTS',
    'AI_RESERVED_SLOTS',
    'AI_PRIORITY_WEIGHT',
  ],
  ADVANCED_ANALYTICS: ['AI_ANALYSES_PER_MONTH'],
};

/** Quotas whose current consumption the owning service counts live. */
export const LIVE_USAGE_QUOTAS = ['ACTIVE_MEMBERS', 'EVENTS_PER_MONTH'] as const;
export type LiveUsageQuota = (typeof LIVE_USAGE_QUOTAS)[number];

export function quotaCodesOf(featureCode: string): readonly string[] {
  return FEATURE_QUOTA_CODES[featureCode] ?? [];
}
