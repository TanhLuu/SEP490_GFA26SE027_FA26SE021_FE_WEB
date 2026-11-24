import { act, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, expect, test, vi } from 'vitest';
import { AssociationPortalHeader } from '@/features/landing/components/AssociationPortalHeader';
import type { TenantSite } from '@/core/tenantSite';

const site: TenantSite = {
  tenantId: 'association-a',
  subdomain: '123',
  displayName: 'Hiệp hội Hòa Bình',
  shortName: 'HBBA',
  primaryColor: null,
  secondaryColor: null,
  landing: {
    showPackages: true,
    showEvents: true,
    showNews: true,
    showFeaturedMembers: false,
    showMemberCount: false,
    tagline: null,
    version: 1,
    isDefault: false,
  },
};
const ids = ['about', 'packages', 'events', 'news', 'join', 'contact'];

afterEach(() => vi.unstubAllGlobals());

function mount(path = '/') {
  let frame: FrameRequestCallback | undefined;
  vi.spyOn(window, 'requestAnimationFrame').mockImplementation((callback) => {
    frame = callback;
    return 1;
  });
  vi.spyOn(window, 'cancelAnimationFrame').mockImplementation(() => {});
  vi.spyOn(document.documentElement, 'scrollHeight', 'get').mockReturnValue(4000);
  vi.stubGlobal('innerHeight', 800);
  vi.stubGlobal('scrollY', 0);
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
    const top = this.tagName === 'HEADER' ? 0 : 120 + ids.indexOf(this.id) * 600 - window.scrollY;
    const height = this.tagName === 'HEADER' ? 120 : 600;
    return {
      top,
      bottom: top + height,
      height,
      left: 0,
      right: 390,
      width: 390,
      x: 0,
      y: top,
      toJSON() {},
    };
  });
  const view = render(
    <MemoryRouter initialEntries={[path]}>
      <div>
        <AssociationPortalHeader site={site} />
        {ids.map((id) => (
          <section id={id} key={id} />
        ))}
      </div>
    </MemoryRouter>,
  );
  function scroll(y: number) {
    vi.stubGlobal('scrollY', y);
    fireEvent.scroll(window);
    act(() => {
      const next = frame;
      frame = undefined;
      next?.(0);
    });
  }
  return { ...view, scroll };
}

test('scrolling down, to the footer and back up updates the current menu item without navigating', () => {
  const { scroll, container } = mount();
  for (const [y, name] of [
    [0, 'Giới thiệu'],
    [1200, 'Sự kiện'],
    [1800, 'Tin tức'],
    [3200, 'Liên hệ'],
    [600, 'Gói hội viên'],
    [0, 'Giới thiệu'],
  ] as const) {
    scroll(y);
    expect(screen.getByRole('link', { name })).toHaveAttribute('aria-current', 'location');
    expect(container.querySelectorAll('[aria-current]')).toHaveLength(1);
  }
  expect(container.firstElementChild).toHaveStyle('--portal-header-height: 120px');
  expect(window.location.hash).toBe('');
});

test('scrolling news pages preserves the news page selection', () => {
  const { scroll } = mount('/tin-tuc/article-a');
  scroll(0);
  scroll(1200);
  expect(screen.getByRole('link', { name: 'Tin tức' })).toHaveAttribute('aria-current', 'page');
  expect(screen.getByRole('link', { name: 'Sự kiện' })).not.toHaveAttribute('aria-current');
});

test('a section is highlighted once it fills the upper part of the view, under a tall header', () => {
  const { scroll } = mount();
  // Events starts 160px below the 120px header: the reader sees it, the previous rule did not.
  scroll(1040);
  expect(screen.getByRole('link', { name: 'Sự kiện' })).toHaveAttribute('aria-current', 'location');
  expect(screen.getByRole('link', { name: 'Gói hội viên' })).not.toHaveAttribute('aria-current');
});

test('a menu item scrolls to its section again when the address already shows it', () => {
  const scrolled: string[] = [];
  Element.prototype.scrollIntoView = vi.fn(function (this: Element) {
    scrolled.push(this.id);
  });
  mount('/#events');
  fireEvent.click(screen.getByRole('link', { name: 'Sự kiện' }));
  fireEvent.click(screen.getByRole('link', { name: 'Sự kiện' }));
  fireEvent.click(screen.getByRole('link', { name: 'Tin tức' }));
  expect(scrolled).toEqual(['events', 'events', 'news']);
});
