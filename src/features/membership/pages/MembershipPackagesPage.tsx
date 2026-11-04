import { useSearchParams } from 'react-router';
import { PageHeader } from '@/shared/ui';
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
  const [params, setParams] = useSearchParams();
  const tab: Tab = TABS.find((item) => item.key === params.get('tab'))?.key ?? 'packages';

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-2 sm:px-6">
      <PageHeader
        title="Gói hội viên & Khuyến mãi"
        description="Quản lý các gói hội viên, hạn mức quyền lợi và các chương trình ưu đãi dành cho doanh nghiệp gia nhập hiệp hội."
      />

      {/* PACKAGE MANAGEMENT TABS */}
      <div
        role="tablist"
        aria-label="Quản lý gói hội viên"
        className="flex flex-wrap items-center gap-2 border-b border-border px-1"
      >
        {TABS.map(({ key, label }) => {
          const isSelected = tab === key;
          return (
            <button
              key={key}
              role="tab"
              type="button"
              aria-selected={isSelected}
              className={`rounded-full border px-5 py-2.5 text-body font-semibold text-left transition-colors ${
                isSelected
                  ? 'border-primary bg-primary-subtle text-primary'
                  : 'border-transparent text-fg-secondary hover:bg-subtle hover:text-fg'
              }`}
              onClick={() => setParams(key === 'packages' ? {} : { tab: key }, { replace: true })}
            >
              {label}
            </button>
          );
        })}
      </div>

      {/* ACTIVE TAB PANEL */}
      <div role="tabpanel" aria-label={TABS.find((t) => t.key === tab)?.label} className="mt-2">
        {tab === 'packages' ? (
          <PackagesPanel />
        ) : tab === 'reminders' ? (
          <MembershipReminderPanel />
        ) : (
          <PromotionsPanel />
        )}
      </div>
    </div>
  );
}
