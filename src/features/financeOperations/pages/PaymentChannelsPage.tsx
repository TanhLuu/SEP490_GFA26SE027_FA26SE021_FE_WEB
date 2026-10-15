import { paymentConfigurationError } from '@/features/payment/model/paymentConfigurationError';
import { MerchantConfigurationCard } from '@/features/payment/components/MerchantConfigurationCard';
import { apiRequest, billingPath } from '@/core/api';
import { useAuth } from '@/core/auth';
import { Icon, PageHeader, Panel } from '@/shared/ui';
import { useManagedResource } from '@/shared/hooks/useManagedResource';
import { ConfirmOperation, ResourceStatus } from '@/shared/ui/ManagementControls';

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
    <div className="flex flex-col gap-5 w-full max-w-4xl">
      <PageHeader
        title="Kênh thanh toán"
        description="Cấu hình cổng PayOS để nhận thanh toán phí gói nền tảng từ các Hiệp hội qua VietQR."
      />

      <ResourceStatus {...resource} errorMessage={paymentConfigurationError} />

      {payOsChannels.map((channel) => {
        const isActive = channel.status === 'ACTIVE';

        return (
          <div
            key={channel.paymentChannelId}
            className="rounded-xl border border-border bg-surface p-6 shadow-xs space-y-5"
          >
            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-4 border-b border-border">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <Icon name="payments" className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-fg">
                    {channel.displayName || 'Cổng thanh toán PayOS (VietQR)'}
                  </h2>
                  <p className="text-xs text-fg-muted">
                    Hỗ trợ quét mã VietQR tự động gạch nợ 24/7
                  </p>
                </div>
              </div>

              {/* Status Pill & Switch */}
              <div className="flex items-center gap-3">
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${
                    isActive
                      ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                      : 'bg-amber-50 text-amber-700 border border-amber-200'
                  }`}
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      isActive ? 'bg-emerald-500' : 'bg-amber-500'
                    }`}
                  />
                  <span>{isActive ? 'Đang hoạt động' : 'Tạm dừng'}</span>
                </span>

                <ConfirmOperation
                  title={isActive ? 'Tạm dừng' : 'Kích hoạt'}
                  description={
                    isActive
                      ? 'Tạm dừng nhận thanh toán mới qua kênh này?'
                      : 'Kích hoạt kênh này để bắt đầu nhận thanh toán?'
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
              </div>
            </div>

            {/* Merchant Config */}
            <MerchantConfigurationCard key={channel.paymentChannelId} channel={channel} />
          </div>
        );
      })}

      {payOsChannels.length === 0 && !resource.busy && !resource.error && (
        <Panel>
          <div className="p-8 text-center text-fg-muted">
            <p className="font-medium text-fg">Chưa có kênh thanh toán PayOS nào.</p>
          </div>
        </Panel>
      )}
    </div>
  );
}
