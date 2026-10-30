import { Alert, Button, LoadingBlock } from '@/shared/ui';
import type { usePlatformPaymentChannel } from '../model/usePlatformPaymentChannel';

export function PlatformPaymentChannelInfo({
  resource,
}: {
  resource: ReturnType<typeof usePlatformPaymentChannel>;
}) {
  if (resource.status === 'error')
    return (
      <Alert
        tone="warning"
        action={
          <Button variant="outline" onClick={resource.reload}>
            Tải lại kênh thanh toán
          </Button>
        }
      >
        Chưa tải được kênh thanh toán của nền tảng. Vui lòng thử lại.
      </Alert>
    );
  if (!resource.data) return <LoadingBlock rows={1} label="Đang tải kênh thanh toán…" />;
  if (!resource.data.available)
    return (
      <Alert
        tone="warning"
        action={
          <Button variant="outline" onClick={resource.reload}>
            Kiểm tra lại kênh
          </Button>
        }
      >
        Nền tảng chưa bật kênh nhận tiền. Liên hệ Super Admin để tiếp tục thanh toán gói.
      </Alert>
    );
  return (
    <p className="text-body text-fg-secondary">
      Kênh thanh toán: <strong>{resource.data.displayName || resource.data.providerCode}</strong>.
      Khoản tiền này trả cho BizConnect.
    </p>
  );
}
