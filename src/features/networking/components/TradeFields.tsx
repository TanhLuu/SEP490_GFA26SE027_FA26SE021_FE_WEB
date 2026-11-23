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
    !!(
      d.unitId ||
      d.price ||
      d.quantity ||
      d.location ||
      d.requiredFrom ||
      d.requiredUntil ||
      d.specification
    ),
  );
  const show = expanded || Object.keys(errors).length > 0;
  const priced = d.price.trim() !== '';
  // Standard units (tấn, kg…) convert by themselves; packaging is for units such as thùng or bao.
  const packable = !!d.unitId && d.unitIsStandard !== true;
  return (
    <section className="rounded-xl border border-border bg-page/50 p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-body-lg font-semibold text-fg">Thông tin giao dịch</h2>
          <p className="mt-1 text-caption text-fg-secondary">
            Bổ sung nếu bạn đã biết giá, số lượng, quy cách, địa điểm hoặc thời gian giao hàng.
            Không bắt buộc.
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
              onChange={(unitId, unitName, unit) =>
                onChange({
                  ...d,
                  unitId,
                  unitName,
                  unitIsStandard: unit?.isStandard,
                  ...(unit?.isStandard || !unitId
                    ? { packContentQuantity: '', packContentUnitId: '', packContentUnitName: '' }
                    : {}),
                })
              }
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
            {!buying ? (
              <TextField
                label="Đơn tối thiểu (tùy chọn)"
                type="number"
                min="0.001"
                step="0.001"
                value={d.minOrderQuantity}
                disabled={disabled || d.quantity.trim() === ''}
                error={errors.minOrderQuantity}
                placeholder="Ví dụ: 100"
                hint={
                  d.quantity.trim() === ''
                    ? 'Nhập số lượng có thể cung cấp trước.'
                    : `Lượng nhỏ nhất bạn nhận cho một đơn, tính theo ${d.unitName || 'đơn vị của bài'}.`
                }
                onChange={(event) => onChange({ ...d, minOrderQuantity: event.target.value })}
              />
            ) : null}
          </div>
          {packable ? (
            <fieldset className="rounded-lg border border-border bg-surface p-4">
              <legend className="px-1 text-body font-medium text-fg">
                Quy cách đóng gói (tùy chọn)
              </legend>
              <p className="text-caption text-fg-secondary">
                Khai nếu {d.unitName || 'đơn vị này'} chứa một số lượng cố định, ví dụ “1 thùng = 50
                cái”, để hệ thống so được với bài dùng đơn vị khác.
              </p>
              <div className="mt-3 grid items-start gap-4 sm:grid-cols-[auto_1fr_1fr]">
                <p className="pt-7 text-body text-fg">1 {d.unitName || 'đơn vị'} =</p>
                <TextField
                  label="Số lượng bên trong"
                  type="number"
                  min="0.001"
                  step="0.001"
                  value={d.packContentQuantity}
                  disabled={disabled}
                  error={errors.packContentQuantity}
                  placeholder="Ví dụ: 50"
                  onChange={(event) => onChange({ ...d, packContentQuantity: event.target.value })}
                />
                <MeasurementUnitPicker
                  label="Đơn vị bên trong"
                  id={d.packContentUnitId}
                  name={d.packContentUnitName}
                  excludeId={d.unitId}
                  disabled={disabled}
                  error={errors.packContentUnitId}
                  onChange={(packContentUnitId, packContentUnitName) =>
                    onChange({ ...d, packContentUnitId, packContentUnitName })
                  }
                />
              </div>
            </fieldset>
          ) : null}
          <TextField
            label="Quy cách sản phẩm (tùy chọn)"
            maxLength={300}
            value={d.specification}
            disabled={disabled}
            error={errors.specification}
            placeholder="Ví dụ: Ly giấy 12oz, 2 lớp, in logo 1 màu"
            hint="Hiển thị cạnh bài của đối tác để hai bên so quy cách; hệ thống không tự so sánh."
            onChange={(event) => onChange({ ...d, specification: event.target.value })}
          />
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
