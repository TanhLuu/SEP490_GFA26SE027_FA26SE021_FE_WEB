import { useCallback, useState, type ReactNode } from 'react';
import { EntityName } from '@/features/directory';
import { paymentConfigurationError, platformApi } from '@/features/platform';
import { normalizeError } from '@/core/errors';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import { Alert, Button, FormDialog, StatusBadge, TextAreaField } from '@/shared/ui';
import { formatDateTime } from '@/shared/utils/formatDateTime';
import { payoutAccountApi } from '../api/paymentApi';
import { REVIEW_STATUS, WEBHOOK_FEEDBACK, type PayoutAccount } from '../model/payoutContracts';
import { bankLabel } from '../model/vietnamBanks';

/** Bank holder names come back upper case without accents; compare names the same way. */
const fold = (value: string) =>
  value
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[đĐ]/g, 'D')
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, ' ')
    .trim();

function Row({
  label,
  declared,
  confirmed,
  match,
}: {
  label: string;
  declared: ReactNode;
  confirmed: ReactNode;
  match?: boolean | null;
}) {
  return (
    <tr className="border-t border-border">
      <th scope="row" className="py-2 pr-3 text-left text-xs font-medium text-fg-secondary">
        {label}
      </th>
      <td className="py-2 pr-3 text-sm text-fg">{declared}</td>
      <td className="py-2 text-sm text-fg">
        {confirmed}{' '}
        {match === false ? (
          <span className="text-xs font-semibold text-warning">· khác</span>
        ) : match ? (
          <span className="text-xs font-semibold text-success">✓</span>
        ) : null}
      </td>
    </tr>
  );
}

/**
 * Super Admin review of one association receiving account: what the association declared next to what
 * PayOS confirmed for its keys, the account it replaces, then approve or reject with a reason.
 */
