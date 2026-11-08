import { text, type Row } from '@/shared/types/records';
import { StatusBadge } from '@/shared/ui';

import {
  formatDate,
  kindLabels,
  statusLabels,
  statusTones,
  verifiedFields,
  type VerificationKind,
  type VerificationStatus,
} from '../model/verification';

export function CaseBadges({ item, overdue }: { item: Row; overdue?: boolean }) {
  const status = text(item, 'status') as VerificationStatus;
  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      <StatusBadge label={statusLabels[status]} tone={statusTones[status]} />
      {overdue ? <StatusBadge label="Quá hạn" tone="danger" /> : null}
      {text(item, 'severity') === 'SUSPEND' ? (
        <StatusBadge label="Đình chỉ khi xác minh" tone="warning" />
      ) : null}
    </span>
  );
}

/** What a case asks the platform to decide: the fields a company wants to change, or a reverification. */
export function CaseSubject({ item }: { item: Row }) {
  const kind = text(item, 'kind') as VerificationKind;
  const fields = Array.isArray(item.proposedFields) ? (item.proposedFields as string[]) : [];
  const labels = verifiedFields.filter((f) => fields.includes(f.key)).map((f) => f.label);
  return (
    <span className="block">
      <span className="block font-medium">{kindLabels[kind]}</span>
      {kind === 'CHANGE_REQUEST' && labels.length > 0 ? (
        <span className="block text-caption text-fg-secondary">Đổi: {labels.join(', ')}</span>
      ) : kind === 'REVERIFICATION' && item.dueAt ? (
        <span className="block text-caption text-fg-secondary">
          Hạn nộp {formatDate(item.dueAt)}
        </span>
      ) : null}
    </span>
  );
}
