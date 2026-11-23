import { useState, type FormEvent } from 'react';
import { useAuth } from '@/core/auth';
import { useResource } from '@/shared/hooks/useResource';
import { packageApi } from '../api/membershipApi';
import { Alert, Button, Panel } from '@/shared/ui';
import { ResourceFeedback } from '@/shared/ui/RecordView';

interface ReminderPolicy {
  daysBefore: number[];
  version: number;
  isDefault: boolean;
}
export function MembershipReminderPanel() {
  const { accessContext } = useAuth();
  const tenantId = accessContext.status === 'resolved' ? accessContext.scopeId : null;
  const resource = useResource<ReminderPolicy>(
    tenantId ? (signal) => packageApi.reminderPolicy<ReminderPolicy>(tenantId, signal) : null,
    [tenantId],
  );
  const [saved, setSaved] = useState(false);
  return (
    <Panel
      title="Nhắc gia hạn hội viên"
      description="Chọn thời điểm gửi thông báo và email nhắc hội viên trước khi hết hạn. Chỉ áp dụng cho hội viên của hiệp hội đang quản lý."
    >
      <ResourceFeedback {...resource} />
      {saved ? <Alert tone="success">Đã lưu mốc nhắc gia hạn.</Alert> : null}
      {resource.data && tenantId ? (
        <ReminderForm
          key={`${tenantId}:${resource.data.version}`}
          initial={resource.data}
          disabled={!resource.writable}
          onSave={async (daysBefore) => {
            if (!resource.data) return false;
            const success =
              (
                await resource.mutate((context) =>
                  packageApi.saveReminderPolicy(
                    tenantId ?? '',
                    daysBefore,
                    resource.data?.version ?? 0,
                    context,
                  ),
                )
              ).status === 'success';
            setSaved(success);
            return success;
          }}
        />
      ) : null}
    </Panel>
  );
}
function ReminderForm({
  initial,
  disabled,
  onSave,
}: {
  initial: ReminderPolicy;
  disabled: boolean;
  onSave: (days: number[]) => Promise<boolean>;
}) {
  const [days, setDays] = useState(initial.daysBefore);
  const [next, setNext] = useState('');
  const [error, setError] = useState('');
  function add() {
    const value = Number(next);
    if (
      !/^\d+$/.test(next) ||
      !Number.isInteger(value) ||
      value < 1 ||
      value > 60 ||
      days.includes(value) ||
      days.length >= 6
    ) {
      setError('Chọn 1–6 mốc khác nhau, mỗi mốc từ 1 đến 60 ngày.');
      return;
    }
    setDays([...days, value].sort((a, b) => b - a));
    setNext('');
    setError('');
  }
  async function submit(event: FormEvent) {
    event.preventDefault();
    setError('');
    if (!(await onSave(days)))
      setError('Chưa lưu được. Tải lại cấu hình trước khi thử lại nếu người khác vừa thay đổi.');
  }
  return (
    <form noValidate className="space-y-4" onSubmit={(event) => void submit(event)}>
      {initial.isDefault ? (
        <p className="text-caption text-fg-muted">Đang dùng mốc mặc định của hệ thống.</p>
      ) : null}
      <ul className="flex flex-wrap gap-2" aria-label="Các mốc nhắc gia hạn">
        {days.map((day) => (
          <li
            key={day}
            className="flex items-center gap-2 rounded-lg bg-primary-subtle px-3 py-2 text-primary"
          >
            <span>Trước {day} ngày</span>
            <Button
              type="button"
              variant="ghost"
              disabled={disabled}
              aria-label={`Bỏ mốc ${day} ngày`}
              onClick={() => setDays(days.filter((value) => value !== day))}
            >
              ×
            </Button>
          </li>
        ))}
      </ul>
      {days.length === 0 ? <Alert>Đang tắt nhắc gia hạn. Lưu để áp dụng.</Alert> : null}
      <div className="flex flex-wrap items-end gap-3">
        <label className="flex flex-col gap-2">
          Nhắc trước số ngày
          <input
            className="min-h-10 rounded-lg border border-border bg-surface px-3 text-fg focus-visible:outline-primary"
            type="number"
            inputMode="numeric"
            min={1}
            max={60}
            step={1}
            value={next}
            disabled={disabled || days.length >= 6}
            onChange={(e) => setNext(e.target.value)}
          />
        </label>
        <Button
          type="button"
          variant="outline"
          disabled={disabled || days.length >= 6}
          onClick={add}
        >
          Thêm mốc
        </Button>
      </div>
      <p className="text-caption text-fg-muted">
        Tối đa 6 mốc, từ 1 đến 60 ngày. Bỏ tất cả mốc để tắt nhắc. Mỗi mốc chỉ gửi một lần cho cùng
        kỳ hội viên.
      </p>
      {error ? <Alert tone="danger">{error}</Alert> : null}
      <Button type="submit" disabled={disabled}>
        Lưu mốc nhắc
      </Button>
    </form>
  );
}
