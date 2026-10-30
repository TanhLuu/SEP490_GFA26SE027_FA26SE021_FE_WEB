import { useCallback } from 'react';
import { Link } from 'react-router';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import { Alert, Button, LoadingBlock, PageHeader, Panel, StatusBadge } from '@/shared/ui';
import { platformApi, platformErrorMessage } from '@/features/platform';
import { onboardingPaths } from '../onboardingPaths';
import { associationProgress } from '../model/associationProgress';
import { ActivationCheck } from './ActivationCheck';
import { InitialPlanSelection } from './InitialPlanSelection';
import { PlanVersionPrice } from './PlanVersionSummary';
import { PlanDetailsButton } from './PlanDetailsButton';

export function ManagedAssociationContent({ registrationId }: { registrationId: string }) {
  const loader = useCallback(
    (signal: AbortSignal) => platformApi.getMyRegistration(registrationId, signal),
    [registrationId],
  );
  const registration = useAsyncResource(loader);
  const association = registration.data;
  return (
    <div className="space-y-5">
      <PageHeader
        title={association?.legalName ?? 'Hiệp hội được cấp'}
        description="Hiệp hội do Super Admin tạo. Chọn gói và thanh toán để được hoạt động với các quyền lợi của gói."
      />
      {association ? (
        <Panel
          title="Thông tin hiệp hội"
          actions={<StatusBadge {...associationProgress(association)} />}
        >
          <dl className="grid gap-4 text-body sm:grid-cols-2">
            {[
              ['Tên hiệp hội', association.legalName],
              ['Tên viết tắt', association.shortName],
              ['Email liên hệ', association.contactEmail],
              ['Email quản trị viên', association.representativeEmail],
              ['Quản trị viên', association.representativeName],
              ['Số điện thoại hiệp hội', association.contactPhone],
              ['Địa chỉ', association.addressText],
            ].map(([label, value]) => (
              <div key={label}>
                <dt className="text-fg-secondary">{label}</dt>
                <dd className="mt-1 break-words font-medium text-fg">{value || 'Chưa cập nhật'}</dd>
              </div>
            ))}
          </dl>
        </Panel>
      ) : null}
      {registration.status === 'error' ? (
        <Alert tone="danger">{platformErrorMessage(registration.error)}</Alert>
      ) : !association ? (
        <LoadingBlock />
      ) : association.status !== 'ESTABLISHED' || !association.approvedTenantId ? (
        <Alert>
          Chỉ hiệp hội đã được Super Admin tạo mới được đăng ký gói. Liên hệ quản trị nền tảng.
        </Alert>
      ) : !association.activation ? (
        <Alert>Chưa tải được trạng thái kích hoạt. Vui lòng tải lại trước khi tiếp tục.</Alert>
      ) : association.activation.tenantStatus === 'ACTIVE' ? (
        <Panel title="Hiệp hội đang hoạt động">
          <p className="mb-3 text-body text-fg-secondary">
            Hiệp hội đã được kích hoạt. Quyền lợi sử dụng theo gói còn hiệu lực.
          </p>
          <ActivationCheck tenantId={association.approvedTenantId} />
        </Panel>
      ) : association.activation.tenantStatus === 'PROVISIONING' ? (
        <Panel title="Đang khởi tạo hiệp hội">
          <Alert>Thanh toán đã được xác nhận. Hệ thống đang hoàn tất kích hoạt hiệp hội.</Alert>
          <div className="mt-3">
            <ActivationCheck tenantId={association.approvedTenantId} />
          </div>
        </Panel>
      ) : association.activation.tenantStatus !== 'PENDING' ? (
        <Alert tone="warning">
          Hiệp hội đang đóng hoặc đã đóng. Liên hệ Super Admin để mở lại.
        </Alert>
      ) : association.requestedPlanVersion?.planVersionId ? (
        <Panel title="Gói đã chọn">
          <PlanVersionPrice version={association.requestedPlanVersion} />
          <PlanDetailsButton
            planId={association.requestedPlanVersion.planId}
            planName={association.requestedPlanVersion.planName}
            planVersionId={association.requestedPlanVersion.planVersionId}
          />
          <Alert>
            Đã chọn gói {association.requestedPlanVersion.planName}. Hoàn tất thanh toán kỳ đầu để
            hệ thống kích hoạt hiệp hội.
          </Alert>
          <Link
            className="mt-3 block text-primary underline"
            to={onboardingPaths.payment(registrationId)}
          >
            Hóa đơn và thanh toán kỳ đầu
          </Link>
        </Panel>
      ) : (
        <InitialPlanSelection registrationId={registrationId} />
      )}
      <Button variant="outline" onClick={() => void registration.reload()}>
        Tải lại
      </Button>
    </div>
  );
}
