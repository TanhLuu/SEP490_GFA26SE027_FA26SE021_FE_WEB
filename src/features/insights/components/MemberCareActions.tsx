import { useCallback } from 'react';
import { Link } from 'react-router';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import { Alert, Button } from '@/shared/ui';
import { insightsApi } from '../api/insightsApi';
import type { CareAction, MemberCareActions as CareActions } from '../model/contracts';
import { insightsErrorMessage } from '../model/insightsModel';

const SOURCES: Record<CareActions['unavailable'][number], string> = {
  MEMBERSHIP: 'kỳ hội viên',
  COMMUNITY: 'sự kiện, khảo sát và biểu quyết',
  B2B: 'giao thương',
};

/** Business needs have no page on the web (they live in the mobile app), so those actions are text only. */
function target(action: CareAction): { to: string; label: string } | null {
  if (!action.targetId) return null;
  const id = encodeURIComponent(action.targetId);
  switch (action.code) {
    case 'EVENT':
      return { to: `/association/community/events/${id}`, label: 'Mở sự kiện' };
    case 'SURVEY':
      return { to: `/association/community/surveys/${id}`, label: 'Mở khảo sát' };
    case 'VOTE':
      return { to: `/association/community/voting/${id}`, label: 'Mở biểu quyết' };
    default:
      return null;
  }
}

/** "Việc nên làm": what staff can do for this member now, most useful first. */
export function MemberCareActions({
  tenantId,
  companyId,
  version,
}: {
  tenantId: string;
  companyId: string;
  /** Changes when the member is classified again, so the order follows the new reasons. */
  version: string;
}) {
  const resource = useAsyncResource(
    useCallback(
      (signal: AbortSignal) => insightsApi.careActions(tenantId, companyId, signal),
      [tenantId, companyId],
    ),
    version,
  );
  // A reload keeps the earlier list in place, so the panel does not jump while it updates.
  if (resource.status === 'loading' && !resource.data)
    return (
      <p role="status" className="text-sm text-fg-muted">
        Đang tìm việc phù hợp…
      </p>
    );
  if (resource.status === 'error')
    return (
      <div className="flex flex-col items-start gap-2">
        <Alert tone="danger">{insightsErrorMessage(resource.error)}</Alert>
        <Button variant="outline" onClick={resource.reload}>
          Thử lại
        </Button>
      </div>
    );
  if (!resource.data) return null;
  const { items, unavailable } = resource.data;
  return (
    <div className="flex flex-col gap-2.5">
      {items.length ? (
        <ol className="flex flex-col gap-2">
          {items.map((action, index) => {
            const link = target(action);
            return (
              <li
                key={`${action.code}:${action.targetId ?? ''}`}
                className="flex gap-3 rounded-xl border border-border px-3.5 py-3"
              >
                <span
                  aria-hidden="true"
                  className="mt-0.5 text-sm font-semibold text-fg-muted tabular-nums"
                >
                  {index + 1}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold wrap-break-word text-fg">{action.title}</p>
                  <p className="mt-0.5 text-sm text-fg-secondary">{action.detail}</p>
                  {action.because ? (
                    <p className="mt-1 text-xs text-fg-muted">Lý do: {action.because}</p>
                  ) : null}
                  {link ? (
                    <Link
                      className="mt-1.5 inline-block text-sm font-medium text-primary hover:underline"
                      to={link.to}
                    >
                      {link.label}
                    </Link>
                  ) : null}
                </div>
              </li>
            );
          })}
        </ol>
      ) : (
        <p className="text-sm text-fg-secondary">
          {unavailable.length
            ? 'Chưa tìm được việc cần làm từ số liệu đọc được.'
            : 'Hiện không có sự kiện, khảo sát, biểu quyết hay nhu cầu giao thương nào cần nhắc hội viên này.'}
        </p>
      )}
      {unavailable.length ? (
        <Alert tone="warning">
          Chưa đọc được dữ liệu {unavailable.map((source) => SOURCES[source]).join('; ')} nên danh
          sách có thể còn thiếu.
        </Alert>
      ) : null}
    </div>
  );
}
