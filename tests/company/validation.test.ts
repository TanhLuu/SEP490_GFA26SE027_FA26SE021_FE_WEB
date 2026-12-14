import { expect, test } from 'vitest';
import { companyFieldError } from '@/features/company/model/companyProfileValidation';
test('WEB-COMPANY-001 [B] tax ID has 10 digits, or 13 for a branch, with a valid check digit', () => {
  const field = { key: 'taxId', label: 'Mã số thuế', required: true };
  expect(companyFieldError(field, '0101248141')).toBeUndefined();
  expect(companyFieldError(field, '0101248141-001')).toBeUndefined();
  expect(companyFieldError(field, '0101248141001')).toBeUndefined();
  expect(companyFieldError(field, '0101248142')).toBeTruthy();
  expect(companyFieldError(field, '0101248141-000')).toBeTruthy();
  expect(companyFieldError(field, '012345678')).toBeTruthy();
  expect(companyFieldError(field, '01234567890')).toBeTruthy();
});
test('WEB-COMPANY-002 [A] phone rejects foreign and non-digit formats', () => {
  const field = { key: 'phone', label: 'Điện thoại', required: true };
  expect(companyFieldError(field, '0912345678')).toBeUndefined();
  expect(companyFieldError(field, '+84912345678')).toBeTruthy();
});
test('WEB-COMPANY-003 [A] impossible and future founding dates are rejected', () => {
  const field = { key: 'foundedDate', label: 'Ngày thành lập', required: true };
  expect(companyFieldError(field, '2024-02-29')).toBeUndefined();
  expect(companyFieldError(field, '2025-02-29')).toBeTruthy();
  expect(companyFieldError(field, '2999-01-01')).toBeTruthy();
});
