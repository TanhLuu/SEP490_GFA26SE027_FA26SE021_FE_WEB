import { useWorkflowResource as useResource } from '../model/useWorkflowResource';
import {
  benefitApi,
  type BenefitDefinition,
  type BenefitLimit,
  type MembershipBenefitsView,
} from '../model/benefitContracts';
import { Alert } from '@/shared/ui';
import { RecordPanel, ResourceFeedback } from '@/shared/ui/RecordView';

export function PackageBenefitPreview({
  limits,
  definitions,
}: {
  limits: BenefitLimit[];
  definitions: BenefitDefinition[];
}) {
  return (
    <ul className="space-y-2">
      {limits.map((limit) => {
        const definition = definitions.find((item) => item.code === limit.benefitCode);
        return (
          <li key={limit.benefitCode}>
            <span className="font-medium">{definition?.name ?? 'Quyền lợi chưa có mô tả'}</span>
            {' · '}
            {!limit.included
              ? 'Không có trong gói'
              : limit.limitValue === null
                ? 'Không giới hạn'
                : String(limit.limitValue) + ' ' + (definition?.unit ?? '')}
          </li>
        );
      })}
    </ul>
  );
}

export function MembershipBenefitUsage({
  tenantId,
  companyId,
  association = false,
}: {
  tenantId: string;
  companyId: string;
  association?: boolean;
}) {
  const path = association
    ? benefitApi +
      '/association/tenants/' +
      tenantId +
      '/companies/' +
      companyId +
      '/membership-benefits'
    : benefitApi + '/companies/' + companyId + '/tenants/' + tenantId + '/membership-benefits';
  const resource = useResource<MembershipBenefitsView>(tenantId && companyId ? path : null);
  return (
    <RecordPanel title="Quyền lợi và mức sử dụng">
      {resource.error?.code === 'MEMBERSHIP_NOT_ACTIVE' ? (
        <Alert>Chưa có kỳ gói hội viên có hiệu lực.</Alert>
      ) : (
        <ResourceFeedback {...resource} />
      )}
      {resource.data?.benefits.map((benefit) => (
        <div key={benefit.code} className="border-t border-border pt-3">
          <h3 className="font-semibold">{benefit.name}</h3>
          <p>
            {!benefit.included
              ? 'Không có trong gói'
              : 'Đã dùng ' +
                benefit.used +
                ' / ' +
                (benefit.limit === null ? 'Không giới hạn' : benefit.limit) +
                ' ' +
                benefit.unit}
          </p>
          {benefit.periodEnd ? (
            <p className="text-caption text-fg-muted">
              Đặt lại:{' '}
              {new Intl.DateTimeFormat('vi-VN', { dateStyle: 'medium', timeStyle: 'short' }).format(
                new Date(benefit.periodEnd),
              )}
            </p>
          ) : null}
        </div>
      ))}
    </RecordPanel>
  );
}
