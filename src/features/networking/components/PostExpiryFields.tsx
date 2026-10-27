import { SelectField, TextField } from '@/shared/ui';

/** Matches `BusinessNeed.DefaultLifetimeDays` on the Backend. */
const DEFAULT_LIFETIME_DAYS = 30;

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
            label: `Theo mặc định (${DEFAULT_LIFETIME_DAYS} ngày)`,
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
    </section>
  );
}
