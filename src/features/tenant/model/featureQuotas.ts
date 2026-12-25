export type QuotaCode =
  'ACTIVE_MEMBERS' | 'EVENTS_PER_MONTH' | 'AI_QUESTIONS_PER_MEMBER_MONTH' | 'AI_ANALYSES_PER_MONTH';

/**
 * The plan quota that limits each feature, for the feature detail sheet. Platform keeps quotas and
 * features as separate catalogs, so this pairing is a Web display rule; a feature missing here has
 * no quota of its own.
 */
const FEATURE_QUOTAS: Readonly<Record<string, QuotaCode>> = {
  MEMBERSHIP_ACTIVATION: 'ACTIVE_MEMBERS',
  EVENT_CREATION: 'EVENTS_PER_MONTH',
  AI_ACCESS: 'AI_QUESTIONS_PER_MEMBER_MONTH',
  ADVANCED_ANALYTICS: 'AI_ANALYSES_PER_MONTH',
};

export function quotaOf(featureCode: string): QuotaCode | undefined {
  return FEATURE_QUOTAS[featureCode];
}
