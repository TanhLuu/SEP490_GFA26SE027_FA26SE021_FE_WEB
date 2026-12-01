import { expect, test } from 'vitest';
import { staffCanOpen } from '@/features/tenant';

test('Staff open fee invoices with the invoice permission, never the payout account or the audit log', () => {
  const invoiceReader = ['BILLING_INVOICE_READ'];
  expect(staffCanOpen('/association/billing', invoiceReader)).toBe(true);
  expect(staffCanOpen('/association/billing/invoices/abc', invoiceReader)).toBe(true);
  expect(staffCanOpen('/association/billing?tab=receiving', invoiceReader)).toBe(false);
  expect(staffCanOpen('/association/insights/audit', invoiceReader)).toBe(false);

  // The platform subscription permissions no longer open the association's invoices.
  expect(staffCanOpen('/association/billing', ['TENANT_SUBSCRIPTION_READ'])).toBe(false);
  expect(staffCanOpen('/association/subscription', ['TENANT_SUBSCRIPTION_READ'])).toBe(true);
});

test('Legal documents stay with the Association Admin even for staff with the profile permissions', () => {
  const profile = ['TENANT_PROFILE_READ', 'TENANT_PROFILE_UPDATE'];
  expect(staffCanOpen('/association/profile', profile)).toBe(true);
  expect(staffCanOpen('/association/legal-documents', profile)).toBe(false);
});