export function PayoutReviewDialog({
  request,
  onClose,
  onReviewed,
}: {
  request: PayoutAccount;
  onClose: () => void;
  onReviewed: (message: string) => void;
}) {
  const tenantId = request.tenantId ?? '';
  const historyLoader = useCallback(
    (signal: AbortSignal) => payoutAccountApi.payoutRequests<PayoutAccount[]>({ tenantId }, signal),
    [tenantId],
  );
  const history = useAsyncResource(historyLoader);
  const tenantLoader = useCallback(
    (signal: AbortSignal) => platformApi.adminTenant(tenantId, signal),
    [tenantId],
  );
  const tenant = useAsyncResource(tenantLoader);
  const legalName = tenant.data?.legalName;
  const holder = request.providerAccountName ?? request.accountHolder;
  const holderIsAssociation = legalName && holder ? fold(legalName) === fold(holder) : null;
  const receiving = history.data?.find((account) => account.status === 'ACTIVE');
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const pending = request.reviewStatus === 'PENDING';
  const status = REVIEW_STATUS[request.reviewStatus ?? 'PENDING'];
  const sameNumber = request.providerAccountNumber
    ? request.providerAccountNumber === request.accountNumber
    : null;
  const sameBank = request.providerBankBin ? request.providerBankBin === request.bankBin : null;

  const receivingNow = request.status === 'ACTIVE';
  const locked = !!request.lockedAt;
  const [confirmLock, setConfirmLock] = useState(false);

  async function toggleLock() {
    setBusy(true);
    setError(null);
    try {
      await payoutAccountApi.lockPayoutAccount(
        request.payoutAccountId ?? '',
        !locked,
        request.version,
      );
      onReviewed(
        locked
          ? 'Đã mở khóa. Hiệp hội nhận thanh toán trở lại.'
          : 'Đã khóa. Doanh nghiệp không thể thanh toán mới vào tài khoản này.',
      );
    } catch (failure) {
      setError(paymentConfigurationError(normalizeError(failure)));
      setConfirmLock(false);
    } finally {
      setBusy(false);
    }
  }

  async function decide(decision: 'approve' | 'reject') {
    if (decision === 'reject' && reason.trim().length < 3) {
      setError('Vui lòng nhập lý do để hiệp hội biết vì sao bị từ chối (ít nhất 3 ký tự).');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const result = (await payoutAccountApi.reviewPayoutRequest(
        request.payoutAccountId ?? '',
        decision,
        {
          expectedVersion: request.version,
          reason: decision === 'reject' ? reason.trim() : undefined,
        },
      )) as PayoutAccount | undefined;
      const webhook = result?.webhookStatus
        ? WEBHOOK_FEEDBACK[result.webhookStatus]?.message
        : undefined;
      onReviewed(
        decision === 'approve'
          ? `Đã duyệt. Hiệp hội bắt đầu nhận tiền vào tài khoản này.${webhook ? ` ${webhook}` : ''}`
          : 'Đã từ chối và gửi lý do cho hiệp hội.',
      );
    } catch (failure) {
      setError(paymentConfigurationError(normalizeError(failure)));
    } finally {
      setBusy(false);
    }
  }

  return (
    <FormDialog
      open
      size="lg"
      title="Duyệt tài khoản nhận tiền"
      busy={busy}
      onClose={onClose}
      footer={
        pending ? (
          <div className="flex flex-wrap justify-end gap-2">
            {rejecting ? (
              <>
                <Button variant="outline" disabled={busy} onClick={() => setRejecting(false)}>
                  Quay lại
                </Button>
                <Button variant="danger" loading={busy} onClick={() => void decide('reject')}>
                  Gửi từ chối
                </Button>
              </>
            ) : (
              <>
                <Button variant="outline" disabled={busy} onClick={() => setRejecting(true)}>
                  Từ chối
                </Button>
                <Button variant="primary" loading={busy} onClick={() => void decide('approve')}>
                  Duyệt và bật nhận tiền
                </Button>
              </>
            )}
          </div>
        ) : receivingNow || locked ? (
          <div className="flex flex-wrap items-center justify-end gap-2">
            {confirmLock ? (
              <>
                <span className="mr-auto text-sm text-fg-secondary">
                  {locked
                    ? 'Cho tài khoản này nhận tiền trở lại?'
                    : 'Khóa ngay? Doanh nghiệp sẽ không thanh toán mới được cho hiệp hội.'}
                </span>
                <Button variant="outline" disabled={busy} onClick={() => setConfirmLock(false)}>
                  Quay lại
                </Button>
                <Button
                  variant={locked ? 'primary' : 'danger'}
                  loading={busy}
                  onClick={() => void toggleLock()}
                >
                  {locked ? 'Mở khóa' : 'Khóa nhận tiền'}
                </Button>
              </>
            ) : (
              <Button
                variant={locked ? 'primary' : 'danger'}
                disabled={busy}
                onClick={() => setConfirmLock(true)}
              >
                {locked ? 'Mở khóa' : 'Khóa nhận tiền'}
              </Button>
            )}
          </div>
        ) : undefined
      }
    >
      <div className="flex flex-col gap-4">
        {error ? <Alert tone="danger">{error}</Alert> : null}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="text-base font-semibold text-fg">
              <EntityName kind="tenant" id={tenantId} />
            </p>
            <p className="text-xs text-fg-secondary">
              Gửi lúc {formatDateTime(request.submittedAt)}
            </p>
          </div>
          {locked ? (
            <StatusBadge label="Đang bị khóa" tone="danger" />
          ) : receivingNow ? (
            <StatusBadge label="Đang nhận tiền" tone="success" />
          ) : (
            <StatusBadge label={status.label} tone={status.tone} />
          )}
        </div>
        {locked ? (
          <Alert tone="danger">
            Tài khoản bị khóa lúc {formatDateTime(request.lockedAt)}. Doanh nghiệp không thể tạo
            thanh toán mới cho hiệp hội cho đến khi mở khóa hoặc hiệp hội gửi tài khoản khác và được
            duyệt.
          </Alert>
        ) : null}

        <table className="w-full table-fixed">
          <thead>
            <tr>
              <th className="w-[28%] pb-1 text-left text-xs font-medium text-fg-muted" />
              <th className="pb-1 text-left text-xs font-semibold text-fg-secondary">
                Hiệp hội khai báo
              </th>
              <th className="pb-1 text-left text-xs font-semibold text-fg-secondary">
                PayOS xác nhận
              </th>
            </tr>
          </thead>
          <tbody>
            <Row
              label="Ngân hàng"
              declared={bankLabel(request.bankBin, request.bankName)}
              confirmed={request.providerBankBin ? bankLabel(request.providerBankBin) : '—'}
              match={sameBank}
            />
            <Row
              label="Số tài khoản"
              declared={<span className="font-mono">{request.accountNumber ?? '—'}</span>}
              confirmed={<span className="font-mono">{request.providerAccountNumber ?? '—'}</span>}
              match={sameNumber}
            />
            <Row
              label="Chủ tài khoản"
              declared={request.accountHolder ?? '—'}
              confirmed={request.providerAccountName ?? '—'}
              match={request.holderMatches}
            />
            <Row
              label="Client ID"
              declared={<span className="font-mono text-xs">{request.merchantId}</span>}
              confirmed={
                request.providerCheckedAt
                  ? `Khóa hợp lệ (${formatDateTime(request.providerCheckedAt)})`
                  : '—'
              }
            />
          </tbody>
        </table>

        {sameNumber === false ? (
          <Alert tone="warning">
            PayOS báo số tài khoản khác số hiệp hội khai. Điều này bình thường nếu kênh PayOS dùng{' '}
            <strong>VietQR Pro</strong> (tiền đi qua tài khoản trung gian rồi vào tài khoản thật).
            Khi đó hãy đối chiếu <strong>tên chủ tài khoản</strong>; nếu tên cũng khác thì không nên
            duyệt.
          </Alert>
        ) : null}

        <div
          className={`rounded-[12px] border px-3 py-2.5 text-sm ${holderIsAssociation === false ? 'border-warning/40 bg-warning/5' : 'border-border'}`}
        >
          <p className="text-xs text-fg-secondary">Tên pháp lý của hiệp hội (đã xác minh)</p>
          <p className="font-medium text-fg">
            {legalName ?? (tenant.status === 'error' ? 'Chưa tải được' : 'Đang tải…')}
          </p>
          <p className="mt-1 text-xs text-fg-secondary">
            {holderIsAssociation === null
              ? 'Đối chiếu tên chủ tài khoản với tên pháp lý trước khi duyệt.'
              : holderIsAssociation
                ? '✓ Chủ tài khoản trùng tên pháp lý của hiệp hội.'
                : 'Chủ tài khoản khác tên pháp lý. Chỉ duyệt khi đây là người đại diện được hiệp hội ủy quyền.'}
          </p>
        </div>

        <div className="rounded-[12px] bg-subtle px-3 py-2.5 text-sm">
          <p className="text-xs text-fg-secondary">Tài khoản đang nhận tiền</p>
          {receiving ? (
            <p className="font-medium text-fg">
              {receiving.accountNumber
                ? `${bankLabel(receiving.bankBin, receiving.bankName)} · ${receiving.accountNumber} · ${receiving.accountHolder}`
                : `Client ID ${receiving.merchantId} (chưa khai báo ngân hàng)`}
            </p>
          ) : (
            <p className="text-fg-secondary">
              {history.data ? 'Chưa có — đây là tài khoản đầu tiên.' : 'Đang tải…'}
            </p>
          )}
        </div>

        {request.reviewStatus === 'REJECTED' ||
        (request.reviewStatus === 'APPROVED' && request.reviewNote) ? (
          <p className="rounded-[8px] bg-subtle px-3 py-2 text-[13px] whitespace-pre-line text-fg">
            <span className="text-fg-muted">Lý do: </span>
            {request.reviewNote}
          </p>
        ) : null}
        {!pending && request.reviewedAt ? (
          <p className="text-xs text-fg-secondary">
            Xử lý lúc {formatDateTime(request.reviewedAt)}
          </p>
        ) : null}

        {pending && rejecting ? (
          <TextAreaField
            label="Lý do từ chối"
            required
            rows={3}
            maxLength={1000}
            hint="Hiệp hội sẽ thấy lý do này và sửa lại yêu cầu."
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            disabled={busy}
          />
        ) : null}
        {history.status === 'error' ? (
          <p className="text-xs text-fg-muted">
            Chưa tải được tài khoản đang dùng: {normalizeError(history.error).message}
          </p>
        ) : null}
      </div>
    </FormDialog>
  );
}
