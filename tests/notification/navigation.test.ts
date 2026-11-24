import { expect, test } from 'vitest';
import { notificationTarget } from '@/features/notification/model/notifications';
test('WEB-NOTIFY-001 [A] business notifications have no Web link: businesses use the mobile app', () => {
  for (const objectType of ['SURVEY', 'NOTICE', 'MEMBERSHIP', 'B2B_CONNECTION', 'EVENT'])
    expect(
      notificationTarget('/business', { objectType, objectId: 'a', tenantId: 't' }),
    ).toBeNull();
});
test('WEB-NOTIFY-002 [A] association support inbox is not linked from SA', () => {
  const item = { objectType: 'ASSOCIATION_SUPPORT_REQUEST', objectId: 'request-a' };
  expect(notificationTarget('/admin', item)).toBeNull();
  expect(notificationTarget('/association', item)).toBe('/association/support/inbox/request-a');
});
test('WEB-NOTIFY-003 [N] support notification opens each actors own workspace', () => {
  const item = { objectType: 'SUPPORT_REQUEST', objectId: 'request-a' };
  expect(notificationTarget('/admin', item)).toBe('/admin/support-requests/request-a');
  expect(notificationTarget('/association', item)).toBe('/association/support/request-a');
});
test('WEB-NOTIFY-004 [A] unknown objects and missing identifiers do not produce links', () => {
  expect(notificationTarget('/association', { objectType: 'UNKNOWN', objectId: 'a' })).toBeNull();
  expect(
    notificationTarget('/association', { objectType: 'MEMBERSHIP', objectId: null }),
  ).toBeNull();
});
test('WEB-NOTIFY-005 [N] an association notice has no link in the association area', () => {
  expect(notificationTarget('/association', { objectType: 'NOTICE', objectId: 'n-1' })).toBeNull();
});
