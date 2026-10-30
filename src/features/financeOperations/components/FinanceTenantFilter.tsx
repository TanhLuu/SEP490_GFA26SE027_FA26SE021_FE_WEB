import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import { platformApi } from '@/features/platform/api/platformApi';
import type { TenantSummary } from '@/features/platform/model/contracts';

const load = async (signal: AbortSignal) => {
  const items: TenantSummary[] = [];
  for (let page = 1; page <= 100; page++) {
    const result = await platformApi.adminTenants({ page, pageSize: 100 }, signal);
    items.push(...result.items);
    if (page >= result.totalPages || result.items.length === 0) return items;
  }
  throw new Error('Danh sách hiệp hội quá lớn để tải.');
};
export function FinanceTenantFilter({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  const tenants = useAsyncResource(load);
  return (
    <label className="space-y-1 text-sm">
      Hiệp hội
      <select
        className="block min-h-10 w-full rounded-lg border border-border bg-surface px-3"
        aria-label="Hiệp hội"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        disabled={tenants.status !== 'success'}
      >
        <option value="">Tất cả hiệp hội</option>
        {(tenants.data ?? []).map((tenant) => (
          <option key={tenant.tenantId} value={tenant.tenantId}>
            {tenant.legalName}
          </option>
        ))}
      </select>
      {tenants.status === 'error' ? (
        <button type="button" className="text-danger" onClick={tenants.reload}>
          Không tải được hiệp hội. Thử lại
        </button>
      ) : null}
    </label>
  );
}
