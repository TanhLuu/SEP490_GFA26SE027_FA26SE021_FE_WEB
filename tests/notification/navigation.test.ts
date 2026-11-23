import { expect, test } from 'vitest';
import { notificationTarget } from '@/features/notification/model/notifications';
test('WEB-NOTIFY-001 [N] survey notification preserves association context and escapes IDs', () => {
  expect(
    notificationTarget('/business', {
      objectType: 'SURVEY',
      objectId: 'survey/a',
      tenantId: 'tenant/a',
    }),
  ).toBe('/business/community/surveys/survey%2Fa?tenantId=tenant%2Fa');
});
test('WEB-NOTIFY-002 [A] association support inbox is not linked from SA or Business', () => {
  const item = { objectType: 'ASSOCIATION_SUPPORT_REQUEST', objectId: 'request-a' };
  expect(notificationTarget('/admin', item)).toBeNull();
  expect(notificationTarget('/business', item)).toBeNull();
  expect(notificationTarget('/association', item)).toBe('/association/support/inbox/request-a');
});
test('WEB-NOTIFY-003 [N] support notification opens each actors own workspace', () => {
  const item = { objectType: 'SUPPORT_REQUEST', objectId: 'request-a' };
  expect(notificationTarget('/admin', item)).toBe('/admin/support-requests/request-a');
  expect(notificationTarget('/business', item)).toBe('/business/support/request-a');
});
test('WEB-NOTIFY-004 [A] unknown objects and missing identifiers do not produce links', () => {
  expect(notificationTarget('/business', { objectType: 'UNKNOWN', objectId: 'a' })).toBeNull();
  expect(notificationTarget('/business', { objectType: 'MEMBERSHIP', objectId: null })).toBeNull();
});
test('WEB-NOTIFY-005 [N] association notice opens the member notice in its association', () => {
  expect(
    notificationTarget('/business', { objectType: 'NOTICE', objectId: 'n/1', tenantId: 't-1' }),
  ).toBe('/business/community/notices/n%2F1?tenantId=t-1');
  expect(notificationTarget('/association', { objectType: 'NOTICE', objectId: 'n-1' })).toBeNull();
});
