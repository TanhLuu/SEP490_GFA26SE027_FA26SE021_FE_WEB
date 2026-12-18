import { describe, expect, it } from 'vitest';
import { notificationTarget } from '@/features/notification/model/notifications';

describe('notificationTarget for verified-information changes', () => {
  const change = {
    objectType: 'TENANT_CHANGE_REQUEST',
    objectId: '7d1f4f6c-1111-4c3b-9f00-2b6f7a1c0002',
  };

  it('opens the waiting association on its change tab for Super Admins', () => {
    expect(notificationTarget('/admin', change)).toBe(
      '/admin/tenants/7d1f4f6c-1111-4c3b-9f00-2b6f7a1c0002?tab=changes',
    );
  });

  it('opens the profile with its verified information for association admins', () => {
    expect(notificationTarget('/association', change)).toBe('/association/profile');
  });

  it('gives businesses no link', () => {
    expect(notificationTarget('/business', change)).toBeNull();
  });
});
