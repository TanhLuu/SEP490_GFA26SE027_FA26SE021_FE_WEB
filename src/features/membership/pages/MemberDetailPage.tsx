import { NamedRecordFacts as RecordFacts, EntityName } from '@/features/directory';
import { TenantColorScope } from '@/features/tenant';

import { MemberCompanyProfile } from '../components/MemberCompanyProfile';
import { AssociationMemberRecords } from '../components/MemberDetailSections';
import { useState } from 'react';
import { useParams, useSearchParams } from 'react-router';
import { useAuth } from '@/core/auth';
import { normalizeError, getErrorMessage } from '@/core/errors';
import { invoiceApi } from '@/features/payment';
import { membershipApi } from '../api/membershipApi';

import { useWorkflowResource as useResource } from '../model/useWorkflowResource';
import { rows, text, version, type Row } from '@/shared/types/records';
import { Alert, Button, ConfirmDialog, DetailHeader } from '@/shared/ui';
import { RecordPanel, ResourceFeedback } from '@/shared/ui/RecordView';
import { formatDate } from '@/shared/utils/formatMoney';
import { membershipStatus } from '../model/businessMembershipPresentation';
import { terminationImpact } from '../model/membershipEndings';

const actions = {
  suspend: 'Tạm ngưng hội viên',
  restore: 'Khôi phục hội viên',
  cancel: 'Chấm dứt tư cách hội viên',
};
type Action = keyof typeof actions;
/** `/association/memberships/:id`: a member of the association, as the association sees it. */
export function MemberDetailPage() {
  const { id = '' } = useParams();
  const { accessContext } = useAuth();
  const scopeId = accessContext.status === 'resolved' ? accessContext.scopeId : null;
  const scope = { association: true, scopeId: scopeId ?? '' };
  const member = useResource<Row>(
    (signal) => membershipApi.membership(scope, id, signal),
    [scopeId, id],
  );
  const [searchParams] = useSearchParams();
  const [section, setSection] = useState(() => {
    const requested = searchParams.get('section');
    return requested && ['profile', 'package-history', 'history'].includes(requested)
      ? requested
      : 'profile';
  });
  const childSection = section === 'profile' ? null : section;
  const child = useResource<Row[]>(
    childSection
      ? (signal) => membershipApi.membershipSection(scope, id, childSection, signal)
      : null,
    [scopeId, id, childSection],
  );
  const items = child.data ? rows(child.data) : [];
  const [action, setAction] = useState<Action | null>(null);
  // Before terminating, the AA sees exactly which paid time the company loses.
  const terms = useResource<Row[]>(
    action === 'cancel'
      ? (signal) => membershipApi.membershipSection(scope, id, 'package-history', signal)
      : null,
    [scopeId, id, action],
  );
  const [openedAt] = useState(() => Date.now());
  const impact = terms.data ? terminationImpact(rows(terms.data), openedAt) : [];
  const [reason, setReason] = useState('');
  const [cancelPending, setCancelPending] = useState(false);
  const [pendingCancellation, setPendingCancellation] = useState<Row | null>(null);
  const [pendingResolving, setPendingResolving] = useState(false);
  const [pendingFailure, setPendingFailure] = useState<string>();
  const needsReason = action === 'suspend' || action === 'cancel';
  // Terminating a membership can first void an unpaid purchase.
  const clearsPending = cancelPending && action === 'cancel';
  const m = member.data;
  async function cancelPendingPurchase() {
    if (!pendingCancellation || pendingResolving || !member.writable) return;
    setPendingResolving(true);
    setPendingFailure(undefined);
    try {
      let subscriptionId = text(pendingCancellation, 'subscriptionId');
      if (!subscriptionId && pendingCancellation.billingInvoiceId) {
        const detail = await invoiceApi.get(
          'TENANT',
          scopeId ?? '',
          text(pendingCancellation, 'billingInvoiceId'),
        );
        if (detail.invoice.sourceType !== 'MEMBERSHIP_FEE' || detail.invoice.tenantId !== scopeId)
          throw new Error('Invoice source mismatch');
        subscriptionId = text(detail.invoice, 'sourceId');
      }
      if (!subscriptionId) throw new Error('Subscription identity unavailable');
      const result = await member.mutate((context) =>
        membershipApi.cancelPurchase(scope, id, subscriptionId, context),
      );
      if (result.status === 'success') {
        setPendingCancellation(null);
        child.reload();
      }
    } catch (error) {
      setPendingFailure(getErrorMessage(normalizeError(error)));
    } finally {
      setPendingResolving(false);
    }
  }
  async function confirm() {
    if (!m || !action) return;
    const result = await member.mutate((context) =>
      membershipApi.act(
        scope,
        id,
        action,
        {
          version: version(m),
          ...(needsReason ? { reason: reason.trim() } : {}),
          ...(clearsPending ? { cancelPendingPurchase: true } : {}),
        },
        context,
      ),
    );
    if (
      result.status === 'error' &&
      action === 'cancel' &&
      normalizeError(result.error).code === 'MEMBERSHIP_PAYMENT_IN_PROGRESS'
    ) {
      setCancelPending(true);
      member.reload();
      return;
    }
    if (result.status === 'success') {
      setCancelPending(false);
      setAction(null);
      setReason('');
      child.reload();
    }
  }
  return (
    <TenantColorScope tenantId={null}>
      <div className="w-full space-y-6">
        <DetailHeader
          back={{ to: '/association/memberships', label: 'Danh sách hội viên' }}
          title="Chi tiết hội viên"
        />
        <ResourceFeedback {...member} />
        {m ? (
          <>
            <RecordPanel
              title={
                <EntityName
                  kind="company"
                  id={text(m, 'companyId')}
                  name={text(m, 'companyName')}
                />
              }
            >
              <RecordFacts
                value={{
                  ...m,
                  status: membershipStatus[text(m, 'status')] ?? text(m, 'status'),
                  createdAt: formatDate(text(m, 'createdAt')),
                  startsAt: formatDate(text(m, 'startsAt')),
                  endsAt: formatDate(text(m, 'endsAt')),
                }}
                fields={{
                  status: 'Trạng thái',
                  packageId: 'Gói hội viên',
                  membershipId: 'Mã hội viên',
                  createdAt: 'Ngày gia nhập',
                  startsAt: 'Bắt đầu kỳ',
                  endsAt: 'Hết hạn kỳ',
                }}
              />
              {m.status === 'PENDING_FEE' ? (
                <Alert>
                  Hồ sơ đã được duyệt. Doanh nghiệp cần chọn gói và thanh toán để sử dụng quyền hội
                  viên.
                </Alert>
              ) : null}
              {m.status === 'SUSPENDED' ? (
                <Alert>
                  Tư cách hội viên đang tạm ngưng. Liên hệ hiệp hội để được xem xét khôi phục.
                </Alert>
              ) : null}
              <div className="mt-4 flex flex-wrap gap-3">
                {[
                  ...(m.status === 'ACTIVE' ? ['suspend' as const] : []),
                  ...(m.status === 'SUSPENDED' ? ['restore' as const] : []),
                  ...(m.status !== 'CANCELLED' ? ['cancel' as const] : []),
                ].map((a) => (
                  <Button
                    key={a}
                    variant={a === 'cancel' ? 'danger' : 'outline'}
                    disabled={!member.writable}
                    onClick={() => {
                      setReason('');
                      setCancelPending(false);
                      setAction(a);
                    }}
                  >
                    {actions[a]}
                  </Button>
                ))}
              </div>
            </RecordPanel>
            <nav className="flex flex-wrap gap-3">
              {(
                [
                  ['profile', 'Thông tin công ty'],
                  ['package-history', 'Lịch sử gói'],
                  ['history', 'Lịch sử hội viên'],
                ] as const
              ).map(([s, label]) => (
                <Button
                  key={s}
                  variant={s === section ? 'primary' : 'outline'}
                  onClick={() => setSection(s)}
                >
                  {label}
                </Button>
              ))}
            </nav>
            {section === 'profile' ? (
              <MemberCompanyProfile scope={scope} membershipId={id} />
            ) : (
              <AssociationMemberRecords
                section={section}
                items={items}
                loading={child.loading}
                writable={member.writable}
                feedback={<ResourceFeedback {...child} />}
                onCancelPending={(purchase) => {
                  setPendingFailure(undefined);
                  setPendingCancellation(purchase);
                }}
              />
            )}
          </>
        ) : null}
        <ConfirmDialog
          open={pendingCancellation !== null}
          title="Hủy khoản mua đang chờ"
          confirmLabel="Hủy khoản mua"
          busy={member.busy || pendingResolving}
          confirmDisabled={!member.writable}
          onCancel={() => setPendingCancellation(null)}
          onConfirm={() => void cancelPendingPurchase()}
          description="Chỉ hủy khi chưa nhận tiền và cổng thanh toán xác nhận đóng giao dịch."
        >
          {pendingFailure ? <Alert tone="danger">{pendingFailure}</Alert> : null}
          {member.error ? <ResourceFeedback {...member} /> : null}
        </ConfirmDialog>
        <ConfirmDialog
          open={action !== null}
          title={
            clearsPending
              ? 'Hủy khoản đang chờ và chấm dứt tư cách hội viên?'
              : action
                ? actions[action]
                : ''
          }
          confirmLabel={
            clearsPending ? 'Hủy khoản chờ và chấm dứt' : action ? actions[action] : 'Xác nhận'
          }
          confirmVariant={action === 'restore' ? 'primary' : 'danger'}
          busy={member.busy}
          confirmDisabled={!member.writable || (needsReason && !reason.trim())}
          onConfirm={() => void confirm()}
          onCancel={() => setAction(null)}
          description={
            clearsPending
              ? 'Doanh nghiệp còn khoản mua gói chưa thanh toán. Hệ thống sẽ hủy hóa đơn đó trước (chỉ khi chưa nhận tiền, doanh nghiệp được thông báo) rồi chấm dứt tư cách hội viên. Quyền lợi của gói đang dùng và kỳ đã trả trước sẽ kết thúc, không tự hoàn phí.'
              : action === 'restore'
                ? 'Chỉ khôi phục quyền sử dụng khi còn kỳ gói đã thanh toán. Nếu hết hạn, doanh nghiệp cần mua gói tiếp.'
                : action === 'suspend'
                  ? 'Doanh nghiệp sẽ tạm mất quyền hội viên. Có thể khôi phục sau.'
                  : 'Doanh nghiệp sẽ mất quyền lợi của gói đang dùng và cả kỳ đã trả trước. Hệ thống không tự hoàn phí. Muốn tham gia lại, doanh nghiệp cần xin gia nhập và mua gói mới.'
          }
        >
          {action === 'cancel' && impact.length > 0 ? (
            <Alert tone="warning" title="Doanh nghiệp sẽ mất các kỳ đã thanh toán">
              <ul className="list-disc space-y-1 pl-5">
                {impact.map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
              <p className="mt-2">
                Hệ thống không tự hoàn phí; nếu cần hoàn, hiệp hội tự thỏa thuận với doanh nghiệp.
              </p>
            </Alert>
          ) : null}
          {needsReason ? (
            <label className="space-y-2">
              {action === 'suspend'
                ? 'Lý do tạm ngưng hội viên'
                : 'Lý do chấm dứt tư cách hội viên'}
              <textarea
                aria-label={
                  action === 'suspend'
                    ? 'Lý do tạm ngưng hội viên'
                    : 'Lý do chấm dứt tư cách hội viên'
                }
                required
                maxLength={2000}
                className="w-full rounded border border-border p-3"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
              />
            </label>
          ) : null}
          {member.error ? <ResourceFeedback {...member} /> : null}
        </ConfirmDialog>
      </div>
    </TenantColorScope>
  );
}
