import { useSearchParams } from 'react-router';
import { Icon, PageHeader } from '@/shared/ui';
import { PackagesPanel } from './PackagesPanel';
import { PromotionsPanel } from './PromotionsPage';
import { MembershipReminderPanel } from '../components/MembershipReminderPanel';

type Tab = 'packages' | 'promotions' | 'reminders';

interface TabItem {
  key: Tab;
  label: string;
  subLabel: string;
  icon: 'payments' | 'sparkles';
}

const TABS: readonly TabItem[] = [
  {
    key: 'packages',
    label: 'Gói hội viên',
    subLabel: 'Biểu phí & quyền lợi gói',
    icon: 'payments',
  },
  {
    key: 'promotions',
    label: 'Chương trình khuyến mãi',
    subLabel: 'Ưu đãi mua mới & gia hạn',
    icon: 'sparkles',
  },
  { key: 'reminders', label: 'Nhắc gia hạn', subLabel: 'Mốc nhắc cho hội viên', icon: 'payments' },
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
        breadcrumbs={[{ label: 'Hiệp hội' }, { label: 'Gói hội viên' }]}
      />

      {/* MODERN TAB NAVIGATION */}
      <div
        role="tablist"
        aria-label="Quản lý gói hội viên"
        className="flex flex-wrap gap-2 rounded-xl border border-border bg-surface p-1.5 shadow-xs"
      >
        {TABS.map(({ key, label, subLabel, icon }) => {
          const isSelected = tab === key;
          return (
            <button
              key={key}
              role="tab"
              type="button"
              aria-selected={isSelected}
              className={`flex items-center gap-3 rounded-lg px-4 py-2.5 text-left transition-all ${
                isSelected
                  ? 'bg-primary text-white shadow-sm'
                  : 'text-fg-secondary hover:bg-subtle hover:text-fg'
              }`}
              onClick={() => setParams(key === 'packages' ? {} : { tab: key }, { replace: true })}
            >
              <div
                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-md ${
                  isSelected ? 'bg-white/20 text-white' : 'bg-subtle text-primary'
                }`}
              >
                <Icon name={icon} className="h-5 w-5" />
              </div>
              <div>
                <div className="text-body font-semibold">{label}</div>
                <div className={`text-caption ${isSelected ? 'text-white/80' : 'text-fg-muted'}`}>
                  {subLabel}
                </div>
              </div>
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
