import { useCallback, useState } from 'react';
import { Link } from 'react-router';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import { Alert, buttonClassName, LoadingBlock, PageHeader, Panel, StatusBadge } from '@/shared/ui';
import {
  platformApi,
  platformErrorMessage,
  LegalDossierPanel,
  legalApi,
  OnboardingProgressPanel,
} from '@/features/platform';
import type { LegalScope, OnboardingProgress } from '@/features/platform';
import { usePaymentAutoRefresh } from '@/features/payment';
import { onboardingPaths } from '../onboardingPaths';
import { associationProgress } from '../model/associationProgress';
import { ActivationCheck } from './ActivationCheck';
import { InitialPlanSelection } from './InitialPlanSelection';
import { PlanVersionPrice } from './PlanVersionSummary';
import { PlanDetailsButton } from './PlanDetailsButton';

const TASK_ID = 'viec-can-lam';

/** The way to the task of a step the administrator has to do; the others only need waiting. */
function onboardingTask({ step }: OnboardingProgress, registrationId: string) {
  switch (step) {
    case 'AWAITING_DOCUMENTS':
      return { to: `#${TASK_ID}`, label: 'Nộp hồ sơ' };
    case 'NEEDS_SUPPLEMENT':
      return { to: `#${TASK_ID}`, label: 'Bổ sung hồ sơ' };
    case 'DOCUMENTS_REJECTED':
      return { to: `#${TASK_ID}`, label: 'Lập hồ sơ mới' };
    case 'AWAITING_PLAN':
      return { to: `#${TASK_ID}`, label: 'Chọn gói' };
    case 'AWAITING_PAYMENT':
      return { to: onboardingPaths.payment(registrationId), label: 'Thanh toán kỳ đầu' };
    default:
      return null;
  }
}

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
  const onboarding = association?.activation?.onboarding;
  const task = onboarding ? onboardingTask(onboarding, registrationId) : null;
  // The activation runs on the server: follow it to its end without a manual reload.
  const activating = association?.activation?.tenantStatus === 'PROVISIONING';
  usePaymentAutoRefresh(registration.reload, {
    enabled: activating,
    busy: registration.status === 'loading',
  });
  // Someone who watched it finish is taken to the association as soon as IAM grants the role.
  const [followedActivation, setFollowedActivation] = useState(false);
  if (activating && !followedActivation) setFollowedActivation(true);
  const reloadAll = () => {
    registration.reload();
    legal.reload();
  };
  return (
    <div className="flex w-full flex-col gap-6">
      <PageHeader
        title={association?.legalName ?? 'Hiệp hội được cấp'}
        description="Hiệp hội do quản trị nền tảng tạo. Nộp hồ sơ pháp lý để nền tảng duyệt, sau đó chọn gói và thanh toán để hiệp hội hoạt động."
      />
      {onboarding ? (
        <OnboardingProgressPanel
          progress={onboarding}
          viewer="association"
          action={
            !task ? null : task.to.startsWith('#') ? (
              <a href={task.to} className={buttonClassName()}>
                {task.label}
              </a>
            ) : (
              <Link to={task.to} className={buttonClassName()}>
                {task.label}
              </Link>
            )
          }
        />
      ) : null}
      {association ? (
        <Panel
          title="Thông tin hiệp hội"
          actions={onboarding ? null : <StatusBadge {...associationProgress(association)} />}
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
      {registration.status === 'error' ? (
        <Alert tone="danger">{platformErrorMessage(registration.error)}</Alert>
      ) : !association ? (
        <LoadingBlock />
      ) : association.status !== 'ESTABLISHED' || !association.approvedTenantId ? (
        <Alert>
          Chỉ hiệp hội do quản trị nền tảng tạo mới được đăng ký gói. Liên hệ quản trị nền tảng.
        </Alert>
      ) : !association.activation ? (
        <Alert>Chưa tải được trạng thái kích hoạt. Vui lòng tải lại trước khi tiếp tục.</Alert>
      ) : association.activation.tenantStatus === 'ACTIVE' ? (
        <Panel title="Hiệp hội đang hoạt động">
          <p className="mb-3 text-body text-fg-secondary">
            Hiệp hội đã được kích hoạt. Quyền lợi sử dụng theo gói còn hiệu lực.
          </p>
          <ActivationCheck tenantId={association.approvedTenantId} autoCheck={followedActivation} />
        </Panel>
      ) : association.activation.tenantStatus === 'PROVISIONING' ? (
        <Panel title="Đang khởi tạo hiệp hội">
          <ActivationCheck tenantId={association.approvedTenantId} autoCheck />
        </Panel>
      ) : association.activation.tenantStatus !== 'PENDING' ? (
        <Alert tone="warning">
          Hiệp hội đang đóng hoặc đã đóng. Liên hệ quản trị nền tảng để mở lại.
        </Alert>
      ) : association.requestedPlanVersion?.planVersionId ? (
        <Panel title="Gói đã chọn">
          <PlanVersionPrice version={association.requestedPlanVersion} />
          <PlanDetailsButton
            planId={association.requestedPlanVersion.planId}
            planName={association.requestedPlanVersion.planName}
            planVersionId={association.requestedPlanVersion.planVersionId}
          />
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
        <div id={TASK_ID} className="scroll-mt-20">
          <LegalDossierPanel
            scope={scope}
            view={legal.data}
            reload={reloadAll}
            canWrite
            hideStanding={!!onboarding}
          />
        </div>
      ) : (
        <div id={TASK_ID} className="scroll-mt-20">
          <InitialPlanSelection registrationId={registrationId} />
        </div>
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
