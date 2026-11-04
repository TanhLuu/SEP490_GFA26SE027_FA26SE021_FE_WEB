import { BrandMark } from '@/shared/ui/BrandMark';

/** Use the same BizConnect identity as the association and business shells. */
export function SuperAdminBrand({ compact = false }: { compact?: boolean }) {
  return (
    <span className="sa-brand">
      <BrandMark compact={compact} tone="inverse" />
    </span>
  );
}
