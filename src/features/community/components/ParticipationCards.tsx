import { useCommunityClock } from '../model/useCommunityClock';
import { Link } from 'react-router';
import { buttonClassName, StatusBadge } from '@/shared/ui';
import type { ArticleSummary, SurveySummary, VotingSummary } from '../model/contracts';
import type { EventSummary } from '@/features/event/model/contracts';
import { eventStatus, registrationStatus } from '@/features/event/model/eventModel';
import { votingStatus } from '../model/labels';
import { communityMemberPaths as paths } from '../communityPaths';
import { ArticleImage } from './ArticleContent';
import { When } from './CommunityUi';

export function ParticipationFilters<T extends string>({
  label,
  items,
  value,
  onChange,
}: {
  label: string;
  items: readonly { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <nav aria-label={label} className="flex flex-wrap gap-2">
      {items.map((item) => (
        <button
          key={item.value}
          type="button"
          aria-pressed={item.value === value}
          className={buttonClassName(item.value === value ? 'primary' : 'outline')}
          onClick={() => onChange(item.value)}
        >
          {item.label}
        </button>
      ))}
    </nav>
  );
}

export function NewsCard({ article }: { article: ArticleSummary }) {
  const cover = article.coverObjectKey;
  return (
    <article className="flex h-full flex-col overflow-hidden rounded-xl border border-border bg-surface shadow-card">
      {cover ? (
        <Link
          to={paths.article(article.articleId)}
          aria-label={`Đọc ${article.title}`}
          className="block aspect-video overflow-hidden bg-subtle"
        >
          <ArticleImage
            key={`${article.tenantId}:${article.articleId}:${cover}`}
            path={`/community-event/api/tenants/${encodeURIComponent(article.tenantId)}/content/feed/${encodeURIComponent(article.articleId)}/files/${encodeURIComponent(cover)}`}
            alt={article.title}
            className="h-full w-full object-cover"
          />
        </Link>
      ) : null}
      <div className="flex flex-1 flex-col gap-3 p-5">
        <p className="text-caption text-fg-secondary">
          <When value={article.publishedAt} />
          {article.categoryName ? ` · ${article.categoryName}` : ''}
        </p>
        <h2 className="text-title font-semibold">
          <Link
            className="hover:text-primary hover:underline"
            to={paths.article(article.articleId)}
          >
            {article.title}
          </Link>
        </h2>
        {article.summary ? (
          <p className="line-clamp-3 text-body text-fg-secondary">{article.summary}</p>
        ) : null}
        <Link
          className="mt-auto pt-2 font-semibold text-primary hover:underline"
          to={paths.article(article.articleId)}
        >
          Đọc bài viết
        </Link>
      </div>
    </article>
  );
}

export function SurveyCard({ survey }: { survey: SurveySummary }) {
  return (
    <article className="flex h-full flex-col gap-4 rounded-xl border border-border bg-surface p-5 shadow-card">
      <div className="flex flex-wrap gap-2">
        <StatusBadge
          tone={survey.alreadySubmitted ? 'success' : 'warning'}
          label={survey.alreadySubmitted ? 'Đã trả lời' : 'Chưa trả lời'}
        />
        {survey.anonymousResponse ? <StatusBadge tone="neutral" label="Ẩn danh" /> : null}
      </div>
      <h2 className="text-title font-semibold">{survey.title}</h2>
      <p className="text-body text-fg-secondary">
        {survey.questionCount ? `${survey.questionCount} câu hỏi · ` : ''}
        {survey.closesAt ? (
          <>
            Hạn trả lời: <When value={survey.closesAt} />
          </>
        ) : (
          'Không giới hạn thời gian trả lời'
        )}
      </p>
      <Link
        className={`${buttonClassName(survey.alreadySubmitted ? 'outline' : 'primary')} mt-auto self-start`}
        to={paths.survey(survey.surveyId)}
      >
        {survey.alreadySubmitted ? 'Xem xác nhận' : 'Trả lời khảo sát'}
      </Link>
    </article>
  );
}

export function VotingCard({ session }: { session: VotingSummary }) {
  const now = useCommunityClock();
  const expired = session.status === 'OPEN' && Date.parse(session.closesAt) <= now;
  const open =
    session.status === 'OPEN' &&
    Date.parse(session.opensAt) <= now &&
    Date.parse(session.closesAt) > now;
  return (
    <article className="flex h-full flex-col gap-4 rounded-xl border border-border bg-surface p-5 shadow-card">
      <div className="flex flex-wrap gap-2">
        <StatusBadge
          {...(expired
            ? { tone: 'neutral' as const, label: 'Đã hết thời gian bỏ phiếu' }
            : votingStatus(session.status))}
        />
        {session.hasVoted ? <StatusBadge tone="success" label="Đã bỏ phiếu" /> : null}
      </div>
      <h2 className="text-title font-semibold">{session.title}</h2>
      <p className="text-body text-fg-secondary">
        Hạn bỏ phiếu: <When value={session.closesAt} />
      </p>
      <Link
        className={`${buttonClassName(open && !session.hasVoted ? 'primary' : 'outline')} mt-auto self-start`}
        to={paths.votingSession(session.votingSessionId)}
      >
        {session.hasVoted ? 'Xem phiên đã tham gia' : open ? 'Xem và bỏ phiếu' : 'Xem phiên'}
      </Link>
    </article>
  );
}

export function EventCard({ event }: { event: EventSummary }) {
  return (
    <article className="flex h-full flex-col gap-4 rounded-xl border border-border bg-surface p-5 shadow-card">
      <div className="flex flex-wrap gap-2">
        <StatusBadge {...eventStatus(event.status)} />
        {event.registrationStatus ? (
          <StatusBadge {...registrationStatus(event.registrationStatus)} />
        ) : null}
        <StatusBadge tone="neutral" label={event.paymentRequired ? 'Có thu phí' : 'Miễn phí'} />
      </div>
      <h2 className="text-title font-semibold">
        <Link className="hover:text-primary" to={paths.event(event.eventId)}>
          {event.title}
        </Link>
      </h2>
      <p className="text-body text-fg-secondary">
        <When value={event.startsAt} />
      </p>
      <p className="text-body text-fg-secondary">
        {event.venueName || event.addressText || 'Xem địa điểm trong chi tiết'}
      </p>
      <Link
        className={`${buttonClassName('outline')} mt-auto self-start`}
        to={paths.event(event.eventId)}
      >
        {event.registrationStatus === 'PENDING_PAYMENT'
          ? 'Tiếp tục thanh toán'
          : event.registrationStatus && event.registrationStatus !== 'CANCELLED'
            ? 'Xem đăng ký của tôi'
            : 'Xem sự kiện'}
      </Link>
    </article>
  );
}
