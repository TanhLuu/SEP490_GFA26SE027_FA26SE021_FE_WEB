import { useWorkflowResource as useResource } from '../model/useWorkflowResource';
import {
  benefitApi,
  type BenefitDefinition,
  type BenefitLimit,
  type MembershipBenefitsView,
} from '../model/benefitContracts';
import { Alert, Icon } from '@/shared/ui';
import { MembershipSectionHeading } from './MembershipSectionHeading';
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
    <RecordPanel
      title={
        association ? (
          'Quyền lợi và mức sử dụng'
        ) : (
          <MembershipSectionHeading icon="sparkles">
            Quyền lợi và mức sử dụng
          </MembershipSectionHeading>
        )
      }
    >
      {resource.error?.code === 'MEMBERSHIP_NOT_ACTIVE' ? (
        <Alert>Chưa có kỳ gói hội viên có hiệu lực.</Alert>
      ) : (
        <ResourceFeedback {...resource} />
      )}
      {resource.data && resource.data.benefits.length === 0 ? (
        <p className="text-body text-fg-secondary">Chưa có thông tin quyền lợi của gói.</p>
      ) : null}
      <div className="grid gap-4 sm:grid-cols-2">
        {resource.data?.benefits.map((benefit) => (
          <div
            key={benefit.code}
            className="biz-benefit-card space-y-2 rounded-lg border border-border p-4"
            data-included={benefit.included}
          >
            <h3 className="flex items-start gap-2 font-semibold">
              <Icon name="sparkles" className="h-4 w-4 shrink-0" />
              {benefit.name}
            </h3>
            <p className="biz-benefit-usage">
              {!benefit.included
                ? 'Không có trong gói'
                : 'Đã dùng ' +
                  benefit.used +
                  ' / ' +
                  (benefit.limit === null ? 'Không giới hạn' : benefit.limit) +
                  ' ' +
                  benefit.unit}
            </p>
            {benefit.included && benefit.limit !== null && benefit.limit > 0 ? (
              <progress
                aria-label={`Mức sử dụng ${benefit.name}`}
                max={benefit.limit}
                value={Math.max(0, Math.min(benefit.used, benefit.limit))}
                className="h-2 w-full accent-primary"
              />
            ) : null}
            {benefit.periodEnd ? (
              <p className="text-caption text-fg-muted">
                Đặt lại:{' '}
                {new Intl.DateTimeFormat('vi-VN', {
                  dateStyle: 'medium',
                  timeStyle: 'short',
                }).format(new Date(benefit.periodEnd))}
              </p>
            ) : null}
          </div>
        ))}
      </div>
    </RecordPanel>
  );
}
