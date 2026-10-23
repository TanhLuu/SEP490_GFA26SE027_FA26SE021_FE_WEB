import { describe, expect, it } from 'vitest';
import { accessContextWithOnboarding } from '@/core/auth/accessContext';

describe('Account onboarding identity', () => {
  it('onboarding identity cannot replace a live assignment or produce a Super Admin', () => {
    const context = {
      status: 'resolved',
      role: 'SUPER_ADMIN',
      scopeType: 'PLATFORM',
      scopeId: null,
    } as const;
    expect(accessContextWithOnboarding(context, { onboardingRole: 'BUSINESS_OWNER' })).toBe(
      context,
    );
    expect(accessContextWithOnboarding({ status: 'unresolved' }, {})).toEqual({
      status: 'unresolved',
    });
  });
});
