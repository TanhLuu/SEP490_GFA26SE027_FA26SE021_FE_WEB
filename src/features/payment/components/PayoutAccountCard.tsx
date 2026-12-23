import { useState } from 'react';
import { payoutAccountApi, stepUpApi } from '../api/paymentApi';
import { paymentConfigurationError } from '@/features/platform';
import { useManagedResource } from '@/shared/hooks/useManagedResource';
import {
  Alert,
  Button,
  ConfirmDialog,
  ErrorBlock,
  FormDialog,
  LoadingBlock,
  Panel,
  StatusBadge,
} from '@/shared/ui';
import { formatDateTime } from '@/shared/utils/formatDateTime';
import {
  REVIEW_STATUS,
  WEBHOOK_FEEDBACK,
  type PayoutSetup,
  type WebhookStatus,
} from '../model/payoutContracts';
import { bankLabel } from '../model/vietnamBanks';
import { PayoutAccountForm } from './PayoutAccountForm';
import { PayoutBankDetails } from './PayoutBankDetails';

/**
 * Receiving account of an association (its admin, with tenantId) or of the platform (Super Admin).
 * An association's new account only receives money once a Super Admin approves it; until then the
 * approved account keeps receiving. The platform account takes effect when saved.
 */
export function PayoutAccountCard({ tenantId }: { tenantId?: string }) {
  const admin = !tenantId;
  const query = tenantId
    ? { tenantId, iamScopeType: 'TENANT', iamScopeId: tenantId }
    : { iamScopeType: 'PLATFORM' };
  const resource = useManagedResource((signal) =>
    payoutAccountApi.getPayoutAccount<PayoutSetup>(admin, query, signal),
  );
  const [editing, setEditing] = useState(false);
  const [confirm, setConfirm] = useState<'deactivate' | 'withdraw' | null>(null);
  const [webhook, setWebhook] = useState<WebhookStatus>();
  const setup = resource.data;
  const current = setup?.current ?? null;
  const request = setup?.request ?? null;
  const receiving = current?.status === 'ACTIVE';
  const locked = !!current?.lockedAt;
  const notice = webhook ? WEBHOOK_FEEDBACK[webhook] : undefined;
  const version = { expectedVersion: setup?.version ?? null };

  return (
    <Panel title="Tài khoản nhận tiền PayOS">
      {resource.status === 'loading' && !setup ? <LoadingBlock rows={2} /> : null}
      {resource.error ? (
        <ErrorBlock
          error={resource.error}
          message={paymentConfigurationError(resource.error)}
          onRetry={resource.reload}
        />
      ) : null}
      {resource.mutationError && !editing ? (
        <Alert tone="danger">{paymentConfigurationError(resource.mutationError)}</Alert>
      ) : null}
      {resource.notice ? <Alert tone="success">{resource.notice}</Alert> : null}
      {notice ? <Alert tone={notice.tone}>{notice.message}</Alert> : null}

      {setup ? (
        <div className="flex flex-col gap-4">
          <section
            aria-label="Tài khoản đang dùng"
            className="flex flex-col gap-3 rounded-[12px] border border-border p-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-semibold! text-fg">
                {current ? 'Tài khoản đang dùng' : 'Chưa có tài khoản nhận tiền'}
              </h3>
              <StatusBadge
                label={
                  receiving
                    ? 'Đang nhận thanh toán'
                    : locked
                      ? 'Bị BizConnect tạm khóa'
                      : current
                        ? 'Đã ngừng nhận'
                        : 'Chưa nhận thanh toán'
                }
                tone={receiving ? 'success' : locked ? 'danger' : 'neutral'}
              />
            </div>
            {locked ? (
              <Alert tone="danger">
                Quản trị nền tảng đã tạm khóa tài khoản này lúc {formatDateTime(current?.lockedAt)}.
                Doanh nghiệp chưa thể thanh toán mới. Liên hệ BizConnect qua Hỗ trợ, hoặc gửi tài
                khoản khác để được duyệt.
              </Alert>
            ) : null}
            {current ? (
              <PayoutBankDetails account={current} />
            ) : (
              <p className="text-sm text-fg-secondary">
                {admin
                  ? 'Thiết lập tài khoản PayOS để nhận tiền mua gói nền tảng.'
                  : 'Thiết lập tài khoản PayOS để nhận phí hội viên và phí sự kiện. Tài khoản cần được BizConnect duyệt trước khi nhận tiền.'}
              </p>
            )}
          </section>

          {request?.reviewStatus === 'PENDING' ? (
            <section
              aria-label="Yêu cầu chờ duyệt"
              className="flex flex-col gap-3 rounded-[12px] border border-warning/40 bg-warning/5 p-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-semibold! text-fg">
                    Đang chờ BizConnect duyệt tài khoản{' '}
                    {bankLabel(request.bankBin, request.bankName)} ·{' '}
                    <span className="font-mono">{request.accountNumber}</span>
                  </h3>
                  <p className="text-[13px] text-fg-secondary">
                    Gửi lúc {formatDateTime(request.submittedAt)}.{' '}
                    {receiving
                      ? 'Tài khoản đang dùng vẫn nhận tiền cho đến khi yêu cầu được duyệt.'
                      : 'Hiệp hội sẽ nhận được tiền ngay khi yêu cầu được duyệt.'}
                  </p>
                </div>
                <StatusBadge {...REVIEW_STATUS.PENDING} pulse />
              </div>
              <PayoutBankDetails account={request} />
              <div>
                <Button
                  variant="outline"
                  disabled={!resource.writable}
                  onClick={() => setConfirm('withdraw')}
                >
                  Rút yêu cầu
                </Button>
              </div>
            </section>
          ) : null}

          {request?.reviewStatus === 'REJECTED' ? (
            <Alert tone="danger">
              <p className="font-semibold">
                BizConnect đã từ chối tài khoản {bankLabel(request.bankBin, request.bankName)} ·{' '}
                {request.accountNumber} ({formatDateTime(request.reviewedAt)}).
              </p>
              <p className="mt-1 whitespace-pre-line">Lý do: {request.reviewNote}</p>
              <p className="mt-1">Sửa lại thông tin và gửi yêu cầu mới.</p>
            </Alert>
          ) : null}

          <div className="flex flex-wrap gap-2">
            <Button
              variant="primary"
              disabled={!resource.writable}
              onClick={() => {
                setWebhook(undefined);
                setEditing(true);
              }}
            >
              {request?.reviewStatus === 'PENDING'
                ? 'Sửa yêu cầu'
                : request?.reviewStatus === 'REJECTED'
                  ? 'Gửi lại yêu cầu'
                  : current
                    ? 'Đổi tài khoản nhận tiền'
                    : 'Thiết lập tài khoản'}
            </Button>
            {tenantId && receiving ? (
              <Button
                variant="outline"
                disabled={!resource.writable}
                onClick={() => setConfirm('deactivate')}
              >
                Ngừng nhận thanh toán
              </Button>
            ) : null}
            {resource.mutationError?.status === 409 ? (
              <Button variant="ghost" onClick={resource.reload}>
                Tải lại
              </Button>
            ) : null}
          </div>
          <p className="text-xs leading-5 text-fg-muted">
            {admin
              ? 'Khi lưu, BizConnect hỏi PayOS tài khoản ngân hàng đang nhận tiền và chỉ chấp nhận nếu khớp thông tin đã nhập.'
              : 'BizConnect đối chiếu số tài khoản với PayOS và Quản trị nền tảng duyệt trước khi tài khoản mới nhận tiền. Các thanh toán đã tạo giữ nguyên tài khoản cũ.'}
          </p>
        </div>
      ) : null}

      <ConfirmDialog
        open={confirm !== null}
        title={confirm === 'withdraw' ? 'Rút yêu cầu' : 'Ngừng nhận thanh toán'}
        description={
          confirm === 'withdraw'
            ? 'Rút yêu cầu đang chờ duyệt? Tài khoản đang dùng không thay đổi.'
            : 'Ngừng tạo thanh toán mới? Các giao dịch đã tạo vẫn được ghi nhận. Muốn nhận lại tiền, hiệp hội cần gửi tài khoản để BizConnect duyệt lại.'
        }
        confirmLabel={confirm === 'withdraw' ? 'Rút yêu cầu' : 'Ngừng nhận thanh toán'}
        busy={resource.busy}
        confirmDisabled={!resource.writable}
        onCancel={() => setConfirm(null)}
        onConfirm={() => {
          const action = confirm;
          void resource
            .mutate(
              (context) =>
                action === 'withdraw'
                  ? payoutAccountApi.withdrawPayoutRequest(query, version, context)
                  : payoutAccountApi.deactivatePayoutAccount(query, version, context),
              action === 'withdraw' ? 'Đã rút yêu cầu.' : 'Đã ngừng nhận thanh toán mới.',
            )
            .then((result) => {
              if (result.status === 'success') setConfirm(null);
            });
        }}
      />

      {editing && setup ? (
        <FormDialog
          open
          title={admin ? 'Tài khoản nhận tiền của BizConnect' : 'Gửi tài khoản nhận tiền để duyệt'}
          description={
            admin
              ? undefined
              : request?.reviewStatus === 'PENDING'
                ? 'Gửi lại sẽ thay thế yêu cầu đang chờ duyệt.'
                : undefined
          }
          busy={resource.busy}
          onClose={() => setEditing(false)}
        >
          <PayoutAccountForm
            from={request ?? current}
            keysStored={!!(request ?? current)?.credentialConfigured}
            busy={resource.busy || !resource.writable}
            error={
              resource.mutationError ? paymentConfigurationError(resource.mutationError) : null
            }
            submitLabel={admin ? 'Lưu và bật nhận thanh toán' : 'Gửi yêu cầu duyệt'}
            onCancel={() => setEditing(false)}
            onSubmit={async ({ currentPassword, code, ...account }) => {
              // IAM first checks the password (and MFA code); Billing only receives its short-lived proof.
              const result = await resource.mutate(
                async (context) => {
                  const proof = await stepUpApi.payoutAccount(currentPassword, code, context);
                  return payoutAccountApi.savePayoutAccount(
                    admin,
                    query,
                    { ...account, stepUpToken: proof.token, expectedVersion: setup.version },
                    context,
                  );
                },
                admin
                  ? 'Đã lưu tài khoản nhận tiền.'
                  : 'Đã gửi yêu cầu. BizConnect sẽ duyệt trước khi tài khoản mới nhận tiền.',
              );
              if (result.status !== 'success') return false;
              setWebhook((result.value as PayoutSetup).webhookStatus ?? undefined);
              setEditing(false);
              return true;
            }}
          />
        </FormDialog>
      ) : null}
    </Panel>
  );
}
