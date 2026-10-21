import { useState } from 'react';
import { Button, SelectField, TextField } from '@/shared/ui';
import { MeasurementUnitPicker } from './MeasurementUnitPicker';
import type { TradeDraft } from '../model/tradeDetails';
interface Props {
  value: TradeDraft;
  onChange: (value: TradeDraft) => void;
  errors: Record<string, string>;
  buying: boolean;
  disabled: boolean;
}
export function TradeFields({ value: d, onChange, errors, buying, disabled }: Props) {
  const [expanded, setExpanded] = useState(
    !!(d.unitId || d.price || d.quantity || d.location || d.requiredFrom || d.requiredUntil),
  );
  const show = expanded || Object.keys(errors).length > 0;
  const priced = d.price.trim() !== '';
  return (
    <section className="rounded-xl border border-border bg-page/50 p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-body-lg font-semibold text-fg">Thông tin giao dịch</h2>
          <p className="mt-1 text-caption text-fg-secondary">
            Bổ sung nếu bạn đã biết giá, số lượng, địa điểm hoặc thời gian giao hàng. Không bắt
            buộc.
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          aria-expanded={show}
          onClick={() => setExpanded(!expanded)}
        >
          {show ? 'Thu gọn' : 'Thêm thông tin'}
        </Button>
      </div>
      {show ? (
        <div className="mt-5 flex flex-col gap-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField
              label={buying ? 'Số lượng cần mua' : 'Số lượng có thể cung cấp'}
              type="number"
              min="0.001"
              step="0.001"
              value={d.quantity}
              disabled={disabled}
              error={errors.quantity}
              placeholder="Ví dụ: 500"
              onChange={(event) => onChange({ ...d, quantity: event.target.value })}
            />
            <MeasurementUnitPicker
              id={d.unitId}
              name={d.unitName}
              disabled={disabled}
              error={errors.unitId}
              onChange={(unitId, unitName) => onChange({ ...d, unitId, unitName })}
            />
            <TextField
              label={buying ? 'Ngân sách tối đa (VNĐ)' : 'Giá bán tham khảo (VNĐ)'}
              type="number"
              min="0.01"
              step="0.01"
              value={d.price}
              disabled={disabled}
              error={errors.price}
              hint="Để trống nếu cần trao đổi giá với đối tác."
              onChange={(event) => onChange({ ...d, price: event.target.value })}
            />
            {priced ? (
              <SelectField
                label="Giá này áp dụng cho"
                value={d.priceBasis}
                disabled={disabled}
                options={[
                  { value: 'TOTAL', label: 'Toàn bộ số lượng' },
                  { value: 'PER_UNIT', label: 'Mỗi đơn vị' },
                ]}
                onChange={(event) =>
                  onChange({ ...d, priceBasis: event.target.value as TradeDraft['priceBasis'] })
                }
              />
            ) : null}
          </div>
          <TextField
            label="Địa điểm giao hàng hoặc thực hiện"
            maxLength={300}
            value={d.location}
            disabled={disabled}
            error={errors.location}
            placeholder="Địa chỉ giao nhận nếu có"
            hint="Thông tin giao nhận, không dùng để chấm điểm ghép đối tác."
            onChange={(event) => onChange({ ...d, location: event.target.value })}
          />
          <details
            open={
              !!(d.requiredFrom || d.requiredUntil || errors.requiredFrom || errors.requiredUntil)
            }
            className="rounded-lg border border-border bg-surface p-4"
          >
            <summary className="cursor-pointer text-body font-medium text-fg">
              Thời gian giao hàng (nếu có)
            </summary>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <TextField
                label={buying ? 'Có thể nhận từ' : 'Có thể giao từ'}
                type="datetime-local"
                value={d.requiredFrom}
                disabled={disabled}
                error={errors.requiredFrom}
                onChange={(event) => onChange({ ...d, requiredFrom: event.target.value })}
              />
              <TextField
                label={buying ? 'Cần nhận trước' : 'Có thể giao đến'}
                type="datetime-local"
                value={d.requiredUntil}
                disabled={disabled}
                error={errors.requiredUntil}
                onChange={(event) => onChange({ ...d, requiredUntil: event.target.value })}
              />
            </div>
          </details>
        </div>
      ) : null}
    </section>
  );
}
