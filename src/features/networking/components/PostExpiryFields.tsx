import { useCallback } from 'react';
import { Button, SelectField, TextField } from '@/shared/ui';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import { postPolicyApi } from '../api/postPolicyApi';
export function PostExpiryFields({
  custom,
  value,
  onChange,
  error,
  disabled,
  published,
}: {
  custom: boolean;
  value: string;
  onChange: (custom: boolean, value: string) => void;
  error?: string;
  disabled: boolean;
  published: boolean;
}) {
  const load = useCallback((signal: AbortSignal) => postPolicyApi.read(false, signal), []);
  const policy = useAsyncResource(load);
  const days = policy.data?.defaultLifetimeDays;
  return (
    <section id="display-expiry" className="space-y-4 rounded-xl border border-border p-4 sm:p-5">
      <h2 className="text-body-lg font-semibold text-fg">Thời hạn hiển thị</h2>
      <SelectField
        label="Bài đăng kết thúc khi nào?"
        disabled={disabled}
        value={custom ? 'CUSTOM' : 'DEFAULT'}
        options={[
          {
            value: 'DEFAULT',
            label: days ? `Theo mặc định (${days} ngày)` : 'Theo mặc định của hệ thống',
          },
          { value: 'CUSTOM', label: 'Chọn ngày kết thúc' },
        ]}
        onChange={(event) => onChange(event.target.value === 'CUSTOM', value)}
      />
      {custom ? (
        <TextField
          label="Ngày và giờ kết thúc hiển thị"
          type="datetime-local"
          disabled={disabled}
          value={value}
          error={error}
          onChange={(event) => onChange(true, event.target.value)}
          hint="Chọn thời điểm trong tương lai. Đây không phải thời gian giao hàng."
        />
      ) : (
        <p className="text-caption text-fg-secondary">
          {published
            ? 'Thời hạn được tính lại từ hôm nay khi bạn lưu lựa chọn này.'
            : 'Thời hạn được tính từ lúc công bố, không tính từ lúc lưu nháp.'}
        </p>
      )}
      <p className="text-caption text-fg-secondary">
        Đến hạn, bài tự đóng và ngừng được giới thiệu. Bạn vẫn xem được bài cũ và có thể đăng lại.
      </p>
      {policy.error ? (
        <div className="space-y-2">
          <p role="status" className="text-caption text-fg-secondary">
            Chưa tải được thời hạn mặc định.
          </p>
          <Button type="button" variant="ghost" onClick={policy.reload}>
            Thử lại
          </Button>
        </div>
      ) : null}
    </section>
  );
}
