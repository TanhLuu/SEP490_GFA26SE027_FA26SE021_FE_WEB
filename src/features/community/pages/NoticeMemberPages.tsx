import { useCallback, useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import { PageHeader, Panel, StatusBadge } from '@/shared/ui';
import { myNoticeApi } from '../api/noticeApi';
import { communityMemberPaths } from '../communityPaths';
import { CommunityPageHero } from '../components/CommunityPageHero';
import { PagedList, ResourceView, When } from '../components/CommunityUi';
import type { CommunityErrorCopy } from '../model/communityErrors';
import type { MemberNotice } from '../model/contracts';
import { NOTICE_PRIORITY_LABELS } from '../model/labels';
import { useBusinessCommunity } from '../model/scopeContext';

const READER_ERRORS: CommunityErrorCopy = {
  notFound: 'Thông báo không tồn tại hoặc không gửi tới doanh nghiệp của bạn.',
};

function NoticeBadges({ notice }: { notice: MemberNotice }) {
  return (
    <span className="flex flex-wrap gap-2">
      {notice.priority === 'IMPORTANT' ? (
        <StatusBadge label={NOTICE_PRIORITY_LABELS.IMPORTANT} tone="danger" />
      ) : null}
      {notice.readAt ? null : <StatusBadge label="Chưa đọc" tone="info" />}
    </span>
  );
}

/** `/business/community/notices`: unread important notices stay on top (Backend order). */
export function MyNoticesPage() {
  const { current } = useBusinessCommunity();
  const [page, setPage] = useState(1);
  const loader = useCallback(
    (signal: AbortSignal) => myNoticeApi.list(current.tenantId, { page, pageSize: 20 }, signal),
    [current.tenantId, page],
  );
  const notices = useAsyncResource(loader);
  return (
    <div className="biz-community-page flex flex-col gap-6">
      <CommunityPageHero icon="bell" label="Thông báo hiệp hội">
        <PageHeader
          title="Thông báo"
          description="Thông báo hiệp hội gửi tới doanh nghiệp của bạn."
          breadcrumbs={[
            { label: 'Cộng đồng', to: communityMemberPaths.home },
            { label: 'Thông báo' },
          ]}
        />
      </CommunityPageHero>
      <Panel flush>
        <ResourceView resource={notices} errorCopy={READER_ERRORS}>
          {(data) => (
            <PagedList
              page={data}
              loading={notices.status === 'loading'}
              onPage={setPage}
              empty={{
                icon: 'bell',
                title: 'Chưa có thông báo',
                description:
                  'Khi hiệp hội gửi thông báo tới doanh nghiệp của bạn, thông báo sẽ xuất hiện tại đây.',
              }}
            >
              {(items) => (
                <ul className="divide-y divide-border">
                  {items.map((notice) => (
                    <li key={notice.noticeId} className="flex flex-col gap-1 p-5">
                      <div className="flex flex-wrap items-center gap-2">
                        <Link
                          to={communityMemberPaths.notice(notice.noticeId)}
                          className={`text-body hover:text-primary hover:underline ${notice.readAt ? 'text-fg' : 'font-semibold text-fg'}`}
                        >
                          {notice.title}
                        </Link>
                        <NoticeBadges notice={notice} />
                      </div>
                      <p className="line-clamp-2 text-caption text-fg-secondary">{notice.body}</p>
                      <p className="text-caption text-fg-muted">
                        <When value={notice.deliveredAt} />
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </PagedList>
          )}
        </ResourceView>
      </Panel>
    </div>
  );
}

/** `/business/community/notices/:noticeId`: opening the notice records the first reading. */
export function MyNoticePage() {
  const { noticeId = '' } = useParams();
  const [params] = useSearchParams();
  const { current, associations, select } = useBusinessCommunity();
  const requestedTenant = params.get('tenantId');
  const tenantId = requestedTenant || current.tenantId;
  useEffect(() => {
    if (
      requestedTenant &&
      requestedTenant !== current.tenantId &&
      associations.some((a) => a.tenantId === requestedTenant)
    )
      select(requestedTenant);
  }, [requestedTenant, current.tenantId, associations, select]);
  const loader = useCallback(
    (signal: AbortSignal) => myNoticeApi.get(tenantId, noticeId, signal),
    [tenantId, noticeId],
  );
  const notice = useAsyncResource(loader);
  const unread = notice.data !== null && notice.data.readAt === null;
  const { setData } = notice;
  useEffect(() => {
    if (!unread) return;
    const controller = new AbortController();
    myNoticeApi
      .markRead(tenantId, noticeId, controller.signal)
      .then(() =>
        setData((current) => ({ ...(current as MemberNotice), readAt: new Date().toISOString() })),
      )
      // A missed receipt only keeps the notice marked unread; the next opening retries it.
      .catch(() => undefined);
    return () => controller.abort();
  }, [unread, tenantId, noticeId, setData]);

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6">
      <ResourceView resource={notice} errorCopy={READER_ERRORS}>
        {(data) => (
          <>
            <PageHeader
              title={data.title}
              meta={<NoticeBadges notice={data} />}
              description={<When value={data.deliveredAt} />}
              breadcrumbs={[
                { label: 'Cộng đồng', to: communityMemberPaths.home },
                { label: 'Thông báo', to: communityMemberPaths.notices },
                { label: data.title },
              ]}
            />
            <Panel>
              <p className="whitespace-pre-line text-body text-fg">{data.body}</p>
            </Panel>
          </>
        )}
      </ResourceView>
      <Link className="text-primary underline" to={communityMemberPaths.notices}>
        Về danh sách thông báo
      </Link>
    </div>
  );
}
