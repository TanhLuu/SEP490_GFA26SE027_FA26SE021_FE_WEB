import { Link } from 'react-router';
import { Icon, PageHeader, type IconName } from '@/shared/ui';
import { communityAdminPaths, communityMemberPaths } from '../communityPaths';
import { COMMUNITY_PERMISSIONS, type CommunityPermission } from '../model/permissions';
import { useBusinessCommunity, useCommunityAuthority } from '../model/scopeContext';

interface Section {
  to: string;
  title: string;
  description: string;
  icon: IconName;
  permission?: CommunityPermission;
}

function SectionGrid({ sections }: { sections: readonly Section[] }) {
  return (
    <ul className="grid gap-4 sm:grid-cols-2">
      {sections.map((section) => (
        <li key={section.to}>
          <Link
            to={section.to}
            className="bizconnect-card flex h-full gap-4 rounded-xl border border-border bg-surface p-5 shadow-card transition-colors hover:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
          >
            <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-pill bg-primary-subtle text-primary">
              <Icon name={section.icon} className="h-5 w-5" />
            </span>
            <span className="min-w-0">
              <span className="block text-title text-fg">{section.title}</span>
              <span className="mt-1 block text-body text-fg-secondary">{section.description}</span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

const ADMIN_SECTIONS: readonly Section[] = [
  {
    to: communityAdminPaths.content,
    title: 'Tin tức & bài viết',
    description: 'Soạn, xuất bản, lưu trữ bài viết và cấu hình đối tượng được đọc.',
    icon: 'layout',
    permission: COMMUNITY_PERMISSIONS.contentRead,
  },
  {
    to: communityAdminPaths.surveys,
    title: 'Khảo sát',
    description: 'Thiết kế bảng hỏi, mở/đóng khảo sát và xem kết quả tổng hợp.',
    icon: 'check',
    permission: COMMUNITY_PERMISSIONS.surveyRead,
  },
  {
    to: communityAdminPaths.voting,
    title: 'Biểu quyết',
    description: 'Phiên biểu quyết theo danh sách hội viên đủ điều kiện, phiếu kín.',
    icon: 'shield',
    permission: COMMUNITY_PERMISSIONS.votingRead,
  },
  {
    to: communityAdminPaths.events,
    title: 'Sự kiện',
    description: 'Tạo sự kiện, lên kế hoạch cùng AI, quản lý đăng ký và điểm danh.',
    icon: 'events',
    permission: COMMUNITY_PERMISSIONS.eventRead,
  },
];

/** `/association/community`: only sections the live IAM permissions allow are offered. */
export function CommunityAdminHomePage() {
  const authority = useCommunityAuthority();
  const sections = ADMIN_SECTIONS.filter(
    (section) => !section.permission || authority.allows(section.permission),
  );
  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-6">
      <PageHeader
        title="Cộng đồng hiệp hội"
        description="Kết nối hội viên qua tin tức, khảo sát, biểu quyết và sự kiện."
      />
      {sections.length > 0 ? (
        <SectionGrid sections={sections} />
      ) : (
        <p className="text-body text-fg-secondary">
          Tài khoản chưa được cấp quyền cho mục cộng đồng nào của hiệp hội.
        </p>
      )}
    </div>
  );
}

const MEMBER_SECTIONS: readonly Section[] = [
  {
    to: communityMemberPaths.news,
    title: 'Tin tức',
    description: 'Bài viết hiệp hội chia sẻ với doanh nghiệp của bạn.',
    icon: 'layout',
  },
  {
    to: communityMemberPaths.surveys,
    title: 'Khảo sát',
    description: 'Khảo sát đang mở dành cho doanh nghiệp.',
    icon: 'check',
  },
  {
    to: communityMemberPaths.voting,
    title: 'Biểu quyết',
    description: 'Phiên biểu quyết doanh nghiệp được tham gia.',
    icon: 'shield',
  },
  {
    to: communityMemberPaths.events,
    title: 'Sự kiện',
    description: 'Sự kiện của hiệp hội, đăng ký và trạng thái tham dự.',
    icon: 'events',
  },
];

/** `/business/community`: participation hub for the selected association. */
export function CommunityMemberHomePage() {
  const { current } = useBusinessCommunity();
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Cộng đồng"
        description={`Hoạt động cộng đồng của ${current.name}. Nội dung hiển thị theo quyền mà hiệp hội cấp cho doanh nghiệp.`}
      />
      <SectionGrid sections={MEMBER_SECTIONS} />
    </div>
  );
}
