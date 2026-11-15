import { useCallback } from 'react';
import { Link } from 'react-router';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import { Button, ErrorBlock, LoadingBlock, Panel } from '@/shared/ui';
import { useAssociationAvailability } from '@/features/tenant';
import {
  contentApi,
  surveyApi,
  votingApi,
  eventApi,
  NewsCard,
  EventCard,
  ResourceView,
} from '@/features/community';

/** Only mounted for the selected active membership; backend still validates every read. */
export function BusinessHomeCommunity({ tenantId, name }: { tenantId: string; name: string }) {
  const availability = useAssociationAvailability(tenantId);
  if (availability.error)
    return <ErrorBlock error={availability.error} onRetry={availability.reload} />;
  if (!availability.data || availability.loading)
    return <LoadingBlock label="Đang kiểm tra trạng thái hiệp hội…" />;
  if (availability.data.status !== 'ACTIVE')
    return (
      <Panel title="Hiệp hội đang tạm ngưng">
        <p className="text-body text-fg-secondary">
          Hoạt động tại {name} sẽ hiển thị lại khi hiệp hội hoạt động trở lại.
        </p>
        <Button variant="outline" onClick={availability.reload}>
          Tải lại
        </Button>
      </Panel>
    );
  return <ActiveBusinessHomeCommunity tenantId={tenantId} name={name} />;
}

function ActiveBusinessHomeCommunity({ tenantId, name }: { tenantId: string; name: string }) {
  const news = useAsyncResource(
    useCallback(
      (signal: AbortSignal) => contentApi.feed(tenantId, { page: 1, pageSize: 2 }, signal),
      [tenantId],
    ),
  );
  const events = useAsyncResource(
    useCallback(
      (signal: AbortSignal) =>
        eventApi.available(tenantId, { page: 1, pageSize: 2, view: 'upcoming' }, signal),
      [tenantId],
    ),
  );
  const surveys = useAsyncResource(
    useCallback(
      (signal: AbortSignal) =>
        surveyApi.available(tenantId, { page: 1, pageSize: 1, view: 'pending' }, signal),
      [tenantId],
    ),
  );
  const votes = useAsyncResource(
    useCallback(
      (signal: AbortSignal) =>
        votingApi.available(tenantId, { page: 1, pageSize: 1, view: 'pending' }, signal),
      [tenantId],
    ),
  );
  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-h3 font-semibold">Hoạt động tại hiệp hội</h2>
        <p className="mt-1 text-body text-fg-secondary">
          {name}. Đổi hiệp hội bằng nút “Các hiệp hội của tôi” trên đầu trang.
        </p>
      </div>
      <div className="grid items-start gap-4 sm:grid-cols-2">
        <Panel
          title="Khảo sát cần trả lời"
          actions={
            <Link
              className="text-primary hover:underline"
              to="/business/community/surveys?view=pending"
            >
              Mở khảo sát
            </Link>
          }
        >
          <ResourceView resource={surveys}>
            {(data) => (
              <p className="text-body text-fg-secondary">
                {data.totalCount
                  ? `${data.totalCount} khảo sát đang chờ bạn trả lời.`
                  : 'Bạn không có khảo sát đang chờ.'}
              </p>
            )}
          </ResourceView>
        </Panel>
        <Panel
          title="Biểu quyết cần tham gia"
          actions={
            <Link
              className="text-primary hover:underline"
              to="/business/community/voting?view=pending"
            >
              Mở biểu quyết
            </Link>
          }
        >
          <ResourceView resource={votes}>
            {(data) => (
              <p className="text-body text-fg-secondary">
                {data.totalCount
                  ? `${data.totalCount} phiên đang chờ bạn bỏ phiếu.`
                  : 'Bạn không có phiên biểu quyết đang chờ.'}
              </p>
            )}
          </ResourceView>
        </Panel>
      </div>
      <Panel
        title="Sự kiện sắp diễn ra"
        actions={
          <Link
            className="text-primary hover:underline"
            to="/business/community/events?view=upcoming"
          >
            Tất cả sự kiện
          </Link>
        }
      >
        <ResourceView resource={events}>
          {(data) =>
            data.items.length ? (
              <div className="grid gap-4 md:grid-cols-2">
                {data.items.map((event) => (
                  <EventCard key={event.eventId} event={event} />
                ))}
              </div>
            ) : (
              <p className="text-fg-secondary">Hiệp hội chưa có sự kiện sắp tới.</p>
            )
          }
        </ResourceView>
      </Panel>
      <Panel
        title="Tin mới từ hiệp hội"
        actions={
          <Link className="text-primary hover:underline" to="/business/community/news">
            Tất cả tin tức
          </Link>
        }
      >
        <ResourceView resource={news}>
          {(data) =>
            data.items.length ? (
              <div className="grid gap-4 md:grid-cols-2">
                {data.items.map((article) => (
                  <NewsCard key={article.articleId} article={article} />
                ))}
              </div>
            ) : (
              <p className="text-fg-secondary">Hiệp hội chưa có tin tức mới.</p>
            )
          }
        </ResourceView>
      </Panel>
    </div>
  );
}
