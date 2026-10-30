import { text, type Row } from '@/shared/types/records';
import { Button, EmptyBlock } from '@/shared/ui';
import { formatDateTime } from '@/shared/utils/formatDateTime';
import { historicalReason, historyNames } from '../model/membershipHistory';
import { membershipStatus } from '../model/businessMembershipPresentation';

export function MembershipHistoryTimeline({ items, loading }: { items: Row[]; loading: boolean }) {
  const [visibleCount, setVisibleCount] = useState(20);
  const sorted = [...items].sort(
    (a, b) => (Date.parse(text(b, 'occurredAt')) || 0) - (Date.parse(text(a, 'occurredAt')) || 0),
  );
  if (!items.length)
    return loading ? null : <EmptyBlock icon="members" title="Chưa có lịch sử tham gia" />;
  return (
    <>
      <ol
        aria-label="Các mốc tham gia hiệp hội"
        className="biz-membership-timeline ml-2 border-l-2 border-border"
      >
        {sorted.slice(0, visibleCount).map((item, index) => {
          const from = membershipStatus[text(item, 'fromStatus')];
          const to = membershipStatus[text(item, 'toStatus')];
          const reason = historicalReason(item);
          return (
            <li
              key={text(item, 'historyId') || `${text(item, 'occurredAt')}-${index}`}
              className="relative pb-7 pl-6 last:pb-0"
            >
              <span
                aria-hidden="true"
                className={`absolute -left-2 top-1 h-3.5 w-3.5 rounded-full border-2 border-surface ${index === 0 ? 'bg-primary' : 'bg-fg-muted'}`}
              />
              <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                <h3 className="font-semibold text-fg">
                  {historyNames[text(item, 'eventType')] ?? 'Cập nhật tư cách hội viên'}
                </h3>
                <time dateTime={text(item, 'occurredAt')} className="text-caption text-fg-muted">
                  {formatDateTime(text(item, 'occurredAt'))}
                </time>
              </div>
              {from && to && from !== to ? (
                <p className="mt-1 text-body text-fg-secondary">
                  {from} → {to}
                </p>
              ) : null}
              {reason ? (
                <p className="mt-2 whitespace-pre-wrap break-words rounded-lg bg-subtle px-3 py-2 text-body text-fg-secondary">
                  {reason}
                </p>
              ) : null}
            </li>
          );
        })}
      </ol>
      {visibleCount < sorted.length ? (
        <div className="mt-6">
          <Button variant="outline" onClick={() => setVisibleCount((count) => count + 20)}>
            Xem các mốc cũ hơn
          </Button>
        </div>
      ) : null}
    </>
  );
}
import { useState } from 'react';
