import { useCallback, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import { useSubmitAction } from '@/shared/hooks/useSubmitAction';
import { Alert, Button, LoadingBlock, PageHeader, Panel } from '@/shared/ui';
import { DataForm } from '@/shared/ui/ManagementControls';
import { platformApi, platformErrorMessage } from '@/features/platform';
import { formatMoney } from '@/shared/utils/formatMoney';
import { onboardingPaths } from '../onboardingPaths';

export function ManagedAssociationPage() {
  const { registrationId = '' } = useParams();
  const navigate = useNavigate();
  const [error, setError] = useState('');
  const loader = useCallback(
    (signal: AbortSignal) => platformApi.getMyRegistration(registrationId, signal),
    [registrationId],
  );
  const registration = useAsyncResource(loader);
  const plans = useAsyncResource(platformApi.listPlans);
  const { run, pending } = useSubmitAction((signal, planVersionId: string) =>
    platformApi.selectInitialPlan(registrationId, planVersionId, signal),
  );
  const association = registration.data;
  return (
    <div className="space-y-5">
      <PageHeader
        title={association?.legalName ?? 'Hiệp hội được cấp'}
        description="Hiệp hội do Super Admin tạo. Chọn gói và thanh toán để được hoạt động với các quyền lợi của gói."
      />
      {registration.status === 'error' ? (
        <Alert tone="danger">{platformErrorMessage(registration.error)}</Alert>
      ) : !association ? (
        <LoadingBlock />
      ) : association.status !== 'APPROVED' || !association.approvedTenantId ? (
        <Alert>
          Chỉ hiệp hội đã được Super Admin tạo mới được đăng ký gói. Liên hệ quản trị nền tảng.
        </Alert>
      ) : association.requestedPlanVersion?.planVersionId ? (
        <Panel title="Gói đã chọn">
          <Alert>
            Gói đã được ghi nhận. Thanh toán chỉ được xác nhận từ Billing; quay lại từ trang thanh
            toán không tự kích hoạt hiệp hội.
          </Alert>
          <Link
            className="mt-3 block text-primary underline"
            to={onboardingPaths.payment(registrationId)}
          >
            Hóa đơn và thanh toán kỳ đầu
          </Link>
        </Panel>
      ) : (
        <Panel title="Đăng ký gói đầu tiên">
          {error ? <Alert tone="danger">{error}</Alert> : null}
          {plans.status === 'error' ? (
            <Alert tone="danger">{platformErrorMessage(plans.error)}</Alert>
          ) : !plans.data ? (
            <LoadingBlock />
          ) : !plans.data.some((p) => p.versions.length) ? (
            <Alert>Chưa có gói đang mở đăng ký.</Alert>
          ) : (
            <>
              <Link className="mb-3 block text-primary underline" to={onboardingPaths.plans}>
                Xem tính năng và hạn mức các gói
              </Link>
              <DataForm
                label="Đăng ký gói"
                busy={pending}
                fields={[
                  {
                    key: 'planVersionId',
                    label: 'Gói dịch vụ',
                    required: true,
                    options: Object.fromEntries(
                      plans.data.flatMap((p) =>
                        p.versions.map((v) => [
                          v.planVersionId,
                          `${p.name} — ${formatMoney(v.priceAmount)} (${v.billingPeriod})`,
                        ]),
                      ),
                    ),
                  },
                ]}
                onSave={async (values) => {
                  setError('');
                  const result = await run(String(values.planVersionId));
                  if (result.status === 'success') {
                    await navigate(onboardingPaths.payment(registrationId));
                    return true;
                  }
                  if (result.status === 'error') setError(platformErrorMessage(result.error));
                  return false;
                }}
              />
            </>
          )}
        </Panel>
      )}
      <Button variant="outline" onClick={() => void registration.reload()}>
        Tải lại
      </Button>
    </div>
  );
}
