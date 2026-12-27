import { ComparisonTable } from '@/shared/ui/ComparisonTable';
import { text, type Row } from '@/shared/types/records';
import { formatDateTime } from '@/shared/utils/formatDateTime';

import {
  formatDate,
  formatDay,
  statusLabels,
  verifiedFields,
  type VerificationStatus,
} from '../model/verification';

export function ProposalTable({
  proposals,
  item,
  current,
}: {
  proposals: readonly (typeof verifiedFields)[number][];
  item: Row;
  current: Row;
}) {
  const show = (key: string, value: string) =>
    key === 'foundedDate' ? formatDay(value) : value || 'Không có';
  return (
    <ComparisonTable
      rows={proposals.map((f) => ({
        key: f.key,
        label: f.label,
        current: show(f.key, text(current, f.key)),
        proposed: show(f.key, text(item, f.proposed)),
      }))}
    />
  );
}

export function CaseTimeline({ history, dueAt }: { history: Row[]; dueAt?: string }) {
  if (history.length === 0) return null;
  return (
    <div>
      <p className="mb-2 font-semibold">Diễn biến</p>
      {dueAt ? (
        <p className="mb-2 text-caption text-fg-secondary">
          Hạn nộp của yêu cầu: {formatDateTime(dueAt)}
        </p>
      ) : null}
      <ol className="space-y-2 border-l border-border pl-4">
        {history.map((entry) => (
          <li key={text(entry, 'historyId')} className="text-body">
            <span className="font-medium">
              {/* A line that keeps the status is the platform's own update, e.g. a new deadline. */}
              {text(entry, 'fromStatus') === text(entry, 'toStatus')
                ? 'Hệ thống cập nhật yêu cầu'
                : statusLabels[text(entry, 'toStatus') as VerificationStatus]}
            </span>
            <span className="text-caption text-fg-secondary"> · {formatDate(entry.changedAt)}</span>
            {text(entry, 'reason') ? (
              <p className="whitespace-pre-wrap text-caption text-fg-secondary">
                {text(entry, 'reason')}
              </p>
            ) : null}
          </li>
        ))}
      </ol>
    </div>
  );
}
