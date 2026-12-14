import { useCallback } from 'react';
import { Link } from 'react-router';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import { Alert, LoadingBlock, PageHeader, Panel, StatusBadge } from '@/shared/ui';
import {
  platformApi,
  platformErrorMessage,
  LegalDossierPanel,
  legalApi,
} from '@/features/platform';
import type { LegalScope } from '@/features/platform';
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
  const scope: LegalScope = { kind: 'onboarding', registrationId };
  const legalLoader = useCallback(
    (signal: AbortSignal) => legalApi.get({ kind: 'onboarding', registrationId }, signal),
    [registrationId],
  );
  const legal = useAsyncResource(legalLoader);
  const established =
    association?.status === 'ESTABLISHED' && Boolean(association.approvedTenantId);
  const reloadAll = () => {
    registration.reload();
    legal.reload();
  };
  return (
    <div className="flex w-full flex-col gap-6">
      <PageHeader
        title={association?.legalName ?? 'Hiệp hội được cấp'}
        description="Hiệp hội do Super Admin tạo. Nộp hồ sơ pháp lý để nền tảng duyệt, sau đó chọn gói và thanh toán để hiệp hội hoạt động."
      />
      {association ? (
        <Panel
          title="Thông tin hiệp hội"
          actions={<StatusBadge {...associationProgress(association)} />}
          className="overflow-hidden"
        >
          {/* The legal name is already the page title; the rest fits in two short rows. */}
          <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2 lg:grid-cols-3">
            {[
              ['Mã số thuế', association.activation?.taxId],
              ['Tên viết tắt', association.shortName],
              ['Quản trị viên', association.representativeName],
              ['Email quản trị viên', association.representativeEmail],
              ['Email liên hệ', association.contactEmail],
              ['Số điện thoại', association.contactPhone],
              ['Địa chỉ', association.addressText],
            ].map(([label, value]) => (
              <div key={label} className="min-w-0">
                <dt className="text-caption text-fg-muted">{label}</dt>
                <dd className="truncate text-body font-medium text-fg" title={value || undefined}>
                  {value || 'Chưa cập nhật'}
                </dd>
              </div>
            ))}
          </dl>
        </Panel>
      ) : null}
      {association?.activation?.tenantStatus === 'PENDING' &&
      legal.data &&
      !legal.data.canPurchase ? (
        <Panel title="Tình trạng hồ sơ">
          <div className="grid gap-4 sm:grid-cols-[minmax(10rem,0.35fr)_minmax(0,1fr)]">
            <span className="text-body text-fg-secondary">Tình trạng</span>
            <div className="space-y-2">
              <StatusBadge label="Chưa xác minh pháp lý" tone="warning" />
              <p className="text-body text-fg-secondary">
                Hiệp hội cần được nền tảng duyệt hồ sơ pháp lý trước khi chọn gói và thanh toán.
              </p>
            </div>
            <span className="text-body text-fg-secondary">Việc cần làm</span>
            <p className="text-body text-fg">
              Tải giấy tờ ở mục “Giấy tờ cần nộp” rồi bấm “Gửi hồ sơ” để nền tảng xác minh.
            </p>
          </div>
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
      ) : legal.status === 'error' && !legal.data ? (
        <Alert tone="danger">{platformErrorMessage(legal.error)}</Alert>
      ) : !legal.data ? (
        <LoadingBlock label="Đang tải hồ sơ pháp lý…" />
      ) : !legal.data.canPurchase ? (
        // No refunds: the plan is chosen only after the platform approves the legal dossier.
        <LegalDossierPanel scope={scope} view={legal.data} reload={reloadAll} canWrite />
      ) : (
        <InitialPlanSelection registrationId={registrationId} />
      )}
      {established && legal.data?.canPurchase ? (
        <details className="rounded-lg border border-border bg-surface p-4">
          <summary className="cursor-pointer font-semibold">
            Hồ sơ pháp lý và giấy tờ đã nộp
          </summary>
          <div className="mt-4">
            <LegalDossierPanel scope={scope} view={legal.data} reload={reloadAll} canWrite />
          </div>
        </details>
      ) : null}
    </div>
  );
}
