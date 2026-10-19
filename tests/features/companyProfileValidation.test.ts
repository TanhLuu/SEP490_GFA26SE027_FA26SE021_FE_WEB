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
    ['taxId', '012345678'],
    ['taxId', '01234567890'],
    ['taxId', '0123456789-001'],
    ['taxId', '0123456789001'],
    ['taxId', '０１２３４５６７８９'],
    ['phone', '1901234567'],
    ['phone', '090123456'],
    ['phone', '09012345678'],
    ['phone', '+84901234567'],
    ['phone', '090 123 4567'],
    ['phone', '090-123-4567'],
    ['phone', '０９０１２３４５６７'],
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
    ['phone', '0901234567'],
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
