import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, test, vi } from 'vitest';
import { ActionMenu } from '@/shared/ui/ActionMenu';

afterEach(() => vi.restoreAllMocks());

function placeTrigger(top: number) {
  vi.spyOn(HTMLButtonElement.prototype, 'getBoundingClientRect').mockReturnValue({
    top,
    bottom: top + 32,
    left: 900,
    right: 932,
    width: 32,
    height: 32,
    x: 900,
    y: top,
    toJSON: () => ({}),
  });
  vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(44);
}

const items = [{ key: 'reinstate', label: 'Cấp lại quyền', onSelect: vi.fn() }];

test('A row menu floats above the page instead of inside the scrolling table', async () => {
  placeTrigger(100);
  const { container } = render(
    <div style={{ overflow: 'auto' }}>
      <ActionMenu compact label="Thao tác với Nga" items={items} />
    </div>,
  );
  await userEvent.click(screen.getByRole('button', { name: 'Thao tác với Nga' }));

  const menu = await screen.findByRole('menu');
  expect(container.contains(menu)).toBe(false);
  await waitFor(() => expect(menu.style.top).toBe('138px'));
  expect(screen.getByRole('menuitem', { name: 'Cấp lại quyền' })).toHaveFocus();
});

test('A menu near the bottom of the window opens upwards', async () => {
  placeTrigger(window.innerHeight - 40);
  render(<ActionMenu compact label="Thao tác với Nga" items={items} />);
  await userEvent.click(screen.getByRole('button', { name: 'Thao tác với Nga' }));

  const menu = await screen.findByRole('menu');
  await waitFor(() => expect(menu.style.bottom).toBe('46px'));
  expect(menu.style.top).toBe('');
});
