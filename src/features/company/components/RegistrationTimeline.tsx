import { text, type Row } from '@/shared/types/records';
import { registrationStatusLabels, registrationDate } from '../model/registrationPresentation';

export function RegistrationTimeline({
  registration,
  history,
}: {
  registration: Row;
  history: Row[];
}) {
  const milestones = history.map((item) => ({
    at: text(item, 'changedAt'),
    label: registrationStatusLabels[text(item, 'toStatus')] ?? 'Cập nhật hồ sơ',
    reason: text(item, 'reason'),
  }));
  const submittedAt = text(registration, 'submittedAt');
  if (
    submittedAt &&
    !history.some(
      (item) => text(item, 'toStatus') === 'SUBMITTED' && text(item, 'changedAt') === submittedAt,
    )
  ) {
    milestones.push({
      at: submittedAt,
      label: registrationStatusLabels.SUBMITTED ?? 'Đã gửi hồ sơ',
      reason: '',
    });
  }
  const reviewedAt = text(registration, 'reviewedAt');
  const status = text(registration, 'status');
  if (
    reviewedAt &&
    ['APPROVED', 'REJECTED', 'NEED_MORE_INFO'].includes(status) &&
    !history.some(
      (item) => text(item, 'toStatus') === status && text(item, 'changedAt') === reviewedAt,
    )
  ) {
    milestones.push({
      at: reviewedAt,
      label: registrationStatusLabels[status] ?? 'Đã xét duyệt',
      reason: text(registration, 'decisionReason'),
    });
  }
  if (registration.createdAt)
    milestones.push({ at: text(registration, 'createdAt'), label: 'Tạo hồ sơ', reason: '' });
  milestones.sort((a, b) => new Date(a.at).getTime() - new Date(b.at).getTime());
  return milestones.length ? (
    <ol className="registration-timeline space-y-4 border-l-2 border-border pl-5">
      {milestones.map((item, index) => (
        <li key={index}>
          <p className="font-semibold">{item.label}</p>
          <time dateTime={item.at} className="text-caption text-fg-muted">
            {registrationDate(item.at)}
          </time>
          {item.reason ? <p className="mt-1 whitespace-pre-wrap">{item.reason}</p> : null}
        </li>
      ))}
    </ol>
  ) : (
    <p>Chưa có lịch sử.</p>
  );
}
