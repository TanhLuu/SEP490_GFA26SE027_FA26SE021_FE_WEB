import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, expect, it, vi } from 'vitest';
import { apiRequest } from '@/core/api/httpClient';
import { EntitySearchPicker } from '@/features/membership/components/EntitySearchPicker';

vi.mock('@/core/api/httpClient', () => ({ apiRequest: vi.fn() }));
const request = vi.mocked(apiRequest);
beforeEach(() => request.mockReset());

it.each(['total', 'totalCount'] as const)(
  'selects a later page and resets search using %s',
  async (totalKey) => {
    request.mockImplementation(async (_path, options) => {
      const page = Number(options?.query?.page);
      const search = options?.query?.search;
      return {
        items: [
          {
            id: search ? 'searched-id' : `id-${page}`,
            title: search ? 'Search match' : `Choice ${page}`,
          },
        ],
        page,
        pageSize: 2,
        [totalKey]: search ? 1 : 4,
      } as never;
    });
    const selected = vi.fn();
    const user = userEvent.setup();
    render(
      <EntitySearchPicker
        label="Find entity"
        path="/directory"
        pageSize={2}
        totalKey={totalKey}
        emptyMessage="Empty"
        toOption={(item) => ({ id: String(item.id), title: String(item.title) })}
        onSelect={selected}
      />,
    );
    await screen.findByRole('button', { name: 'Choice 1' });
    await user.click(screen.getByRole('button', { name: 'Sau' }));
    await user.click(await screen.findByRole('button', { name: 'Choice 2' }));
    expect(selected).toHaveBeenLastCalledWith({ id: 'id-2', title: 'Choice 2' });
    expect(screen.getByRole('button', { name: 'Sau' })).toBeDisabled();
    await user.type(screen.getByLabelText('Find entity'), 'new');
    await user.click(screen.getByRole('button', { name: 'Tìm' }));
    await screen.findByRole('button', { name: 'Search match' });
    expect(request).toHaveBeenLastCalledWith(
      '/directory',
      expect.objectContaining({ query: { search: 'new', page: 1, pageSize: 2 } }),
    );
    expect(screen.getByRole('button', { name: 'Trước' })).toBeDisabled();
  },
);
