export type QuotaCode = 'ACTIVE_MEMBERS' | 'EVENTS_PER_MONTH' | 'AI_ANALYSES_PER_MONTH';
/** What the detail sheet counts. The assistant has no plan quota: membership packages limit it. */
export type UsageCode = QuotaCode | 'AI_ACCESS';

/**
 * What the detail sheet of each feature counts. Platform keeps quotas and features as separate
 * catalogs, so this pairing is a Web display rule; a feature missing here has no detail.
 */
const FEATURE_USAGE: Readonly<Record<string, UsageCode>> = {
  MEMBERSHIP_ACTIVATION: 'ACTIVE_MEMBERS',
  EVENT_CREATION: 'EVENTS_PER_MONTH',
  AI_ACCESS: 'AI_ACCESS',
  ADVANCED_ANALYTICS: 'AI_ANALYSES_PER_MONTH',
};

export function usageOf(featureCode: string): UsageCode | undefined {
  return FEATURE_USAGE[featureCode];
}
