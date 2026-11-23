import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Link, MemoryRouter, useLocation } from 'react-router';
import { expect, test, vi } from 'vitest';
import { DataTable } from '@/shared/ui/DataTable';
import { TableRow } from '@/shared/ui/TableRow';

function Location() {
  const location = useLocation();
  return <output aria-label="Location">{location.pathname + location.search}</output>;
}

test('a detail row opens from a non-link cell and preserves the destination query', async () => {
  render(
    <MemoryRouter initialEntries={['/list?page=3']}>
      <DataTable
        caption="Items"
        rows={[{ id: 'a' }]}
        rowKey={(row) => row.id}
        rowHref={(row) => `/detail/${row.id}?page=3`}
        columns={[
          { header: 'Name', cell: () => <Link to="/detail/a?page=3">Item A</Link> },
          { header: 'Status', cell: () => 'Active' },
        ]}
      />
      <Location />
    </MemoryRouter>,
  );
  await userEvent.click(screen.getByRole('cell', { name: 'Active' }));
  expect(screen.getByLabelText('Location')).toHaveTextContent('/detail/a?page=3');
});

test('row actions, disabled controls, inputs, labels and secondary links keep their own behavior', async () => {
  const open = vi.fn();
  const edit = vi.fn();
  render(
    <MemoryRouter>
      <table>
        <tbody>
          <TableRow onOpen={open}>
            <td>Plain cell</td>
            <td>
              <button onClick={edit}>
                <svg aria-label="Edit icon" />
              </button>
            </td>
            <td>
              <button disabled>Disabled</button>
            </td>
            <td>
              <label>
                Enabled
                <input type="checkbox" />
              </label>
            </td>
            <td>
              <select aria-label="State">
                <option>Active</option>
                <option>Inactive</option>
              </select>
            </td>
            <td>
              <input aria-label="Search" />
            </td>
            <td>
              <Link to="/other">Other record</Link>
            </td>
          </TableRow>
        </tbody>
      </table>
      <Location />
    </MemoryRouter>,
  );
  await userEvent.click(screen.getByLabelText('Edit icon'));
  fireEvent.click(screen.getByRole('button', { name: 'Disabled' }));
  await userEvent.click(screen.getByText('Enabled'));
  await userEvent.selectOptions(screen.getByLabelText('State'), 'Inactive');
  await userEvent.type(screen.getByLabelText('Search'), 'query');
  await userEvent.click(screen.getByRole('link', { name: 'Other record' }));
  expect(open).not.toHaveBeenCalled();
  expect(edit).toHaveBeenCalledTimes(1);
  expect(screen.getByRole('checkbox')).toBeChecked();
  expect(screen.getByLabelText('Location')).toHaveTextContent('/other');
  await userEvent.click(screen.getByText('Plain cell'));
  expect(open).toHaveBeenCalledTimes(1);
});

test('text selection and modified pointer clicks do not open a row', () => {
  const open = vi.fn();
  render(
    <table>
      <tbody>
        <TableRow onOpen={open}>
          <td>Copy this value</td>
        </TableRow>
      </tbody>
    </table>,
  );
  const cell = screen.getByRole('cell');
  const selection = document.getSelection();
  selection?.removeAllRanges();
  const range = document.createRange();
  range.selectNodeContents(cell);
  selection?.addRange(range);
  expect(selection?.toString()).toBe('Copy this value');
  fireEvent.click(cell);
  selection?.removeAllRanges();
  fireEvent.click(cell, { ctrlKey: true });
  fireEvent.click(cell, { metaKey: true });
  fireEvent.click(cell, { button: 1 });
  expect(open).not.toHaveBeenCalled();
  fireEvent.click(cell);
  expect(open).toHaveBeenCalledTimes(1);
});

test('primary links remain keyboard accessible and static rows have no pointer affordance', async () => {
  render(
    <MemoryRouter>
      <DataTable
        caption="Items"
        rows={['a']}
        rowKey={(row) => row}
        rowHref={() => '/detail/a'}
        columns={[{ header: 'Name', cell: () => <Link to="/detail/a">Item A</Link> }]}
      />
      <table>
        <tbody>
          <TableRow>
            <td>Summary only</td>
          </TableRow>
        </tbody>
      </table>
      <Location />
    </MemoryRouter>,
  );
  await userEvent.tab();
  expect(screen.getByRole('link', { name: 'Item A' })).toHaveFocus();
  await userEvent.keyboard('{Enter}');
  expect(screen.getByLabelText('Location')).toHaveTextContent('/detail/a');
  expect(screen.getByText('Summary only').closest('tr')).not.toHaveClass('cursor-pointer');
});
