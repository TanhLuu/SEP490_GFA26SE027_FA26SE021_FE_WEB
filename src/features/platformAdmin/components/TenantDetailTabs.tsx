import { DetailTabs, type DetailTabItem } from '@/shared/ui/DetailTabs';

export type TenantDetailTab =
  | 'overview'
  | 'billing'
  | 'features'
  | 'staff'
  | 'legal'
  | 'changes'
  | 'history';

export type TenantDetailTabItem = DetailTabItem<TenantDetailTab>;

/** Tab bar of the association detail page; the panel is `sa-tenant-tab-panel`. */
export function TenantDetailTabs({
  tabs,
  active,
  onSelect,
}: {
  tabs: readonly TenantDetailTabItem[];
  active: TenantDetailTab;
  onSelect: (tab: TenantDetailTab) => void;
}) {
  return (
    <DetailTabs
      tabs={tabs}
      active={active}
      onSelect={onSelect}
      label="Thông tin hiệp hội"
      idPrefix="sa-tenant"
    />
  );
}
