import { useCallback } from 'react';
import { Link } from 'react-router';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import { PageHeader, Panel } from '@/shared/ui';
import { b2bOwnerApi } from '../../api/b2bApi';
import { ContractGap } from '../../components/NetworkingUi';
import { useOwnerScope } from '../../model/ownerScope';
import { networkingPaths } from '../../networkingPaths';

const SECTIONS = [
  {
    to: networkingPaths.directory,
    title: 'Danh bạ doanh nghiệp',
    text: 'Tìm doanh nghiệp hội viên theo ngành nghề, năng lực.',
  },
  {
    to: networkingPaths.needs,
    title: 'Nhu cầu kinh doanh',
    text: 'Nhu cầu mua, tìm đối tác, nhà cung cấp của hội viên khác.',
  },
  {
    to: networkingPaths.myNeeds,
    title: 'Nhu cầu của tôi',
    text: 'Đăng, công bố, tạm dừng hoặc đóng nhu cầu.',
  },
  {
    to: networkingPaths.opportunities,
    title: 'Cơ hội giao thương',
    text: 'Cơ hội hiệp hội công bố cho hội viên.',
  },
  {
    to: networkingPaths.invitations,
    title: 'Lời mời tham gia',
    text: 'Hiệp hội mời riêng doanh nghiệp của bạn.',
  },
  { to: networkingPaths.saved, title: 'Đã lưu', text: 'Nhu cầu và cơ hội bạn quan tâm.' },
  {
    to: networkingPaths.introductions,
    title: 'Giới thiệu',
    text: 'Lời giới thiệu từ hiệp hội hoặc hội viên.',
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
  const { companyId, tenantName } = useOwnerScope();
  const loader = useCallback(
    (signal: AbortSignal) => b2bOwnerApi.unreadCount(companyId, signal),
    [companyId],
  );
  const unread = useAsyncResource(loader);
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
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {SECTIONS.map((section) => (
          <li key={section.to}>
            <Link
              to={section.to}
              className="flex h-full flex-col gap-1 rounded-md border border-border bg-surface p-4 hover:border-primary"
            >
              <span className="text-body-lg font-semibold text-fg">{section.title}</span>
              <span className="text-body text-fg-secondary">{section.text}</span>
            </Link>
          </li>
        ))}
      </ul>
      <ContractGap title="Gợi ý đối tác bằng AI chưa khả dụng">
        Hệ thống chưa công bố hợp đồng gợi ý đối tác bằng AI (AI_B2B_MATCHING_CONTRACT_REQUIRED),
        nên mục này chưa hiển thị gợi ý.
      </ContractGap>
    </div>
  );
}
