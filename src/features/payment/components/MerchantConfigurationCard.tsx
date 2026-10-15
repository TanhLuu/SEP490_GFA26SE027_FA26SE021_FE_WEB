import { useState } from 'react';
import { apiRequest, billingPath } from '@/core/api';
import { paymentConfigurationError } from '../model/paymentConfigurationError';
import { Alert, Button } from '@/shared/ui';
import { normalizeError } from '@/core/errors';
import { useSubmitAction } from '@/shared/hooks/useSubmitAction';
import {
  DataForm,
  Facts,
  Panel,
  ResourceStatus,
  type FormField,
} from '@/shared/ui/ManagementControls';
import { useManagedResource } from '@/shared/hooks/useManagedResource';

interface MerchantConfiguration {
  merchantId: string | null;
  credentialConfigured: boolean;
  version: string | null;
  tenantPaymentConfigurationId: string | null;
  updatedAt: string | null;
  webhookStatus?: WebhookStatus | null;
}
interface MerchantConnectionTest {
  connected: boolean;
  credentialsVerified: boolean;
  checkedAt: string;
  webhookStatus?: WebhookStatus;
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
      'PayOS từ chối đăng ký webhook. Kiểm tra Client ID, API Key và URL webhook có truy cập được từ internet, rồi bấm Kiểm tra kết nối để thử lại.',
  },
  UNAVAILABLE: {
    tone: 'warning',
    message: 'Chưa liên lạc được PayOS để đăng ký webhook. Bấm Kiểm tra kết nối để thử lại.',
  },
};
export interface MerchantChannel {
  paymentChannelId: string;
  providerCode: string;
  displayName: string;
}
export function MerchantConfigurationCard(props: {
  channel: MerchantChannel;
  tenantId?: string;
  onSaved?: () => void;
}) {
  if (props.channel.providerCode !== 'PAYOS') return null;
  return <PayOsMerchantConfigurationCard {...props} />;
}
function PayOsMerchantConfigurationCard({
  channel,
  tenantId,
  onSaved,
}: {
  channel: MerchantChannel;
  tenantId?: string;
  onSaved?: () => void;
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
  const [testFeedback, setTestFeedback] = useState<{
    version: string | null;
    tone: 'success' | 'warning' | 'danger';
    message: string;
  }>();
  // Billing registers the webhook after each save and each connection test; shown for that saved version only.
  const [webhook, setWebhook] = useState<{ version: string | null; status: WebhookStatus }>();
  const connectionTest = useSubmitAction((signal, expectedVersion: string | null) =>
    apiRequest<MerchantConnectionTest>(`${path}/test`, {
      method: 'POST',
      authenticated: true,
      replayOnUnauthorized: false,
      signal,
      query,
      body: { expectedVersion },
    }),
  );
  async function testConnection() {
    const version = resource.data?.version;
    if (!resource.data?.credentialConfigured || !version || draft) return;
    setTestFeedback(undefined);
    const result = await connectionTest.run(version);
    if (result.status === 'success') {
      const verified = result.value.connected && result.value.credentialsVerified;
      setTestFeedback({
        version,
        tone: verified ? 'success' : 'warning',
        message: verified
          ? 'Kết nối và khóa đã được xác minh.'
          : 'Nhà cung cấp đã phản hồi. Chưa xác minh đầy đủ khóa và luồng thanh toán; cần thử một giao dịch để xác nhận.',
      });
      if (result.value.webhookStatus) setWebhook({ version, status: result.value.webhookStatus });
    } else if (result.status === 'error') {
      setTestFeedback({
        version,
        tone: 'danger',
        message: paymentConfigurationError(normalizeError(result.error)),
      });
    }
  }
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
    <Panel title="Tài khoản nhận tiền">
      <ResourceStatus {...resource} errorMessage={paymentConfigurationError} />
      {resource.data ? (
        <>
          <Facts
            values={{
              'Client ID': resource.data.merchantId,
              'Đã lưu khóa kết nối': resource.data.credentialConfigured,
            }}
          />
          <div className="flex flex-wrap items-center gap-3 pt-2">
            {!draft ? (
              <Button
                variant="primary"
                disabled={!resource.writable || connectionTest.pending}
                onClick={() => {
                  setTestFeedback(undefined);
                  setDraft(resource.data ?? undefined);
                }}
              >
                {resource.data.credentialConfigured ? 'Chỉnh sửa tài khoản' : 'Thiết lập tài khoản'}
              </Button>
            ) : null}
            <Button
              variant="outline"
              disabled={
                !resource.writable ||
                !resource.data.credentialConfigured ||
                !!draft ||
                connectionTest.pending
              }
              onClick={() => void testConnection()}
            >
              {connectionTest.pending ? 'Đang kiểm tra kết nối…' : 'Kiểm tra kết nối PayOS'}
            </Button>
          </div>
          {draft ? (
            <div className="space-y-4 pt-3 border-t border-border">
              <DataForm
                fields={fields}
                initial={{ merchantId: draft.merchantId ?? '' }}
                busy={!resource.writable}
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
                    setTestFeedback(undefined);
                    const saved = result.value as MerchantConfiguration | undefined;
                    setWebhook(
                      saved?.webhookStatus
                        ? { version: saved.version, status: saved.webhookStatus }
                        : undefined,
                    );
                    setDraft(undefined);
                    onSaved?.();
                    return true;
                  }
                  return false;
                }}
              />
              <Button variant="ghost" disabled={resource.busy} onClick={() => setDraft(undefined)}>
                Hủy bỏ
              </Button>
              <p className="text-xs text-fg-muted">
                Lưu hoặc hủy thay đổi trước khi kiểm tra cấu hình đã lưu.
              </p>
            </div>
          ) : null}
          {testFeedback && testFeedback.version === resource.data.version ? (
            <Alert tone={testFeedback.tone}>{testFeedback.message}</Alert>
          ) : null}
          {webhookNotice ? <Alert tone={webhookNotice.tone}>{webhookNotice.message}</Alert> : null}
          <Alert>
            Kiểm tra kết nối dùng tài khoản đã lưu, không tạo giao dịch và không thu tiền. Khóa kết
            nối được mã hóa và không hiển thị lại. Lưu tài khoản không tự bật nhận thanh toán.
          </Alert>
        </>
      ) : null}
    </Panel>
  );
}
