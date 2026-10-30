import { expect, test } from 'vitest';
import { staffCanOpen } from '@/features/tenant/model/staffAccess';
test('WEB-ACCESS-007 [N] custom staff with content read can open news details', () => {
  expect(staffCanOpen('/association/community/content/article-a', ['COMMUNITY_CONTENT_READ'])).toBe(
    true,
  );
});
test('WEB-ACCESS-008 [A] content permission does not open voting or financial workspace', () => {
  expect(staffCanOpen('/association/community/voting', ['COMMUNITY_CONTENT_READ'])).toBe(false);
  expect(staffCanOpen('/association/billing', ['COMMUNITY_CONTENT_READ'])).toBe(false);
});
test('WEB-ACCESS-009 [A] tenant support permission does not open SA support workspace', () => {
  expect(staffCanOpen('/association/support/request-a', ['TENANT_SUPPORT_READ'])).toBe(true);
  expect(staffCanOpen('/admin/support-requests/request-a', ['TENANT_SUPPORT_READ'])).toBe(false);
});
