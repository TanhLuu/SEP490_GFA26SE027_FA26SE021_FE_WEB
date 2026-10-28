import { useState } from 'react';
import { apiRequest, billingPath } from '@/core/api';
import { getErrorMessage, normalizeError, type AppError } from '@/core/errors';
import { useSubmitAction } from '@/shared/hooks/useSubmitAction';
import { useManagedResource } from '@/shared/hooks/useManagedResource';
import { Alert, Button, FormDialog, LoadingBlock, Panel, StatusBadge } from '@/shared/ui';
import { DataForm, type FormField } from '@/shared/ui/ManagementControls';

interface ReceivingConfiguration {
  tenantPaymentConfigurationId: string;
  merchantId: string;
  status: 'ACTIVE' | 'INACTIVE';
  isDefault: boolean;
}

interface MerchantConfiguration {
  merchantId: string | null;
  credentialConfigured: boolean;
  version: string | null;
  tenantPaymentConfigurationId: string | null;
  updatedAt: string | null;
  webhookStatus?: WebhookStatus | null;
  sharedWithOtherUnits?: boolean;
  tenantConfiguration?: ReceivingConfiguration | null;
  receivingConfiguration?: ReceivingConfiguration | null;
}

type WebhookStatus = 'REGISTERED' | 'NOT_CONFIGURED' | 'URL_INVALID' | 'REJECTED' | 'UNAVAILABLE';

export interface MerchantChannel {
  paymentChannelId: string;
  providerCode: string;
  displayName: string;
  status?: 'ACTIVE' | 'INACTIVE';
}

const WEBHOOK_FEEDBACK: Partial<
  Record<WebhookStatus, { tone: 'success' | 'warning' | 'danger'; message: string }>
> = {
  REGISTERED: {
    tone: 'success',
    message: 'Đã đăng ký webhook với PayOS. Thanh toán sẽ được xác nhận tự động.',
  },
  URL_INVALID: {
    tone: 'danger',
    message:
      'URL webhook trên máy chủ chưa phải địa chỉ HTTPS công khai. Vui lòng liên hệ quản trị hệ thống.',
  },
  REJECTED: {
    tone: 'danger',
    message:
      'PayOS từ chối đăng ký webhook. Kiểm tra lại thông tin tài khoản và lưu cấu hình để đăng ký lại.',
  },
  UNAVAILABLE: {
    tone: 'warning',
    message: 'Chưa liên lạc được PayOS để đăng ký webhook. Lưu lại tài khoản để thử đăng ký lại.',
  },
};

const CONFIGURATION_ERRORS: Record<string, string> = {
  TENANT_ON_HOLD: 'Hiệp hội đang tạm dừng hoạt động, chưa thể tạo thanh toán mới.',
  PAYMENT_ACTIVITY_UNAVAILABLE: 'Chưa kiểm tra được trạng thái hoạt động. Vui lòng thử lại sau.',
  PAYOS_ENDPOINT_INVALID:
    'Địa chỉ API PayOS trên máy chủ chưa hợp lệ. Vui lòng liên hệ quản trị hệ thống.',
  MERCHANT_CONFIGURATION_CHANGED:
    'Cấu hình vừa được cập nhật. Tải lại trang trước khi tiếp tục chỉnh sửa.',
  MERCHANT_ENCRYPTION_UNAVAILABLE:
    'Máy chủ chưa có khóa mã hóa hợp lệ. Vui lòng liên hệ quản trị hệ thống.',
  MERCHANT_CREDENTIAL_REQUIRED: 'Vui lòng nhập đủ khóa kết nối cho tài khoản nhận tiền.',
  INVALID_MERCHANT_ID: 'Vui lòng kiểm tra Client ID do PayOS cấp.',
  MERCHANT_PROVIDER_FIELDS_INVALID: 'Thông tin khóa chưa đúng với kênh thanh toán đã chọn.',
};

function configurationError(error: AppError): string {
  return (error.code ? CONFIGURATION_ERRORS[error.code] : undefined) ?? getErrorMessage(error);
}

