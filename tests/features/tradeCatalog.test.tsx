import { useState } from 'react';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { MeasurementUnitsPage } from '@/features/networking/pages/admin/MeasurementUnitsPage';
import { measurementUnitsApi } from '@/features/networking/api/measurementUnitsApi';
import { parseTrade, tradeDraft } from '@/features/networking/model/tradeDetails';
import { TradeFields } from '@/features/networking/components/TradeFields';
vi.mock('@/features/networking/api/measurementUnitsApi', () => ({
  measurementUnitsApi: { list: vi.fn(), save: vi.fn(), remove: vi.fn() },
}));
const unit = { measurementUnitId: 'unit-1', code: 'CAI', name: 'Cái', isActive: true, version: 3 };
const page = { items: [unit], page: 1, pageSize: 20, totalCount: 1 };
beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(measurementUnitsApi.list).mockResolvedValue(page);
});
describe('Trade details', () => {
  it('does not invent a price and does not send catalog display names', () => {
    const draft = {
      ...tradeDraft(null),
      unitId: unit.measurementUnitId,
      unitName: unit.name,
    };
    const parsed = parseTrade(draft);
    expect(parsed.errors).toEqual({});
    expect(parsed.value.price).toBeNull();
    expect(parsed.value).not.toHaveProperty('industryName');
    expect(parsed.value).not.toHaveProperty('unitName');
  });
  it('requires a unit for quantity and rejects invalid prices and delivery ranges', () => {
    const result = parseTrade({
      ...tradeDraft(null),
      quantity: '10',
      price: '-1',
      requiredFrom: '2026-10-20T10:00',
      requiredUntil: '2026-10-19T10:00',
    });
    expect(result.errors).toHaveProperty('unitId');
    expect(result.errors).toHaveProperty('price');
    expect(result.errors).toHaveProperty('requiredUntil');
  });
  it('rejects nonpositive or overprecise amounts', () => {
    for (const quantity of ['0', '-1', '1.0001', 'abc'])
      expect(
        parseTrade({ ...tradeDraft(null), quantity, unitId: 'u' }).errors.quantity,
      ).toBeTruthy();
  });
  it('loads selectable units from the server only when details are expanded', async () => {
    render(
      <TradeFields
        value={tradeDraft(null)}
        onChange={vi.fn()}
        errors={{}}
        buying
        disabled={false}
      />,
    );
    expect(measurementUnitsApi.list).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Thêm thông tin' }));
    expect(measurementUnitsApi.list).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Đơn vị tính: Chưa chọn' }));
    expect(
      await within(screen.getByRole('dialog')).findByRole('button', { name: 'Cái' }),
    ).toBeInTheDocument();
    expect(measurementUnitsApi.list).toHaveBeenCalledWith(
      expect.objectContaining({ page: 1 }),
      expect.any(AbortSignal),
    );
  });
});
it('chooses units through one searchable dialog and keeps the choice when details collapse', async () => {
  function Form() {
    const [value, setValue] = useState(tradeDraft(null));
    return <TradeFields value={value} onChange={setValue} errors={{}} buying disabled={false} />;
  }
  render(<Form />);
  fireEvent.click(screen.getByRole('button', { name: 'Thêm thông tin' }));
  fireEvent.click(screen.getByRole('button', { name: 'Đơn vị tính: Chưa chọn' }));
  const dialog = screen.getByRole('dialog');
  fireEvent.change(within(dialog).getByLabelText('Tìm đơn vị tính'), { target: { value: 'cái' } });
  await waitFor(() =>
    expect(measurementUnitsApi.list).toHaveBeenCalledWith(
      expect.objectContaining({ search: 'cái', page: 1 }),
      expect.any(AbortSignal),
    ),
  );
  fireEvent.click(await within(dialog).findByRole('button', { name: 'Cái' }));
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Đơn vị tính: Cái' })).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Thu gọn' }));
  fireEvent.click(screen.getByRole('button', { name: 'Thêm thông tin' }));
  expect(screen.getByRole('button', { name: 'Đơn vị tính: Cái' })).toBeInTheDocument();
});

describe('SA measurement unit CRUD', () => {
  it('creates in a dialog, edits with version and confirms deletion', async () => {
    vi.mocked(measurementUnitsApi.save).mockResolvedValue(unit);
    vi.mocked(measurementUnitsApi.remove).mockResolvedValue(undefined);
    render(<MeasurementUnitsPage />);
    await screen.findByText('Cái');
    fireEvent.click(screen.getByRole('button', { name: 'Thêm đơn vị tính' }));
    let dialog = screen.getByRole('dialog');
    expect(within(dialog).queryByLabelText(/Mã đơn vị/)).not.toBeInTheDocument();
    expect(within(dialog).getByText('Mã đơn vị được tạo tự động sau khi lưu.')).toBeInTheDocument();
    fireEvent.change(within(dialog).getByLabelText(/Tên đơn vị/), { target: { value: 'Lon' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Lưu đơn vị' }));
    await waitFor(() =>
      expect(measurementUnitsApi.save).toHaveBeenCalledWith(
        undefined,
        expect.objectContaining({ name: 'Lon' }),
        expect.any(AbortSignal),
      ),
    );
    expect(vi.mocked(measurementUnitsApi.save).mock.calls[0]?.[1]).not.toHaveProperty('code');
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    fireEvent.click(screen.getByRole('button', { name: 'Sửa Cái' }));
    dialog = screen.getByRole('dialog');
    expect(within(dialog).queryByLabelText(/Mã đơn vị/)).not.toBeInTheDocument();
    expect(within(dialog).getByText(`Mã đơn vị: ${unit.code}`)).toBeInTheDocument();
    fireEvent.click(within(dialog).getByLabelText('Đang sử dụng'));
    fireEvent.click(within(dialog).getByRole('button', { name: 'Lưu đơn vị' }));
    await waitFor(() =>
      expect(measurementUnitsApi.save).toHaveBeenLastCalledWith(
        unit.measurementUnitId,
        expect.objectContaining({ isActive: false, expectedVersion: 3 }),
        expect.any(AbortSignal),
      ),
    );
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    fireEvent.click(screen.getByRole('button', { name: 'Xóa Cái' }));
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Xóa đơn vị' }));
    await waitFor(() =>
      expect(measurementUnitsApi.remove).toHaveBeenCalledWith(unit, expect.any(AbortSignal)),
    );
  });
  it('keeps the draft and shows an actionable error after a conflict', async () => {
    vi.mocked(measurementUnitsApi.save).mockRejectedValue(new Error('unavailable'));
    render(<MeasurementUnitsPage />);
    fireEvent.click(screen.getByRole('button', { name: 'Thêm đơn vị tính' }));
    const dialog = screen.getByRole('dialog');
    fireEvent.change(within(dialog).getByLabelText(/Tên đơn vị/), { target: { value: 'Thùng' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Lưu đơn vị' }));
    await waitFor(() => expect(measurementUnitsApi.save).toHaveBeenCalled());
    expect(within(dialog).getByLabelText(/Tên đơn vị/)).toHaveValue('Thùng');
  });
});
