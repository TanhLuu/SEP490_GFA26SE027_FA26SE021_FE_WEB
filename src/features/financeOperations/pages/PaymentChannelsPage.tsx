import { ManagementWorkspace } from '@/shared/ui/ManagementWorkspace';
import { paymentConfigurationError } from '@/features/payment/model/paymentConfigurationError';
import { MerchantConfigurationCard } from '@/features/payment/components/MerchantConfigurationCard';
import { apiRequest, billingPath } from '@/core/api';
import { useAuth } from '@/core/auth';
import { Alert, Button, ErrorBlock, LoadingBlock, PageHeader, Panel } from '@/shared/ui';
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
      category="Cấu hình nhận thanh toán"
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
      aside={
        <>
          <div className="rounded-2xl border border-slate-200/90 bg-gradient-to-r from-emerald-500/10 via-white to-white p-6 shadow-xs">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div className="space-y-1">
                <div className="inline-flex items-center gap-2 rounded-full border border-emerald-300 bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
                  <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
                  Cổng thanh toán tự động VietQR
                </div>
                <h2 className="text-lg font-bold text-slate-900">
                  Tích hợp PayOS cho Phí Nền tảng
                </h2>
                <p className="text-xs sm:text-sm text-slate-500 max-w-2xl">
                  Cung cấp mã QR thanh toán động VietQR Napas247 cho các Hiệp hội khi mua hoặc gia
                  hạn gói nền tảng. Khi thanh toán thành công, webhook PayOS tự động đối soát và
                  kích hoạt gói ngay lập tức.
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-mono text-slate-600">
                  Webhook: /api/billing/webhooks/payos
                </span>
              </div>
            </div>
          </div>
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
            }
          />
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
  );
}
