import { useWorkflowResource as useResource } from '../model/useWorkflowResource';
import {
  allowanceApi,
  type AllowanceField,
  type MembershipAllowancesView,
} from '../model/allowanceContracts';
import { Alert } from '@/shared/ui';
import { RecordPanel, ResourceFeedback } from '@/shared/ui/RecordView';
import type { Row } from '@/shared/types/records';
import { formatDateTime } from '@/shared/utils/formatDateTime';

export function PackageAllowancePreview({ pkg, fields }: { pkg: Row; fields: AllowanceField[] }) {
  return (
    <ul className="space-y-2">
      {fields.map((field) => {
        const value = pkg[field.fieldName];
        return (
          <li key={field.fieldName}>
            <span className="font-medium">{field.name}</span>
            {' · '}
            {value === 0
              ? 'Không cho dùng'
              : value == null
                ? field.fieldName === 'aiQuestionsPerMonth'
                  ? 'Theo hạn mức gói hiệp hội'
                  : 'Không giới hạn'
                : `${value} ${field.unit}`}
          </li>
        );
      })}
    </ul>
  );
}

export function MembershipAllowanceUsage({
  tenantId,
  companyId,
  association = false,
}: {
  tenantId: string;
  companyId: string;
  association?: boolean;
}) {
  const path = association
    ? `${allowanceApi}/association/tenants/${tenantId}/companies/${companyId}/membership-allowances`
    : `${allowanceApi}/companies/${companyId}/tenants/${tenantId}/membership-allowances`;
  const resource = useResource<MembershipAllowancesView>(tenantId && companyId ? path : null);
  return (
    <RecordPanel title="Hạn mức và mức sử dụng">
      {resource.error?.code === 'MEMBERSHIP_NOT_ACTIVE' ? (
        <Alert>Chưa có kỳ gói hội viên có hiệu lực.</Alert>
      ) : (
        <ResourceFeedback {...resource} />
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        {resource.data?.allowances.map((item) => (
          <div key={item.fieldName} className="space-y-2 rounded-lg border border-border p-4">
            <h3 className="font-semibold">{item.name}</h3>
            <p>
              {item.limit === 0
                ? 'Không cho dùng'
                : item.limit == null
                  ? `Đã dùng ${item.used} ${item.unit} · Không giới hạn`
                  : `Còn ${item.remaining}/${item.limit} ${item.unit}`}
            </p>
            {item.limit !== null && item.limit > 0 ? (
              <progress
                aria-label={`Mức sử dụng ${item.name}`}
                max={item.limit}
                value={Math.max(0, Math.min(item.used, item.limit))}
                className="h-2 w-full accent-primary"
              />
            ) : null}
            {item.periodEnd ? (
              <p className="text-caption text-fg-muted">
                Bắt đầu tháng mới: {formatDateTime(item.periodEnd)}
              </p>
            ) : null}
          </div>
        ))}
      </div>
    </RecordPanel>
  );
}
