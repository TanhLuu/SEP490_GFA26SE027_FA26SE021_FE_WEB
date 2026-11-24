import { fireEvent, render, screen } from '@testing-library/react';
import { expect, test } from 'vitest';
import { CompanyLogoImage } from '@/features/company/components/CompanyLogoImage';
import { CompanyPreviewContent } from '@/features/company/components/CompanyPreviewContent';

const reference = `logo-company-a-file.bin#${'a'.repeat(64)}`;

test('stored logos use the configured Gateway rather than a storage reference as an image URL', () => {
  render(
    <CompanyPreviewContent
      company={{ companyId: 'company-a', displayName: 'An Bình', logoObjectKey: reference }}
    />,
  );
  const image = screen.getByAltText('');
  expect(image.getAttribute('src')).toContain(
    '/company-membership/api/companies/company-a/logo?v=',
  );
  expect(image.getAttribute('src')).not.toBe(reference);
  expect(screen.getByText('An Bình')).toBeTruthy();
});

test('an unreadable logo falls back and a replacement retries with a fresh image URL', () => {
  const { rerender } = render(
    <CompanyLogoImage
      companyId="company-a"
      reference={reference}
      alt="Logo"
      fallback={<span>Chữ viết tắt</span>}
    />,
  );
  const source = screen.getByAltText('Logo').getAttribute('src');
  fireEvent.error(screen.getByAltText('Logo'));
  expect(screen.queryByAltText('Logo')).toBeNull();
  expect(screen.getByText('Chữ viết tắt')).toBeTruthy();
  rerender(
    <CompanyLogoImage
      companyId="company-a"
      reference="logo-replaced.bin#new"
      alt="Logo"
      fallback={<span>Chữ viết tắt</span>}
    />,
  );
  expect(screen.getByAltText('Logo').getAttribute('src')).not.toBe(source);
  expect(screen.queryByText('Chữ viết tắt')).toBeNull();
});

test('absent logos have no broken image or storage request', () => {
  render(
    <CompanyLogoImage
      companyId="company-a"
      reference=""
      alt="Logo"
      fallback={<span>Doanh nghiệp</span>}
    />,
  );
  expect(screen.queryByAltText('Logo')).toBeNull();
  expect(screen.getByText('Doanh nghiệp')).toBeTruthy();
});
