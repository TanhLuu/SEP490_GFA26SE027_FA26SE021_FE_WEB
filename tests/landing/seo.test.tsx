import { render, screen, fireEvent } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { PageSeo } from '@/core/seo/PageSeo';
import { LandingContent } from '@/features/landing/components/LandingContent';

afterEach(() => window.history.replaceState(null, '', '/'));

test('metadata replaces inherited canonical once and restores it on unmount', () => {
  const original = document.createElement('link');
  original.rel = 'canonical';
  original.href = 'https://example.com/';
  document.head.append(original);
  const previousTitle = document.title;
  const view = render(
    <PageSeo
      title="Hiệp hội A | BizConnect"
      description="Thông tin hiệp hội A"
      path="/tin-tuc/article-1"
    />,
  );
  expect(document.title).toBe('Hiệp hội A | BizConnect');
  expect(document.head.querySelectorAll('link[rel="canonical"]')).toHaveLength(1);
  expect(document.head.querySelector('link[rel="canonical"]')).toHaveAttribute(
    'href',
    `${window.location.origin}/tin-tuc/article-1`,
  );
  expect(document.head.querySelector('meta[property="og:title"]')).toHaveAttribute(
    'content',
    'Hiệp hội A | BizConnect',
  );
  view.unmount();
  expect(document.title).toBe(previousTitle);
  expect(document.head.querySelector('link[rel="canonical"]')).toBe(original);
  original.remove();
});

test('private pages explicitly prevent indexing', () => {
  render(<PageSeo title="BizConnect" description="Đăng nhập" path="/login" noIndex />);
  expect(document.head.querySelector('meta[name="robots"]')).toHaveAttribute(
    'content',
    'noindex, follow',
  );
});

test('marketing content is readable without account APIs and every section link resolves', () => {
  const { container } = render(<LandingContent />);
  expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
  expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
    'Quản lý hiệp hội.Kết nối doanh nghiệp.',
  );
  for (const link of container.querySelectorAll<HTMLAnchorElement>('a[href^="#"]')) {
    const href = link.getAttribute('href');
    expect(href).toBeTruthy();
    if (href) expect(container.querySelector(href)).not.toBeNull();
  }
  const summary = screen.getByText('BizConnect dành cho ai?');
  fireEvent.click(summary);
  expect(summary.closest('details')).toHaveAttribute('open');
  expect(screen.getByText(/Minh họa luồng sử dụng/)).toBeVisible();
});
