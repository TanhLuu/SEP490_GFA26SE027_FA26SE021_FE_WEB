import { useCallback } from 'react';
import { Link } from 'react-router';
import { Alert, Icon, PageHeader, Panel } from '@/shared/ui';
import { CommunityPageHero } from '../components/CommunityPageHero';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import { eventApi } from '@/features/event/api/eventApi';
import { contentApi } from '../api/contentApi';
import { surveyApi } from '../api/surveyApi';
import { votingApi } from '../api/votingApi';
import { communityMemberPaths as paths } from '../communityPaths';
import { useBusinessCommunity } from '../model/scopeContext';
import { ResourceView } from '../components/CommunityUi';
import { NewsCard, SurveyCard, VotingCard, EventCard } from '../components/ParticipationCards';

export function CommunityMemberHomePage() {
  const { current } = useBusinessCommunity();
  const tenant = current.tenantId;
  const news = useAsyncResource(
    useCallback(
      (signal: AbortSignal) => contentApi.feed(tenant, { page: 1, pageSize: 3 }, signal),
      [tenant],
    ),
  );
  const surveys = useAsyncResource(
    useCallback(
      (signal: AbortSignal) =>
        surveyApi.available(tenant, { page: 1, pageSize: 2, view: 'pending' }, signal),
      [tenant],
    ),
  );
  const votes = useAsyncResource(
    useCallback(
      (signal: AbortSignal) =>
        votingApi.available(tenant, { page: 1, pageSize: 2, view: 'pending' }, signal),
      [tenant],
    ),
  );
  const events = useAsyncResource(
    useCallback(
      (signal: AbortSignal) =>
        eventApi.available(tenant, { page: 1, pageSize: 2, view: 'upcoming' }, signal),
      [tenant],
    ),
  );
  return (
    <div className="biz-community-page biz-community-overview flex flex-col gap-6">
      <CommunityPageHero icon="network" label="Cộng đồng doanh nghiệp">
        <PageHeader
          title="Cộng đồng"
          description={`Hoạt động và tin mới từ ${current.name}. Chọn việc cần làm hoặc khám phá sự kiện phù hợp.`}
        />
      </CommunityPageHero>
      {current.membershipStatus !== 'ACTIVE' ? (
        <Alert tone="info">
          Một số hoạt động cần tư cách hội viên đang hoạt động.{' '}
          <Link className="text-primary underline" to="/business/memberships">
            Xem hiệp hội và gói của tôi
          </Link>
        </Alert>
      ) : null}
      <div className="grid gap-4 sm:grid-cols-3">
        {[
          {
            label: 'Khảo sát cần trả lời',
            icon: 'document' as const,
            resource: surveys,
            to: `${paths.surveys}?view=pending`,
          },
          {
            label: 'Phiên cần bỏ phiếu',
            icon: 'shield' as const,
            resource: votes,
            to: `${paths.voting}?view=pending`,
          },
          {
            label: 'Sự kiện sắp tới',
            icon: 'events' as const,
            resource: events,
            to: `${paths.events}?view=upcoming`,
          },
        ].map((item) => (
          <Link
            key={item.label}
            to={item.to}
            className="biz-community-stat rounded-xl border border-border bg-surface p-5 shadow-card hover:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
          >
            <span className="biz-community-stat-icon" aria-hidden="true">
              <Icon name={item.icon} className="h-5 w-5" />
            </span>
            <span className="block text-body text-fg-secondary">{item.label}</span>
            <span className="mt-2 block text-h2 font-bold text-fg">
              {item.resource.status === 'success' ? item.resource.data.totalCount : '—'}
            </span>
            <Icon name="arrowRight" className="biz-community-stat-arrow h-4 w-4" />
            {item.resource.status === 'error' ? (
              <span className="text-caption text-fg-secondary">Chưa tải được dữ liệu</span>
            ) : null}
          </Link>
        ))}
      </div>
      <div className="grid items-start gap-6 lg:grid-cols-2">
        <Panel
          title="Khảo sát đang chờ bạn"
          actions={
            <Link className="text-primary hover:underline" to={paths.surveys}>
              Xem tất cả khảo sát
            </Link>
          }
        >
          <ResourceView resource={surveys}>
            {(data) =>
              data.items.length ? (
                data.items.map((item) => <SurveyCard key={item.surveyId} survey={item} />)
              ) : (
                <p className="biz-community-inline-empty text-fg-secondary">
                  <Icon name="check" className="h-5 w-5 shrink-0" />
                  Hiện không có khảo sát cần trả lời.
                </p>
              )
            }
          </ResourceView>
        </Panel>
        <Panel
          title="Biểu quyết cần tham gia"
          actions={
            <Link className="text-primary hover:underline" to={paths.voting}>
              Xem tất cả phiên
            </Link>
          }
        >
          <ResourceView resource={votes}>
            {(data) =>
              data.items.length ? (
                data.items.map((item) => <VotingCard key={item.votingSessionId} session={item} />)
              ) : (
                <p className="biz-community-inline-empty text-fg-secondary">
                  <Icon name="shield" className="h-5 w-5 shrink-0" />
                  Hiện không có phiên cần bỏ phiếu.
                </p>
              )
            }
          </ResourceView>
        </Panel>
      </div>
      <Panel
        title="Sự kiện sắp diễn ra"
        actions={
          <Link className="text-primary hover:underline" to={paths.events}>
            Xem tất cả sự kiện
          </Link>
        }
      >
        <ResourceView resource={events}>
          {(data) =>
            data.items.length ? (
              <div className="grid gap-4 md:grid-cols-2">
                {data.items.map((item) => (
                  <EventCard key={item.eventId} event={item} />
                ))}
              </div>
            ) : (
              <p className="biz-community-inline-empty text-fg-secondary">
                <Icon name="events" className="h-5 w-5 shrink-0" />
                Chưa có sự kiện sắp tới.
              </p>
            )
          }
        </ResourceView>
      </Panel>
      <Panel
        title="Tin mới từ hiệp hội"
        actions={
          <Link className="text-primary hover:underline" to={paths.news}>
            Xem tất cả tin tức
          </Link>
        }
      >
        <ResourceView resource={news}>
          {(data) =>
            data.items.length ? (
              <div className="grid gap-4 md:grid-cols-3">
                {data.items.map((item) => (
                  <NewsCard key={item.articleId} article={item} />
                ))}
              </div>
            ) : (
              <p className="biz-community-inline-empty text-fg-secondary">
                <Icon name="layout" className="h-5 w-5 shrink-0" />
                Chưa có tin tức mới.
              </p>
            )
          }
        </ResourceView>
      </Panel>
    </div>
  );
}
