import { ReloadButton } from '@/shared/ui/ReloadButton';
import { ManagementWorkspace } from '@/shared/ui/ManagementWorkspace';
import { paymentConfigurationError } from '@/features/payment/model/paymentConfigurationError';
import { MerchantConfigurationCard } from '@/features/payment/components/MerchantConfigurationCard';
import { apiRequest, billingPath } from '@/core/api';
import { useAuth } from '@/core/auth';
import { Alert, ErrorBlock, LoadingBlock, PageHeader, Panel } from '@/shared/ui';
import { useManagedResource } from '@/shared/hooks/useManagedResource';
import { ConfirmOperation } from '@/shared/ui/ManagementControls';

interface PaymentChannel {
  paymentChannelId: string;
  displayName: string;
  providerCode: string;
  status: 'ACTIVE' | 'INACTIVE';
}

const path = billingPath('/api/admin/billing/payment-channels');
const query = { iamScopeType: 'PLATFORM' };

export function PaymentChannelsPage() {
  const { account } = useAuth();
  return <Channels key={account?.id} />;
}

function Channels() {
  const resource = useManagedResource((signal) =>
    apiRequest<PaymentChannel[]>(path, { authenticated: true, query, signal }),
  );

  const payOsChannels = (resource.data ?? []).filter((channel) => channel.providerCode === 'PAYOS');

  return (
    <ManagementWorkspace
      className="sa-payment-channels"
      category="Cấu hình nhận thanh toán"
      icon="payments"
      header={
        <>
          <PageHeader
            title="Kênh thanh toán"
            description="Thiết lập PayOS để nhận phí gói hội viên và sự kiện từ doanh nghiệp."
          />
        </>
      }
      feedback={
        <>
          {resource.error ? (
            <ErrorBlock
              error={resource.error}
              message={paymentConfigurationError(resource.error)}
              onRetry={resource.reload}
            />
          ) : null}
          {resource.status === 'loading' && !resource.data ? <LoadingBlock rows={2} /> : null}
          {resource.mutationError ? (
            <Alert tone="danger">{paymentConfigurationError(resource.mutationError)}</Alert>
          ) : null}
          {resource.notice ? <Alert tone="success">{resource.notice}</Alert> : null}
        </>
      }
    >
      {payOsChannels.map((channel) => {
        const isActive = channel.status === 'ACTIVE';

        return (
          <MerchantConfigurationCard
            key={channel.paymentChannelId}
            channel={channel}
            onReload={resource.reload}
            channelAction={
              <ConfirmOperation
                title={isActive ? 'Ngừng nhận thanh toán' : 'Bật nhận thanh toán'}
                description={
                  isActive
                    ? 'Ngừng nhận các khoản thanh toán mới qua kênh này?'
                    : 'Bật lại kênh để tiếp tục nhận thanh toán?'
                }
                disabled={!resource.writable}
                busy={resource.busy}
                onConfirm={async () =>
                  (
                    await resource.mutate(
                      `${path}/${encodeURIComponent(channel.paymentChannelId)}/${isActive ? 'deactivate' : 'activate'}`,
                      { method: 'POST', query },
                      'Đã cập nhật trạng thái kênh.',
                    )
                  ).status === 'success'
                }
              />
            }
          />
        );
      })}
      {payOsChannels.length === 0 && !resource.busy && !resource.error && (
        <Panel>
          <div className="p-8 text-center text-fg-muted">
            <p className="font-medium text-fg">Chưa có kênh thanh toán PayOS nào.</p>
            <ReloadButton
              variant="outline"
              onClick={resource.reload}
              refreshing={resource.status === 'loading'}
            >
              Tải lại
            </ReloadButton>
          </div>
        </Panel>
      )}
    </ManagementWorkspace>
  );
}
