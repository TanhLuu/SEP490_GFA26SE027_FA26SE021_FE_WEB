import { useAuth } from '@/core/auth';
import { Button, EmptyBlock, ErrorBlock, LoadingBlock, PageHeader, Panel } from '@/shared/ui';
import { useResource } from '@/shared/hooks/useResource';
import { BILLING_API, billingScope } from '../model/paymentExperience';
import {
  MerchantConfigurationCard,
  type MerchantChannel,
} from '../components/MerchantConfigurationCard';

export function ReceivingAccountPage() {
  const { accessContext } = useAuth();
  const tenantId = accessContext.status === 'resolved' ? (accessContext.scopeId ?? '') : '';
  const selector = { ...billingScope('TENANT', tenantId), tenantId };
  const channel = useResource<MerchantChannel[]>(
    tenantId ? `${BILLING_API}/payment-channels/available` : null,
    selector,
  );
  const channels = (channel.data ?? []).filter((item) => item.providerCode === 'PAYOS');

  return (
    <div className="w-full max-w-6xl space-y-5">
      <PageHeader
        title="Tài khoản nhận tiền"
        description="Cấu hình PayOS để nhận phí gói hội viên và sự kiện từ doanh nghiệp qua VietQR."
      />
      {accessContext.status !== 'resolved' || channel.loading ? <LoadingBlock rows={2} /> : null}
      {channel.error ? <ErrorBlock error={channel.error} onRetry={channel.reload} /> : null}
      {channels.map((item) => (
        <MerchantConfigurationCard
          key={`${tenantId}-${item.paymentChannelId}`}
          channel={item}
          tenantId={tenantId}
          onReload={channel.reload}
        />
      ))}
      {accessContext.status === 'resolved' &&
      !channel.loading &&
      !channel.error &&
      channel.data &&
      channels.length === 0 ? (
        <Panel title="Kênh thanh toán">
          <EmptyBlock
            icon="payments"
            title="Chưa có kênh PayOS khả dụng"
            description="Vui lòng liên hệ quản trị nền tảng để cấu hình kênh thanh toán cho hiệp hội."
            action={
              <Button variant="outline" onClick={channel.reload}>
                Tải lại
              </Button>
            }
          />
        </Panel>
      ) : null}
    </div>
  );
}
