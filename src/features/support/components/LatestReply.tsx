import type { SupportRequestListItem } from '@/features/platform';
import { formatDateTime } from '@/shared/utils/formatDateTime';
import { sentSupportState } from '../model/support';

/** Whose turn it is on a request, seen by the side that sent it or (received) by the side answering it. */
export function LatestReply({
  row,
  received = false,
}: {
  row: SupportRequestListItem;
  received?: boolean;
}) {
  const state = sentSupportState(row);
  if (state === 'unknown') return <span className="text-fg-muted">—</span>;
  const at = row.lastMessageAt ? formatDateTime(row.lastMessageAt) : null;
  const receiver = row.recipientTenantId ? row.recipientName || 'Hiệp hội' : 'Nền tảng';
  // The sender's turn comes with an answer; every other open request is the receiver's turn.
  if (state === (received ? 'waiting' : 'answered'))
    return (
      <span className="flex flex-col">
        <span className="inline-flex items-center gap-1.5 font-semibold text-fg">
          <span aria-hidden="true" className="h-2 w-2 shrink-0 rounded-pill bg-danger" />
          {!received
            ? `${receiver} đã phản hồi`
            : row.lastAuthorRole
              ? 'Người gửi đã trả lời'
              : 'Chưa phản hồi'}
        </span>
        <span className="text-caption text-fg-secondary">{at ? `${at} · ` : ''}đến lượt bạn</span>
      </span>
    );
  return (
    <span className="flex flex-col text-fg-secondary">
      <span>
        {state === 'resolved'
          ? 'Đã kết thúc'
          : received
            ? 'Bạn đã phản hồi'
            : row.lastAuthorRole
              ? 'Bạn đã trả lời'
              : `Chờ ${receiver === 'Nền tảng' ? 'nền tảng' : receiver} phản hồi`}
      </span>
      {at ? <span className="text-caption">{at}</span> : null}
    </span>
  );
}
