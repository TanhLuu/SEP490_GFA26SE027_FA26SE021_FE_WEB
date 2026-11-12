import { describe, expect, it } from 'vitest';
import { notificationTarget } from '@/features/notification/model/notifications';

describe('notificationTarget', () => {
  const payout = { objectType: 'PAYOUT_ACCOUNT', objectId: '7d1f4f6c-1111-4c3b-9f00-2b6f7a1c0001' };

  it('sends Super Admins to the receiving-account review queue', () => {
    expect(notificationTarget('/admin', payout)).toBe('/admin/association-payout-requests');
  });

  it('sends association admins to their receiving account', () => {
    expect(notificationTarget('/association', payout)).toBe('/association/billing?tab=receiving');
  });

  it('gives businesses no link for a receiving-account notice', () => {
    expect(notificationTarget('/business', payout)).toBeNull();
  });
});
