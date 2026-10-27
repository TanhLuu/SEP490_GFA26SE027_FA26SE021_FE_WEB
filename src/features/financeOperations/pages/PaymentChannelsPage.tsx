import { ManagementWorkspace } from '@/shared/ui/ManagementWorkspace';
import { paymentConfigurationError } from '@/features/payment/model/paymentConfigurationError';
import { MerchantConfigurationCard } from '@/features/payment/components/MerchantConfigurationCard';
import { apiRequest, billingPath } from '@/core/api';
import { useAuth } from '@/core/auth';
import { Alert, Button, ErrorBlock, LoadingBlock, PageHeader, Panel } from '@/shared/ui';
import { useManagedResource } from '@/shared/hooks/useManagedResource';
import { ConfirmOperation } from '@/shared/ui/ManagementControls';
import '../styles/adminPaymentChannels.css';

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
    <div className="sa-payment-channels">
      <ManagementWorkspace
        category=""
        icon="payments"
        header={
          <>
            <PageHeader
              title="Kênh thanh toán"
              description="Cấu hình cổng PayOS để nhận thanh toán phí gói nền tảng từ các Hiệp hội qua VietQR."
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
            <div key={channel.paymentChannelId} className="sa-payment-channel">
              <MerchantConfigurationCard
                channel={channel}
                onReload={resource.reload}
                channelAction={
                  <ConfirmOperation
                    title={isActive ? 'Tạm dừng' : 'Kích hoạt'}
                    description={
                      isActive
                        ? `Tạm dừng nhận thanh toán mới qua kênh ${channel.displayName || 'PayOS (VietQR)'}?`
                        : `Kích hoạt kênh ${channel.displayName || 'PayOS (VietQR)'} để bắt đầu nhận thanh toán?`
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
            </div>
          );
        })}
        {payOsChannels.length === 0 && !resource.busy && !resource.error && (
          <Panel>
            <div className="p-8 text-center text-fg-muted">
              <p className="font-medium text-fg">Chưa có kênh thanh toán PayOS nào.</p>
              <Button variant="outline" onClick={resource.reload}>
                Tải lại
              </Button>
            </div>
          </Panel>
        )}
      </ManagementWorkspace>
    </div>
  );
}
