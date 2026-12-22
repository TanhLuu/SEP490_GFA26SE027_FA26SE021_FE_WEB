import { useId, useState } from 'react';
import { type AppError } from '@/core/errors';
import { Button, ConfirmDialog, Icon } from '@/shared/ui';
import { ResourceFeedback } from '@/shared/ui/RecordView';
import { registrationActions } from '../model/companyContracts';

const DECISIONS = {
  approve: {
    title: 'Duyệt hồ sơ',
    description:
      'Xác nhận thông tin và giấy tờ hợp lệ. Doanh nghiệp được hoạt động sau khi hệ thống xác nhận quyền tài khoản.',
    confirm: 'Duyệt hồ sơ',
    reason: '',
  },
  'request-more-info': {
    title: 'Yêu cầu bổ sung',
    description:
      'Nêu rõ thông tin hoặc giấy tờ cần bổ sung để doanh nghiệp sửa và gửi lại hồ sơ này.',
    confirm: 'Gửi yêu cầu bổ sung',
    reason: 'Nội dung cần bổ sung',
  },
  cancel: {
    title: 'Hủy hồ sơ',
    description:
      'Chỉ hủy khi đã xác minh hồ sơ giả mạo hoặc chiếm mã số thuế của doanh nghiệp khác. Hồ sơ thiếu hoặc sai giấy tờ thì dùng Yêu cầu bổ sung. Hồ sơ đã hủy không mở lại được và không còn giữ mã số thuế. Người nộp nhận email kèm lý do.',
    confirm: 'Hủy hồ sơ',
    reason: 'Lý do hủy',
  },
};
type Decision = keyof typeof DECISIONS;
const DECISION_LOOK = {
  approve: { icon: 'check', variant: 'primary' },
  'request-more-info': { icon: 'mail', variant: 'outline' },
  cancel: { icon: 'close', variant: 'ghost' },
} as const;

export function RegistrationReviewActions({
  status,
  writable,
  busy,
  error,
  onReload,
  onAction,
}: {
  status: string;
  writable: boolean;
  busy: boolean;
  error?: AppError;
  onReload: () => void;
  onAction: (action: string, reason?: string) => Promise<boolean>;
}) {
  const id = useId();
  const [decision, setDecision] = useState<Decision | null>(null);
  const [reason, setReason] = useState('');
  const actions = registrationActions(status, true);
  const current = decision ? DECISIONS[decision] : null;
  return (
    <div className="space-y-4">
      <p className="text-body text-fg-secondary">
        {status === 'SUBMITTED'
          ? 'Kiểm tra giấy tờ trước khi quyết định. Yêu cầu bổ sung cần ghi rõ thông tin hoặc giấy tờ phải chỉnh sửa.'
          : status === 'CANCELLED'
            ? 'Hồ sơ đã hủy, chỉ còn để tra cứu và không giữ mã số thuế.'
            : status === 'DRAFT'
              ? 'Người nộp chưa gửi hồ sơ này. Bản nháp không giữ mã số thuế nên không cản doanh nghiệp khác đăng ký.'
              : 'Hồ sơ hiện không chờ quyết định xét duyệt.'}
      </p>
      <div className="flex flex-wrap gap-3">
        {(['approve', 'request-more-info', 'cancel'] as const)
          .filter((action) => actions.includes(action))
          .map((action) => (
            <Button
              key={action}
              variant={DECISION_LOOK[action].variant}
              disabled={!writable}
              onClick={() => {
                setReason('');
                setDecision(action);
              }}
            >
              <Icon name={DECISION_LOOK[action].icon} className="h-4 w-4" />
              {DECISIONS[action].title}
            </Button>
          ))}
      </div>
      <ConfirmDialog
        open={!!current}
        title={current?.title ?? ''}
        description={current?.description}
        confirmLabel={current?.confirm ?? ''}
        cancelLabel="Quay lại"
        confirmVariant={decision === 'cancel' ? 'danger' : 'primary'}
        busy={busy}
        confirmDisabled={
          !writable ||
          !decision ||
          !actions.includes(decision) ||
          (!!current?.reason && !reason.trim())
        }
        onCancel={() => setDecision(null)}
        onConfirm={() => {
          if (decision)
            void onAction(decision, reason.trim() || undefined).then((success) => {
              if (success) setDecision(null);
            });
        }}
      >
        {current?.reason ? (
          <div>
            <label htmlFor={id} className="mb-2 block text-body font-medium">
              {current.reason} <span className="text-danger">*</span>
            </label>
            <textarea
              id={id}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              disabled={busy}
              maxLength={2000}
              rows={4}
              className="w-full rounded-md border border-border bg-surface p-3 focus:outline-none focus:ring-2 focus:ring-focus"
            />
            <p className="mt-1 text-caption text-fg-muted">Doanh nghiệp sẽ thấy nội dung này.</p>
          </div>
        ) : null}
        {error ? (
          <ResourceFeedback loading={false} busy={false} error={error} reload={onReload} />
        ) : null}
      </ConfirmDialog>
    </div>
  );
}
