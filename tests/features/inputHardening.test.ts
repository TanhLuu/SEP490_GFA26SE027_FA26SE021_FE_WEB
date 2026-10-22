import { describe, expect, it } from 'vitest';
import { validatePhone, validateDisplayName } from '@/features/auth';
import { errorFromResponse } from '@/core/errors/normalizeError';
import { communityErrorMessage } from '@/features/community/model/communityErrors';
describe('input invariants', () => {
  it('rejects invalid optional phones', () => {
    const phones = [
      'abc',
      '9012345678',
      '090123456',
      '09012345678',
      '+84901234567',
      '090 1234567',
      '０９０１２３４５６７',
    ];
    for (const [index, phone] of phones.entries()) {
      expect.soft(validatePhone(phone), `invalid phone case ${index + 1}`).toBeTruthy();
    }
  });
  it('keeps empty phones optional and Vietnamese names valid', () => {
    expect(validatePhone('')).toBeUndefined();
    expect(validatePhone(' 0901234567 ')).toBeUndefined();
    expect(validateDisplayName('Đặng Văn A')).toBeUndefined();
    expect(validateDisplayName('Name\nHidden')).toBeTruthy();
  });
  it('retains only a safe field identifier from backend validation', async () => {
    const error = await errorFromResponse(
      new Response(
        JSON.stringify({
          code: 'VOTING_OPTIONS_DUPLICATE',
          field: 'options',
          detail: 'untrusted content',
        }),
        { status: 400 },
      ),
    );
    expect(error.field).toBe('options');
    expect(communityErrorMessage(error)).toContain('khác nhau');
    const unsafe = await errorFromResponse(
      new Response(JSON.stringify({ field: '<script>' }), { status: 400 }),
    );
    expect(unsafe.field).toBeUndefined();
  });
});
