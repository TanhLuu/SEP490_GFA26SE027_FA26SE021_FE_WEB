import { useCallback } from 'react';
import {
  ActionFeedbackAlert,
  billingPeriodLabel,
  platformApi,
  platformErrorMessage,
  useResourceAction,
  type PlanVersionDetail,
  type SubscriptionChangeResult,
} from '@/features/platform';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import { Alert, Button, ConfirmDialog, DetailList, ErrorBlock, LoadingBlock } from '@/shared/ui';
import { formatDate } from '@/shared/utils/formatDateTime';
import { formatVnd } from '@/shared/utils/formatMoney';

function Benefits({ configuration }: { configuration: PlanVersionDetail }) {
  return (
    <div className="flex flex-col gap-2 text-body text-fg-secondary">
      {configuration.features.length > 0 ? (
        <ul className="list-disc pl-5">
          {configuration.features.map((feature) => (
            <li key={feature.featureId}>{feature.name}</li>
          ))}
        </ul>
      ) : (
        <p>Quyền cơ bản của gói.</p>
      )}
      {configuration.quotas.length > 0 ? (
        <ul className="list-disc pl-5">
          {configuration.quotas.map((quota) => (
            <li key={quota.quotaId}>
              {quota.name}: {quota.limitValue.toLocaleString('vi-VN')} {quota.unit}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

export function SubscriptionRenewalDialog({
  tenantId,
  onCancel,
  onPurchased,
  onChangePlan,
}: {
  tenantId: string;
  onCancel: () => void;
  onPurchased: (result: SubscriptionChangeResult) => void;
  onChangePlan?: () => void;
}) {
  const load = useCallback(
    (signal: AbortSignal) => platformApi.renewalPreview(tenantId, signal),
    [tenantId],
  );
  const preview = useAsyncResource(load);
  const action = useResourceAction(preview.reload);
  async function confirm() {
    if (preview.status !== 'success') return;
    const quote = preview.data;
    await action.execute(
      (signal) =>
        platformApi.renewSubscription(
          tenantId,
          quote.renewalConfiguration.planVersionId,
          quote.subscriptionId,
          signal,
        ),
      {
        reloadOnSuccess: false,
        onSuccess: onPurchased,
        errors: {
          conflict:
            'Gói hoặc kỳ đăng ký đã thay đổi. Vui lòng kiểm tra lại giá và quyền lợi vừa được tải lại trước khi xác nhận.',
        },
      },
    );
  }
  return (
    <ConfirmDialog
      open
      title="Gia hạn gói đang sử dụng"
      confirmLabel="Xác nhận gia hạn"
      confirmVariant="primary"
      busy={action.pending}
      confirmDisabled={preview.status !== 'success'}
      onCancel={onCancel}
      onConfirm={() => void confirm()}
      description="Gia hạn cùng gói theo cấu hình đang bán. Nếu gói còn hạn, kỳ mới nối tiếp kỳ hiện tại; nếu đã hết hạn, kỳ mới bắt đầu khi đăng ký. Gói và hạn mức kỳ gia hạn chỉ áp dụng khi đã thanh toán và đến ngày bắt đầu kỳ mới. Lượt chưa dùng của tháng cũ không cộng sang tháng mới."
    >
      <ActionFeedbackAlert feedback={action.feedback} />
      {preview.status === 'loading' ? (
        <LoadingBlock rows={2} label="Đang tải thông tin gia hạn…" />
      ) : preview.status === 'error' ? (
        <>
          <ErrorBlock
            error={preview.error}
            message={platformErrorMessage(preview.error, {
              conflict:
                'Chưa thể gia hạn do kỳ đăng ký đang chờ xử lý hoặc trạng thái hiệp hội đã thay đổi.',
            })}
            onRetry={preview.reload}
          />
          {onChangePlan ? (
            <Button variant="outline" onClick={onChangePlan}>
              Chọn gói khác
            </Button>
          ) : null}
        </>
      ) : (
        <>
          <DetailList
            items={[
              { label: 'Gói gia hạn', value: preview.data.planName },
              {
                label: 'Chu kỳ',
                value: billingPeriodLabel(preview.data.renewalConfiguration.billingPeriod),
              },
              {
                label: 'Giá kỳ gia hạn',
                value: formatVnd(preview.data.renewalConfiguration.priceAmount),
              },
              ...(preview.data.priceChanged
                ? [
                    {
                      label: 'Giá kỳ trước',
                      value: formatVnd(preview.data.currentConfiguration.priceAmount),
                    },
                  ]
                : []),
              { label: 'Bắt đầu', value: formatDate(preview.data.startsAt) },
              { label: 'Hết hạn sau gia hạn', value: formatDate(preview.data.endsAt) },
            ]}
          />
          {preview.data.priceChanged || preview.data.benefitsChanged ? (
            <Alert tone="warning" title="Gói có thay đổi so với kỳ đã mua">
              {preview.data.priceChanged ? 'Giá gia hạn đã thay đổi. ' : ''}
              {preview.data.benefitsChanged ? 'Quyền lợi hoặc hạn mức gia hạn đã thay đổi. ' : ''}
              Bạn kiểm tra thông tin trước khi xác nhận. Kỳ đã mua giữ nguyên giá và quyền lợi.
            </Alert>
          ) : null}
          <div
            className={
              preview.data.benefitsChanged ? 'grid gap-4 sm:grid-cols-2' : 'flex flex-col gap-2'
            }
          >
            {preview.data.benefitsChanged ? (
              <section>
                <h3 className="mb-2 text-body font-medium text-fg">Quyền lợi kỳ trước</h3>
                <Benefits configuration={preview.data.currentConfiguration} />
              </section>
            ) : null}
            <section>
              <h3 className="mb-2 text-body font-medium text-fg">Quyền lợi kỳ gia hạn</h3>
              <Benefits configuration={preview.data.renewalConfiguration} />
            </section>
          </div>
        </>
      )}
    </ConfirmDialog>
  );
}
