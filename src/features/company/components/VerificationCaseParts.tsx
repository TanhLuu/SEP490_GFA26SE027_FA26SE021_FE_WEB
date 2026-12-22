import { text, type Row } from '@/shared/types/records';
import { StatusBadge } from '@/shared/ui';
import { closedByDeadline, documentRequestStatus } from '@/shared/utils/documentRequest';

import {
  kindLabels,
  statusLabels,
  statusTones,
  verifiedFields,
  type VerificationKind,
  type VerificationStatus,
} from '../model/verification';
import { caseDates } from '../model/verificationCase';

export function CaseBadges({ item }: { item: Row }) {
  const status = text(item, 'status') as VerificationStatus;
  const dates = caseDates(item);
  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      <StatusBadge
        label={closedByDeadline(dates) ? 'Đã tự đóng' : statusLabels[status]}
        tone={statusTones[status]}
      />
      {text(item, 'kind') === 'REVERIFICATION' && dates.mandatory ? (
        <StatusBadge label="Giấy tờ bắt buộc" tone="neutral" />
      ) : null}
    </span>
  );
}

/** What a case asks the platform to decide: the fields a company wants to change, or a reverification. */
export function CaseSubject({ item }: { item: Row }) {
  const kind = text(item, 'kind') as VerificationKind;
  const fields = Array.isArray(item.proposedFields) ? (item.proposedFields as string[]) : [];
  const dates = kind === 'REVERIFICATION' ? documentRequestStatus(caseDates(item)) : null;
  const labels = verifiedFields.filter((f) => fields.includes(f.key)).map((f) => f.label);
  return (
    <span className="block">
      <span className="block font-medium">{kindLabels[kind]}</span>
      {kind === 'CHANGE_REQUEST' && labels.length > 0 ? (
        <span className="block text-caption text-fg-secondary">Đổi: {labels.join(', ')}</span>
      ) : dates ? (
        <span
          className={`block text-caption ${dates.late ? 'font-semibold text-danger' : 'text-fg-secondary'}`}
        >
          {dates.text}
        </span>
      ) : null}
    </span>
  );
}
