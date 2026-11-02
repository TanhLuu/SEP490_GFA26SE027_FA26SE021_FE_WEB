import { withFormSections } from '@/shared/ui/formSections';
import { useState, type ReactNode } from 'react';
import { apiRequest, billingPath } from '@/core/api';
import { paymentConfigurationError } from '../model/paymentConfigurationError';
import { normalizeError, type AppError } from '@/core/errors';
import { useSubmitAction } from '@/shared/hooks/useSubmitAction';
import {
  Alert,
  Button,
  ConfirmDialog,
  FormDialog,
  LoadingBlock,
  Panel,
  StatusBadge,
} from '@/shared/ui';
import { DataForm, Facts, type FormField } from '@/shared/ui/ManagementControls';
import { useManagedResource } from '@/shared/hooks/useManagedResource';
import '../styles/associationPaymentDialog.css';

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
interface ReceivingConfiguration {
  tenantPaymentConfigurationId: string;
  merchantId: string;
  status: 'ACTIVE' | 'INACTIVE';
  isDefault: boolean;
}
type WebhookStatus = 'REGISTERED' | 'NOT_CONFIGURED' | 'URL_INVALID' | 'REJECTED' | 'UNAVAILABLE';
// NOT_CONFIGURED shows nothing: without a configured webhook URL, Billing simply does not register one.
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
      'URL webhook cấu hình trên máy chủ không phải địa chỉ HTTPS công khai. Liên hệ quản trị hệ thống.',
  },
  REJECTED: {
    tone: 'danger',
    message:
      'PayOS từ chối đăng ký webhook. Kiểm tra Client ID, API Key và URL webhook có truy cập được từ internet, rồi lưu lại tài khoản để đăng ký lại.',
  },
  UNAVAILABLE: {
    tone: 'warning',
    message: 'Chưa liên lạc được PayOS để đăng ký webhook. Lưu lại tài khoản để đăng ký lại.',
  },
};
export interface MerchantChannel {
  paymentChannelId: string;
  providerCode: string;
  displayName: string;
  status?: 'ACTIVE' | 'INACTIVE';
}
export function MerchantConfigurationCard(props: {
  channel: MerchantChannel;
  tenantId?: string;
  onReload?: () => void;
  showReload?: boolean;
  channelAction?: ReactNode;
}) {
  if (props.channel.providerCode !== 'PAYOS') return null;
  return <PayOsMerchantConfigurationCard {...props} />;
}
function PayOsMerchantConfigurationCard({
  channel,
  tenantId,
  onReload,
  showReload = true,
  channelAction,
}: {
  channel: MerchantChannel;
  tenantId?: string;
  onReload?: () => void;
  showReload?: boolean;
  channelAction?: ReactNode;
}) {
  const query = tenantId
    ? { tenantId, iamScopeType: 'TENANT', iamScopeId: tenantId }
    : { iamScopeType: 'PLATFORM' };
  const path = billingPath(
    `${tenantId ? '/api/billing' : '/api/admin/billing'}/payment-channels/${encodeURIComponent(channel.paymentChannelId)}/merchant`,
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
    // Always re-read, including when activation succeeded but choosing the default failed.
    // Never infer that receiving is enabled from only the first operation's response.
    if (result.status !== 'skipped') resource.reload();
    return result.status === 'success';
  }
  const saved = resource.data?.tenantConfiguration;
  const receiving = resource.data?.receivingConfiguration;
  const selected =
    saved && receiving?.tenantPaymentConfigurationId === saved.tenantPaymentConfigurationId;
  const writable = resource.writable && !receivingAction.pending;
  const stateLabel = tenantId
    ? resource.error
      ? 'Chưa xác định'
      : !resource.data
        ? 'Đang tải'
        : receiving
          ? 'Đang nhận thanh toán'
          : resource.data.credentialConfigured
            ? 'Chưa bật nhận thanh toán'
            : 'Chưa cấu hình'
    : channel.status === 'ACTIVE'
      ? 'Đang hoạt động'
      : 'Tạm dừng';
  // Billing registers the webhook after each save; shown for that saved version only.
  const [webhook, setWebhook] = useState<{ version: string | null; status: WebhookStatus }>();
  const webhookNotice =
    webhook && webhook.version === resource.data?.version
      ? WEBHOOK_FEEDBACK[webhook.status]
      : undefined;
  const keys = ['apiKey', 'checksumKey'];
  const fields: FormField[] = [
    {
      key: 'merchantId',
      label: 'Client ID',
      required: true,
      max: 100,
      hint: 'Mã tài khoản do PayOS cấp; tài khoản ngân hàng liên kết được quản lý tại PayOS.',
    },
    ...[
      { key: 'apiKey', label: 'API Key', max: 256 },
      { key: 'checksumKey', label: 'Checksum Key', max: 256 },
    ].map((field): FormField => ({
      ...field,
      kind: 'password',
      passwordToggle: true,
      hint: 'Để trống khi sửa để giữ khóa đã lưu. Đổi tài khoản cần nhập đủ khóa mới.',
    })),
  ];
  return (
    <Panel
      className={!tenantId ? 'sa-platform-payment-channel-card' : undefined}
      title={channel.displayName || 'PayOS (VietQR)'}
      description={
        tenantId
          ? 'Tài khoản nhận tiền của hiệp hội.'
          : 'Nhận phí gói nền tảng từ hiệp hội qua VietQR.'
      }
      actions={
        <>
          <StatusBadge
            label={!tenantId && channel.status === 'ACTIVE' ? 'Đang nhận thanh toán' : stateLabel}
            tone={
              !resource.error && (tenantId ? !!receiving : channel.status === 'ACTIVE')
                ? 'success'
                : 'neutral'
            }
          />
          {showReload ? (
            <Button
              variant="outline"
              disabled={resource.busy || receivingAction.pending}
              loading={resource.status === 'loading'}
              onClick={() => {
                setReceivingError(undefined);
                setReceivingNotice('');
                resource.reload();
                onReload?.();
              }}
            >
              Tải lại
            </Button>
          ) : null}
        </>
      }
    >
      {resource.status === 'loading' && !resource.data ? <LoadingBlock rows={2} /> : null}
      {resource.error ? (
        <Alert tone="danger">{paymentConfigurationError(resource.error)}</Alert>
      ) : null}
      {resource.notice ? <Alert tone="success">{resource.notice}</Alert> : null}
      {receivingError && !receivingDialog ? (
        <Alert tone="danger">{paymentConfigurationError(receivingError)}</Alert>
      ) : null}
      {receivingNotice ? <Alert tone="success">{receivingNotice}</Alert> : null}
      {resource.data ? (
        <>
          <Facts
            values={{
              'Client ID': resource.data.merchantId || 'Chưa cấu hình',
              'Khóa kết nối': resource.data.credentialConfigured
                ? 'Đã lưu bảo mật'
                : 'Chưa thiết lập',
            }}
          />
          {resource.data.sharedWithOtherUnits ? (
            <div className={!tenantId ? 'sa-platform-payment-channel-warning' : undefined}>
              <Alert tone="warning">
                Kênh PayOS này đang được nhiều đơn vị sử dụng. Tiền về tài khoản ngân hàng gắn với
                kênh; người giữ bộ khóa PayOS có thể truy cập giao dịch trên kênh đó. Hóa đơn và
                quyền xem trong BizConnect vẫn tách theo đơn vị.
              </Alert>
            </div>
          ) : null}
          {tenantId && receiving && !selected ? (
            <Alert tone="warning">
              Đang nhận tiền vào Client ID {receiving.merchantId}.{' '}
              {resource.data.credentialConfigured
                ? 'Tài khoản đã lưu ở trên chưa được chọn để nhận thanh toán mới.'
                : 'Thiết lập tài khoản ở trên để thay đổi tài khoản nhận tiền.'}
            </Alert>
          ) : null}
          <div className="sa-platform-payment-channel-actions flex flex-wrap items-center gap-3">
            <Button
              variant="primary"
              disabled={!writable}
              onClick={() => setDraft(resource.data ?? undefined)}
            >
              {resource.data.credentialConfigured ? 'Chỉnh sửa tài khoản' : 'Thiết lập tài khoản'}
            </Button>
            {channelAction}
            {tenantId && saved && resource.data.credentialConfigured && !selected ? (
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
            {tenantId && receiving ? (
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
          <ConfirmDialog
            open={!!receivingDialog}
            title={receivingDialog === 'disable' ? 'Ngừng nhận thanh toán' : 'Bật nhận thanh toán'}
            description={
              receivingDialog === 'disable'
                ? 'Ngừng tạo thanh toán mới vào tài khoản đang nhận tiền? Các giao dịch đã tạo vẫn được ghi nhận.'
                : 'Dùng tài khoản PayOS đã lưu để nhận phí gói hội viên và sự kiện mới? Các giao dịch đã tạo giữ nguyên tài khoản cũ.'
            }
            confirmLabel={
              receivingDialog === 'disable' ? 'Ngừng nhận thanh toán' : 'Bật nhận thanh toán'
            }
            confirmDisabled={!writable || !(receivingDialog === 'disable' ? receiving : saved)}
            busy={receivingAction.pending}
            onCancel={() => setReceivingDialog(undefined)}
            onConfirm={() => {
              const configuration = receivingDialog === 'disable' ? receiving : saved;
              if (configuration)
                void setReceiving(configuration, receivingDialog === 'enable').then((ok) => {
                  if (ok) setReceivingDialog(undefined);
                });
            }}
          >
            {receivingError ? (
              <Alert tone="danger">{paymentConfigurationError(receivingError)}</Alert>
            ) : null}
          </ConfirmDialog>
          {draft ? (
            <FormDialog
              open
              className={tenantId ? 'association-payment-config-dialog' : undefined}
              title={
                draft.credentialConfigured
                  ? 'Chỉnh sửa tài khoản PayOS'
                  : 'Thiết lập tài khoản PayOS'
              }
              busy={resource.busy}
              onClose={() => setDraft(undefined)}
            >
              {resource.mutationError ? (
                <Alert tone="danger">{paymentConfigurationError(resource.mutationError)}</Alert>
              ) : null}
              <DataForm
                fields={withFormSections(fields, {
                  merchantId: 'Tài khoản nhận thanh toán',
                  apiKey: 'Khóa kết nối PayOS',
                })}
                initial={{ merchantId: draft.merchantId ?? '' }}
                busy={!resource.writable}
                onCancel={() => setDraft(undefined)}
                preservePasswordsOnFailure
                label="Lưu cấu hình tài khoản"
                validate={(values) => {
                  if (
                    (!draft.credentialConfigured || values.merchantId !== draft.merchantId) &&
                    keys.some((key) => !values[key])
                  )
                    return 'Nhập đủ khóa kết nối cho tài khoản nhận tiền mới.';
                  return undefined;
                }}
                onSave={async (values) => {
                  const result = await resource.mutate(
                    path,
                    { method: 'PUT', query, body: { ...values, expectedVersion: draft.version } },
                    'Đã lưu tài khoản nhận tiền.',
                  );
                  if (result.status === 'success') {
                    const saved = result.value as MerchantConfiguration | undefined;
                    setWebhook(
                      saved?.webhookStatus
                        ? { version: saved.version, status: saved.webhookStatus }
                        : undefined,
                    );
                    setDraft(undefined);
                    onReload?.();
                    return true;
                  }
                  return false;
                }}
              />
            </FormDialog>
          ) : null}
          {webhookNotice ? <Alert tone={webhookNotice.tone}>{webhookNotice.message}</Alert> : null}
          <div className={!tenantId ? 'sa-platform-payment-channel-note' : undefined}>
            <Alert>
              Khóa kết nối được mã hóa và không hiển thị lại. Lưu tài khoản không tự bật nhận thanh
              toán.
            </Alert>
          </div>
        </>
      ) : null}
    </Panel>
  );
}
