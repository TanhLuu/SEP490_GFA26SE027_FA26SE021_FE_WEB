import { text, type Row } from '@/shared/types/records';
import { formatDeadline } from '@/shared/utils/documentRequest';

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
  if (proposals.length === 0) return null;
  const show = (key: string, value: string) =>
    key === 'foundedDate' ? formatDay(value) : value || 'Không có';
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-body">
        <thead className="text-caption text-fg-secondary">
          <tr>
            <th className="py-2 pr-4 font-medium">Thông tin</th>
            <th className="py-2 pr-4 font-medium">Hiện tại</th>
            <th className="py-2 font-medium">Đề nghị</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {proposals.map((f) => (
            <tr key={f.key}>
              <td className="py-2 pr-4 font-medium">{f.label}</td>
              <td className="py-2 pr-4 text-fg-secondary">{show(f.key, text(current, f.key))}</td>
              <td className="py-2 font-semibold">{show(f.key, text(item, f.proposed))}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function CaseTimeline({ history, dueAt }: { history: Row[]; dueAt?: string }) {
  if (history.length === 0) return null;
  return (
    <div>
      <p className="mb-2 font-semibold">Diễn biến</p>
      {dueAt ? (
        <p className="mb-2 text-caption text-fg-secondary">
          Hạn nộp của yêu cầu: {formatDeadline(dueAt)}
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
