import { useState } from 'react';
import { payoutAccountApi } from '../api/paymentApi';
import { paymentConfigurationError } from '@/features/platform';
import { useManagedResource } from '@/shared/hooks/useManagedResource';
import { Alert, Button, ConfirmDialog, ErrorBlock, FormDialog, LoadingBlock, Panel, StatusBadge } from '@/shared/ui';
import { DataForm, Facts, type FormField } from '@/shared/ui/ManagementControls';
import '../styles/payoutAccountDialog.css';
type WebhookStatus = 'REGISTERED' | 'NOT_CONFIGURED' | 'URL_INVALID' | 'REJECTED' | 'UNAVAILABLE';
// NOT_CONFIGURED and REJECTED show nothing: the account is saved either way and payments are still reconciled.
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
  UNAVAILABLE: {
    tone: 'warning',
    message: 'Chưa liên lạc được PayOS để đăng ký webhook. Lưu lại tài khoản để đăng ký lại.',
  },
};

interface PayoutAccount {
  payoutAccountId: string | null;
  merchantId: string | null;
  credentialConfigured: boolean;
  status: 'ACTIVE' | 'INACTIVE' | null;
  version: string | null;
  updatedAt: string | null;
  webhookStatus?: WebhookStatus | null;
}
export function PayoutAccountCard({ tenantId }: { tenantId?: string }) {
  const admin = !tenantId;
  const query = tenantId ? { tenantId, iamScopeType: 'TENANT', iamScopeId: tenantId } : { iamScopeType: 'PLATFORM' };
  const resource = useManagedResource(signal => payoutAccountApi.getPayoutAccount<PayoutAccount>(admin, query, signal));
  const [draft, setDraft] = useState<PayoutAccount>();
  const [deactivating, setDeactivating] = useState(false);
  const [webhook, setWebhook] = useState<WebhookStatus>();
  const fields: FormField[] = [
    { key: 'merchantId', label: 'Client ID', required: true, max: 100 },
    { key: 'apiKey', label: 'API Key', kind: 'password', passwordToggle: true, max: 256, required: !draft?.credentialConfigured },
    { key: 'checksumKey', label: 'Checksum Key', kind: 'password', passwordToggle: true, max: 256, required: !draft?.credentialConfigured },
  ];
  const notice = webhook ? WEBHOOK_FEEDBACK[webhook] : undefined;
  return <Panel title="Tài khoản nhận tiền PayOS">
    {resource.status === 'loading' && !resource.data ? <LoadingBlock rows={2} /> : null}
    {resource.error ? <ErrorBlock error={resource.error} message={paymentConfigurationError(resource.error)} onRetry={resource.reload} /> : null}
    {resource.mutationError ? <Alert tone="danger">{paymentConfigurationError(resource.mutationError)}</Alert> : null}
    {resource.notice ? <Alert tone="success">{resource.notice}</Alert> : null}
    {resource.data ? <>
      <Facts values={{ 'Client ID': resource.data.merchantId || 'Chưa thiết lập', 'Trạng thái': <StatusBadge label={resource.data.status === 'ACTIVE' ? 'Đang nhận thanh toán' : 'Chưa bật nhận thanh toán'} tone={resource.data.status === 'ACTIVE' ? 'success' : 'neutral'} /> }} />
      <div className="flex flex-wrap gap-3">
        <Button variant="primary" disabled={!resource.writable} onClick={() => setDraft(resource.data ?? undefined)}>{resource.data.credentialConfigured ? 'Chỉnh sửa tài khoản' : 'Thiết lập tài khoản'}</Button>
        {tenantId && resource.data.status === 'ACTIVE' ? <Button variant="outline" disabled={!resource.writable} onClick={() => setDeactivating(true)}>Ngừng nhận thanh toán</Button> : null}
        {resource.mutationError?.status === 409 ? <Button variant="outline" onClick={resource.reload}>Tải lại cấu hình</Button> : null}
      </div>
      <Alert>Khóa kết nối được mã hóa và không hiển thị lại. Lưu tài khoản sẽ bật nhận thanh toán mới. Các lần thanh toán đã tạo giữ nguyên tài khoản và phiên bản khóa cũ.</Alert>
    </> : null}
    {notice ? <Alert tone={notice.tone}>{notice.message}</Alert> : null}
    <ConfirmDialog open={deactivating} title="Ngừng nhận thanh toán" description="Ngừng tạo thanh toán mới? Các giao dịch đã tạo vẫn được ghi nhận." confirmLabel="Ngừng nhận thanh toán" busy={resource.busy} confirmDisabled={!resource.writable} onCancel={() => setDeactivating(false)} onConfirm={() => {
      void resource.mutate(context => payoutAccountApi.deactivatePayoutAccount(query, { expectedVersion: resource.data?.version }, context), 'Đã ngừng nhận thanh toán mới.').then(result => { if (result.status === 'success') setDeactivating(false); });
    }} />
    {draft ? <FormDialog open className="payout-account-dialog" title="Tài khoản nhận tiền PayOS" busy={resource.busy} onClose={() => setDraft(undefined)}>
      {resource.mutationError ? <Alert tone="danger">{paymentConfigurationError(resource.mutationError)}</Alert> : null}
      <DataForm fields={fields} initial={{ merchantId: draft.merchantId ?? '' }} busy={!resource.writable} onCancel={() => setDraft(undefined)} preservePasswordsOnFailure label="Lưu và bật nhận thanh toán" validate={values => (!draft.credentialConfigured || values.merchantId !== draft.merchantId) && (!values.apiKey || !values.checksumKey) ? 'Nhập đủ khóa kết nối cho tài khoản nhận tiền mới.' : undefined} onSave={async values => {
        const result = await resource.mutate(context => payoutAccountApi.savePayoutAccount(admin, query, { ...values, expectedVersion: draft.version }, context), 'Đã lưu tài khoản nhận tiền.');
        if (result.status === 'success') { setWebhook((result.value as PayoutAccount).webhookStatus ?? undefined); setDraft(undefined); return true; } return false;
      }} />
    </FormDialog> : null}
  </Panel>;
}
