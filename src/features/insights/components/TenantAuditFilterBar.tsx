import { useState, type FormEvent } from 'react';
import { Button, SelectField, TextField } from '@/shared/ui';
import { defaultPeriodDays, toPeriod } from '../model/insightsModel';
import type { AuditFilterBarProps } from './AuditFilterBar';

/** Association filters use the same server-side query as admin, with fewer visible controls. */
export function TenantAuditFilterBar({
  draft,
  onApplyFilter,
  onReset,
  isLoading,
  totalCount,
  searchQuery,
  onSearchChange,
}: AuditFilterBarProps) {
  const [custom, setCustom] = useState(false);
  const [dates, setDates] = useState({ from: draft.from, to: draft.to });
  const [error, setError] = useState('');
  const initial = defaultPeriodDays(7);
  const changed =
    draft.category ||
    draft.result ||
    searchQuery ||
    draft.from !== initial.from ||
    draft.to !== initial.to;
  function submit(event: FormEvent) {
    event.preventDefault();
    if (!toPeriod(dates.from, dates.to)) {
      setError('Chọn tối đa 366 ngày; ngày bắt đầu không sau ngày kết thúc.');
      return;
    }
    setError('');
    onApplyFilter({ ...draft, ...dates });
  }
  return (
    <section
      aria-label="Lọc lịch sử hoạt động"
      className="space-y-4 rounded-xl border border-border bg-surface p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2" role="group" aria-label="Khoảng ngày">
          {[
            { days: 1, label: 'Hôm nay' },
            { days: 7, label: '7 ngày qua' },
            { days: 30, label: '30 ngày qua' },
          ].map(({ days, label }) => {
            const range = defaultPeriodDays(days);
            return (
              <Button
                key={days}
                variant={draft.from === range.from && draft.to === range.to ? 'primary' : 'outline'}
                aria-pressed={!custom && draft.from === range.from && draft.to === range.to}
                onClick={() => {
                  setDates(range);
                  setCustom(false);
                  setError('');
                  onApplyFilter({ ...draft, ...range });
                }}
              >
                {label}
              </Button>
            );
          })}
          <Button
            variant="ghost"
            aria-expanded={custom}
            onClick={() => {
              setDates({ from: draft.from, to: draft.to });
              setError('');
              setCustom(!custom);
            }}
          >
            Tùy chỉnh ngày
          </Button>
        </div>
        {changed ? (
          <Button
            variant="ghost"
            onClick={() => {
              setCustom(false);
              setError('');
              onReset();
            }}
          >
            Đặt lại
          </Button>
        ) : null}
      </div>
      {custom ? (
        <form noValidate onSubmit={submit} className="grid items-end gap-3 sm:grid-cols-3">
          <TextField
            label="Từ ngày (UTC)"
            type="date"
            value={dates.from}
            onChange={(event) => setDates({ ...dates, from: event.target.value })}
          />
          <TextField
            label="Đến ngày (UTC)"
            type="date"
            value={dates.to}
            error={error || undefined}
            onChange={(event) => setDates({ ...dates, to: event.target.value })}
          />
          <Button type="submit" variant="outline" disabled={isLoading}>
            Áp dụng ngày
          </Button>
        </form>
      ) : null}
      <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
        <TextField
          label="Tìm hoạt động"
          placeholder="Tìm hành động, loại đối tượng hoặc IP"
          maxLength={200}
          value={searchQuery}
          onChange={(event) => onSearchChange(event.target.value)}
        />
        <SelectField
          label="Nhóm hoạt động"
          placeholder="Tất cả nhóm"
          value={draft.category}
          options={[
            { value: 'SECURITY', label: 'Bảo mật' },
            { value: 'BUSINESS', label: 'Nghiệp vụ' },
            { value: 'ADMIN', label: 'Quản lý hiệp hội' },
            { value: 'PAYMENT', label: 'Thanh toán' },
            { value: 'PRIVILEGED_ACCESS', label: 'Truy cập quản trị' },
          ]}
          onChange={(event) => onApplyFilter({ ...draft, category: event.target.value })}
        />
        <SelectField
          label="Kết quả"
          placeholder="Tất cả kết quả"
          value={draft.result}
          options={[
            { value: 'SUCCESS', label: 'Thành công' },
            { value: 'FAILURE', label: 'Thất bại' },
            { value: 'DENIED', label: 'Bị từ chối' },
          ]}
          onChange={(event) => onApplyFilter({ ...draft, result: event.target.value })}
        />
      </div>
      <p className="text-caption text-fg-secondary">
        {totalCount === undefined
          ? 'Đang tải hoạt động…'
          : `${totalCount.toLocaleString('vi-VN')} hoạt động khớp bộ lọc`}
        . Ngày lọc theo UTC; thời điểm hiển thị theo thiết bị.
      </p>
    </section>
  );
}