export function MerchantConfigurationCard({
  channel,
  tenantId,
  onReload,
}: {
  channel: MerchantChannel;
  tenantId: string;
  onReload?: () => void;
}) {
  const query = { tenantId, iamScopeType: 'TENANT', iamScopeId: tenantId };
  const path = billingPath(
    `/api/billing/payment-channels/${encodeURIComponent(channel.paymentChannelId)}/merchant`,
  );
  const resource = useManagedResource((signal) =>
    apiRequest<MerchantConfiguration>(path, { authenticated: true, query, signal }),
  );
  const [draft, setDraft] = useState<MerchantConfiguration>();
  const [receivingError, setReceivingError] = useState<AppError>();
  const [receivingNotice, setReceivingNotice] = useState('');
  const [receivingDialog, setReceivingDialog] = useState<'enable' | 'disable'>();
  const receivingAction = useSubmitAction(
    async (signal, configuration: ReceivingConfiguration, enable: boolean) => {
      const base = billingPath(
        `/api/billing/tenant-payment-configurations/${encodeURIComponent(configuration.tenantPaymentConfigurationId)}`,
      );
      const post = (operation: string) =>
        apiRequest(base + '/' + operation, {
          authenticated: true,
          method: 'POST',
          query,
          body: {},
          signal,
          replayOnUnauthorized: false,
        });
      if (!enable) return post('deactivate');
      if (configuration.status !== 'ACTIVE') await post('activate');
      return post('default');
    },
  );

  async function setReceiving(configuration: ReceivingConfiguration, enable: boolean) {
    if (!resource.writable || receivingAction.pending) return false;
    setReceivingError(undefined);
    setReceivingNotice('');
    const result = await receivingAction.run(configuration, enable);
    if (result.status === 'error') setReceivingError(normalizeError(result.error));
    if (result.status === 'success')
      setReceivingNotice(
        enable ? 'Đã bật nhận thanh toán vào tài khoản đã chọn.' : 'Đã ngừng nhận thanh toán mới.',
      );
    if (result.status !== 'skipped') resource.reload();
    return result.status === 'success';
  }

  const saved = resource.data?.tenantConfiguration;
  const receiving = resource.data?.receivingConfiguration;
  const selected =
    saved && receiving?.tenantPaymentConfigurationId === saved.tenantPaymentConfigurationId;
  const writable = resource.writable && !receivingAction.pending;
  const stateLabel = resource.error
    ? 'Chưa xác định'
    : !resource.data
      ? 'Đang tải'
      : receiving
        ? 'Đang nhận thanh toán'
        : resource.data.credentialConfigured
          ? 'Chưa bật nhận thanh toán'
          : 'Chưa cấu hình';
  const [webhook, setWebhook] = useState<{ version: string | null; status: WebhookStatus }>();
  const webhookNotice =
    webhook && webhook.version === resource.data?.version
      ? WEBHOOK_FEEDBACK[webhook.status]
      : undefined;
  const fields: FormField[] = [
    {
      key: 'merchantId',
      label: 'Client ID',
      required: true,
      max: 100,
      hint: 'Mã tài khoản do PayOS cấp; tài khoản ngân hàng liên kết được quản lý tại PayOS.',
    },
    {
      key: 'apiKey',
      label: 'API Key',
      kind: 'password',
      passwordToggle: true,
      max: 256,
      hint: 'Để trống khi sửa để giữ khóa đã lưu. Đổi tài khoản cần nhập khóa mới.',
    },
    {
      key: 'checksumKey',
      label: 'Checksum Key',
      kind: 'password',
      passwordToggle: true,
      max: 256,
      hint: 'Để trống khi sửa để giữ khóa đã lưu. Đổi tài khoản cần nhập khóa mới.',
    },
  ];

  if (channel.providerCode !== 'PAYOS') return null;

  return (
    <Panel
      title={channel.displayName || 'PayOS (VietQR)'}
      description="Nhận phí gói hội viên và sự kiện qua VietQR."
      actions={
        <>
          <StatusBadge
            label={stateLabel}
            tone={!resource.error && !!receiving ? 'success' : 'neutral'}
          />
          <Button
            variant="outline"
            disabled={resource.busy || receivingAction.pending}
            onClick={() => {
              setReceivingError(undefined);
              setReceivingNotice('');
              resource.reload();
              onReload?.();
            }}
          >
            Tải lại
          </Button>
        </>
      }
    >
      {resource.status === 'loading' && !resource.data ? <LoadingBlock rows={2} /> : null}
      {resource.error ? <Alert tone="danger">{configurationError(resource.error)}</Alert> : null}
      {resource.notice ? <Alert tone="success">{resource.notice}</Alert> : null}
      {receivingError && !receivingDialog ? (
        <Alert tone="danger">{configurationError(receivingError)}</Alert>
      ) : null}
      {receivingNotice ? <Alert tone="success">{receivingNotice}</Alert> : null}
      {resource.data ? (
        <>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <p className="text-body text-fg-muted">Client ID</p>
              <p className="mt-1 break-all text-body-lg text-fg">
                {resource.data.merchantId || 'Chưa cấu hình'}
              </p>
            </div>
            <div>
              <p className="text-body text-fg-muted">Khóa kết nối</p>
              <p className="mt-1 text-body-lg text-fg">
                {resource.data.credentialConfigured ? 'Đã lưu bảo mật' : 'Chưa thiết lập'}
              </p>
            </div>
          </div>
          {resource.data.sharedWithOtherUnits ? (
            <Alert tone="warning">
              Kênh PayOS này đang được nhiều đơn vị sử dụng. Tiền sẽ về tài khoản ngân hàng liên kết
              với kênh; quyền xem hóa đơn trong BizConnect vẫn tách theo hiệp hội.
            </Alert>
          ) : null}
          {receiving && !selected ? (
            <Alert tone="warning">
              Hiện đang nhận tiền bằng Client ID {receiving.merchantId}. Tài khoản đang lưu chưa
              được chọn cho các khoản thanh toán mới.
            </Alert>
          ) : null}
          <div className="flex flex-wrap items-center gap-3">
            <Button
              variant="primary"
              disabled={!writable}
              onClick={() => setDraft(resource.data ?? undefined)}
            >
              {resource.data.credentialConfigured ? 'Chỉnh sửa tài khoản' : 'Thiết lập tài khoản'}
            </Button>
            {saved && resource.data.credentialConfigured && !selected ? (
              <Button
                variant="outline"
                disabled={!writable}
                onClick={() => {
                  setReceivingError(undefined);
                  setReceivingDialog('enable');
                }}
              >
                {receiving ? 'Chuyển sang tài khoản này' : 'Bật nhận thanh toán'}
              </Button>
            ) : null}
            {receiving ? (
              <Button
                variant="outline"
                disabled={!writable}
                onClick={() => {
                  setReceivingError(undefined);
                  setReceivingDialog('disable');
                }}
              >
                Ngừng nhận thanh toán
              </Button>
            ) : null}
          </div>
          <FormDialog
            open={!!receivingDialog}
            title={receivingDialog === 'disable' ? 'Ngừng nhận thanh toán' : 'Bật nhận thanh toán'}
            description={
              receivingDialog === 'disable'
                ? 'Ngừng tạo khoản thanh toán mới vào tài khoản đang nhận tiền? Các giao dịch đã tạo vẫn được ghi nhận.'
                : 'Dùng tài khoản PayOS đã lưu để nhận phí gói hội viên và sự kiện mới? Các giao dịch đã tạo giữ nguyên tài khoản cũ.'
            }
            busy={receivingAction.pending}
            onClose={() => setReceivingDialog(undefined)}
          >
            <div className="space-y-4">
              {receivingError ? (
                <Alert tone="danger">{configurationError(receivingError)}</Alert>
              ) : null}
              <div className="flex flex-wrap justify-end gap-2 border-t border-border pt-4">
                <Button
                  variant="outline"
                  disabled={receivingAction.pending}
                  onClick={() => setReceivingDialog(undefined)}
                >
                  Quay lại
                </Button>
                <Button
                  variant={receivingDialog === 'disable' ? 'danger' : 'primary'}
                  disabled={!writable || !(receivingDialog === 'disable' ? receiving : saved)}
                  loading={receivingAction.pending}
                  onClick={() => {
                    const configuration = receivingDialog === 'disable' ? receiving : saved;
                    if (configuration)
                      void setReceiving(configuration, receivingDialog === 'enable').then((ok) => {
                        if (ok) setReceivingDialog(undefined);
                      });
                  }}
                >
                  {receivingDialog === 'disable' ? 'Ngừng nhận tiền' : 'Bật nhận tiền'}
                </Button>
              </div>
            </div>
          </FormDialog>
          <FormDialog
            open={!!draft}
            title={
              draft?.credentialConfigured
                ? 'Chỉnh sửa tài khoản PayOS'
                : 'Thiết lập tài khoản PayOS'
            }
            description="Nhập thông tin kết nối do PayOS cấp để cấu hình tài khoản nhận thanh toán."
            busy={resource.busy}
            onClose={() => setDraft(undefined)}
          >
            {resource.mutationError ? (
              <Alert tone="danger">{configurationError(resource.mutationError)}</Alert>
            ) : null}
            {draft ? (
              <DataForm
                fields={fields}
                initial={{ merchantId: draft.merchantId ?? '' }}
                busy={!resource.writable}
                preservePasswordsOnFailure
                label="Lưu cấu hình tài khoản"
                validate={(values) => {
                  if (
                    (!draft.credentialConfigured || values.merchantId !== draft.merchantId) &&
                    (!values.apiKey || !values.checksumKey)
                  )
                    return 'Nhập đủ API Key và Checksum Key khi thiết lập hoặc đổi tài khoản.';
                  return undefined;
                }}
                onSave={async (values) => {
                  const result = await resource.mutate(
                    path,
                    {
                      method: 'PUT',
                      query,
                      body: { ...values, expectedVersion: draft.version },
                    },
                    'Đã lưu tài khoản nhận tiền.',
                  );
                  if (result.status === 'success') {
                    const savedConfiguration = result.value as MerchantConfiguration | undefined;
                    setWebhook(
                      savedConfiguration?.webhookStatus
                        ? {
                            version: savedConfiguration.version,
                            status: savedConfiguration.webhookStatus,
                          }
                        : undefined,
                    );
                    setDraft(undefined);
                    onReload?.();
                    return true;
                  }
                  return false;
                }}
              />
            ) : null}
          </FormDialog>
          {webhookNotice ? <Alert tone={webhookNotice.tone}>{webhookNotice.message}</Alert> : null}
          <Alert>
            Khóa kết nối được mã hóa và không hiển thị lại. Lưu tài khoản không tự bật nhận thanh
            toán.
          </Alert>
        </>
      ) : null}
    </Panel>
  );
}
