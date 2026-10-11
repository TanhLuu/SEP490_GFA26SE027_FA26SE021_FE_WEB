import { act, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { platformApi } from '@/features/platform';
import { TenantColorScope } from '@/features/tenant/components/TenantColorScope';
import { tenantColorStyle } from '@/features/tenant/model/tenantColors';

describe('Association scoped colors', () => {
  it('ignores absent/invalid colors and never changes semantic status colors', () => {
    expect(tenantColorStyle(null)).toEqual({});
    expect(tenantColorStyle({ primaryColor: 'url(script)', secondaryColor: '#fff' })).toEqual({});
    const style = tenantColorStyle({ primaryColor: '#123456', secondaryColor: '#abcdef' });
    expect(style).toHaveProperty('--bc-color-action-primary', '#123456');
    expect(Object.keys(style).every((key) => !/success|warning|danger|error/.test(key))).toBe(true);
  });

  it('darkens pale action backgrounds to keep white text readable', () => {
    const style = tenantColorStyle({ primaryColor: '#ffffff', secondaryColor: null });
    const color = String(style['--bc-color-action-primary' as keyof typeof style]);
    const n = parseInt(color.slice(1, 3), 16) / 255;
    const luminance = n <= 0.04045 ? n / 12.92 : ((n + 0.055) / 1.055) ** 2.4;
    expect(1.05 / (luminance + 0.05)).toBeGreaterThanOrEqual(4.5);
  });

  it('switches tenant colors without stale answers or changes to the outer Business/SA theme', async () => {
    let completeB!: (value: {
      tenantId: string;
      primaryColor: string;
      secondaryColor: null;
    }) => void;
    const api = vi.spyOn(platformApi, 'associationColors').mockImplementation(async (id) => {
      if (id === 'B')
        return new Promise((resolve) => {
          completeB = resolve;
        });
      return { tenantId: id, primaryColor: '#123456', secondaryColor: null };
    });
    const view = render(
      <div data-testid="outer">
        <TenantColorScope tenantId="A">
          <p>Content</p>
        </TenantColorScope>
      </div>,
    );
    const scope = () => view.container.querySelector('[data-tenant-colors]') as HTMLElement;
    await waitFor(() =>
      expect(scope().style.getPropertyValue('--bc-color-action-primary')).toBe('#123456'),
    );
    expect(screen.getByTestId('outer').style.length).toBe(0);
    expect(document.documentElement.style.length).toBe(0);
    view.rerender(
      <div data-testid="outer">
        <TenantColorScope tenantId="B">
          <p>Content</p>
        </TenantColorScope>
      </div>,
    );
    expect(scope().style.length).toBe(0);
    view.rerender(
      <div data-testid="outer">
        <TenantColorScope tenantId="C">
          <p>Content</p>
        </TenantColorScope>
      </div>,
    );
    await waitFor(() =>
      expect(scope().style.getPropertyValue('--bc-color-action-primary')).toBe('#123456'),
    );
    await act(async () =>
      completeB({ tenantId: 'B', primaryColor: '#ff0000', secondaryColor: null }),
    );
    expect(scope().dataset.tenantColors).toBe('C');
    expect(scope().style.getPropertyValue('--bc-color-action-primary')).toBe('#123456');
    expect(api.mock.calls.map((c) => c[0])).toEqual(['A', 'B', 'C']);
  });

  it('falls back to BizConnect colors when the association colors endpoint fails', async () => {
    vi.spyOn(platformApi, 'associationColors').mockRejectedValue(new Error('Not active'));
    const view = render(
      <TenantColorScope tenantId="closed">
        <p>Existing screen still works</p>
      </TenantColorScope>,
    );
    await waitFor(() => expect(platformApi.associationColors).toHaveBeenCalled());
    expect(screen.getByText('Existing screen still works')).toBeInTheDocument();
    expect((view.container.firstChild as HTMLElement).style.length).toBe(0);
  });
});
