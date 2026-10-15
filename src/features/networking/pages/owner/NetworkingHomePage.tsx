import { useCallback } from 'react';
import { Link } from 'react-router';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import { PageHeader, Panel, StatusBadge } from '@/shared/ui';
import { b2bOwnerApi } from '../../api/b2bApi';
import { useOwnerScope } from '../../model/ownerScope';
import { useNewRecommendationCount } from '../../model/recommendations';
import { networkingPaths } from '../../networkingPaths';

const SECTIONS = [
  {
    to: networkingPaths.directory,
    title: 'Danh bạ doanh nghiệp',
    text: 'Tìm doanh nghiệp hội viên theo ngành nghề, năng lực.',
  },
  {
    to: networkingPaths.needs,
    title: 'Bài đăng B2B',
    text: 'Khám phá bài đăng muốn mua, muốn bán của doanh nghiệp khác.',
  },
  {
    to: networkingPaths.myNeeds,
    title: 'Bài đăng của tôi',
    text: 'Đăng, công bố, tạm dừng hoặc đóng bài đăng.',
  },
  {
    to: networkingPaths.recommendations,
    title: 'Gợi ý đối tác (AI)',
    text: 'Doanh nghiệp hội viên phù hợp với các bài đăng đang công bố.',
  },
  { to: networkingPaths.saved, title: 'Đã lưu', text: 'Bài đăng bạn quan tâm.' },
  {
    to: networkingPaths.introductions,
    title: 'Giới thiệu',
    text: 'Lời giới thiệu giữa các doanh nghiệp.',
  },
  {
    to: networkingPaths.connections,
    title: 'Kết nối',
    text: 'Lời mời kết nối, trao đổi riêng và kết quả.',
  },
  {
    to: networkingPaths.meetings,
    title: 'Lịch hẹn',
    text: 'Lịch gặp trực tuyến hoặc trực tiếp với đối tác.',
  },
  { to: networkingPaths.cards, title: 'Danh thiếp số', text: 'Danh thiếp QR để kết nối nhanh.' },
  {
    to: networkingPaths.history,
    title: 'Lịch sử giao thương',
    text: 'Dòng thời gian hoạt động của doanh nghiệp.',
  },
] as const;

/** `/business/networking`: B2B hub of the IAM-resolved Company. */
export function NetworkingHomePage() {
  const { companyId, tenantId, tenantName } = useOwnerScope();
  const loader = useCallback(
    (signal: AbortSignal) => b2bOwnerApi.unreadCount(companyId, signal),
    [companyId],
  );
  const unread = useAsyncResource(loader);
  const fresh = useNewRecommendationCount(companyId, tenantId);
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Giao thương B2B"
        description={`Kết nối kinh doanh giữa doanh nghiệp hội viên. Tìm kiếm và kết nối trong phạm vi ${tenantName}.`}
      />
      {unread.data && unread.data.count > 0 ? (
        <Panel>
          <Link
            className="text-body font-semibold text-primary underline"
            to={networkingPaths.connections}
          >
            Bạn có {unread.data.count} tin nhắn chưa đọc
          </Link>
        </Panel>
      ) : null}
      {fresh > 0 ? (
        <Panel>
          <Link
            className="text-body font-semibold text-primary underline"
            to={networkingPaths.recommendations}
          >
            Có {fresh} đối tác mới được gợi ý cho bài đăng của bạn
          </Link>
        </Panel>
      ) : null}
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {SECTIONS.map((section) => (
          <li key={section.to}>
            <Link
              to={section.to}
              className="flex h-full flex-col gap-1 rounded-md border border-border bg-surface p-4 hover:border-primary"
            >
              <span className="flex items-center gap-2 text-body-lg font-semibold text-fg">
                {section.title}
                {section.to === networkingPaths.recommendations && fresh > 0 ? (
                  <StatusBadge label={`${fresh} mới`} tone="info" />
                ) : null}
              </span>
              <span className="text-body text-fg-secondary">{section.text}</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
