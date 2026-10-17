import { describe, expect, it } from 'vitest';
import {
  companyFieldError,
  companyFailureMessage,
} from '@/features/company/model/companyProfileValidation';
import { registrationFields } from '@/features/company/model/companyContracts';
const error = (key: string, value: string) => {
  const field = registrationFields.find((candidate) => candidate.key === key);
  if (!field) throw new Error('Unknown company field');
  return companyFieldError(field, value);
};
describe('company field policy', () => {
  it.each([
    'taxId',
    'legalName',
    'displayName',
    'email',
    'phone',
    'address',
    'foundedDate',
    'description',
  ])('%s cannot be empty', (key) => {
    expect(error(key, '')).toBeTruthy();
  });
  it.each([
    ['taxId', 'anything'],
    ['phone', '090abc5678'],
    ['phone', '1234567'],
    ['email', 'a@localhost'],
    ['email', 'User <a@example.test>'],
    ['address', 'abcd'],
    ['displayName', 'X'],
    ['description', 'short'],
    ['foundedDate', '2026-02-30'],
    ['foundedDate', '2099-01-01'],
    ['foundedDate', '1899-12-31'],
  ])('rejects invalid %s', (key, value) => {
    expect(error(key, value)).toBeTruthy();
  });
  it.each([
    ['taxId', '0123456789'],
    ['taxId', '0123456789-001'],
    ['taxId', '0123456789001'],
    ['phone', '+84 (901) 234-567'],
    ['email', 'a@example.test'],
    ['foundedDate', '2019-01-01'],
    ['description', 'Company introduction\nMore information'],
  ])('accepts valid %s', (key, value) => {
    expect(error(key, value)).toBeUndefined();
  });
});

it('explains legacy duplicate dossiers without suggesting another registration', () => {
  expect(companyFailureMessage('REGISTRATION_ACCOUNT_CONFLICT')).toContain('đối soát');
  expect(companyFailureMessage('COMPANY_EMAIL_REQUIRED')).toBe(
    'Email doanh nghiệp không được để trống.',
  );
  expect(companyFailureMessage('OTHER_ERROR')).toBeUndefined();
});
