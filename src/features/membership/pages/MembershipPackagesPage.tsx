import { useSearchParams } from 'react-router';
import { PageHeader } from '@/shared/ui';
import { ManagementWorkspace } from '@/shared/ui/ManagementWorkspace';
import { PackagesPanel } from './PackagesPanel';
import { PromotionsPanel } from './PromotionsPage';
import { MembershipReminderPanel } from '../components/MembershipReminderPanel';

type Tab = 'packages' | 'promotions' | 'reminders';

interface TabItem {
  key: Tab;
  label: string;
}

const TABS: readonly TabItem[] = [
  {
    key: 'packages',
    label: 'Gói hội viên',
  },
  {
    key: 'promotions',
    label: 'Chương trình khuyến mãi',
  },
  { key: 'reminders', label: 'Nhắc gia hạn' },
];

/** `/association/membership-packages`: the packages the association sells and the promotions on them. */
export function MembershipPackagesPage() {
  const [params] = useSearchParams();
  const tab: Tab = TABS.find((item) => item.key === params.get('tab'))?.key ?? 'packages';
  return (
    <ManagementWorkspace
      category="Gói hội viên"
      icon="sparkles"
      header={
        <PageHeader
          title={TABS.find((item) => item.key === tab)?.label ?? 'Gói hội viên'}
          description="Gói hội viên, quyền lợi và ưu đãi dành cho doanh nghiệp gia nhập hiệp hội."
        />
      }
    >
      {tab === 'packages' ? (
        <PackagesPanel />
      ) : tab === 'reminders' ? (
        <MembershipReminderPanel />
      ) : (
        <PromotionsPanel />
      )}
    </ManagementWorkspace>
  );
}
