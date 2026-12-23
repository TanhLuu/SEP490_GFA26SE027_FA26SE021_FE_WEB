import { TenantColorScope } from '@/features/tenant';

import { MemberCompanyProfile } from '../components/MemberCompanyProfile';
import { AssociationMemberRecords } from '../components/MemberDetailSections';
import { MemberSummary } from '../components/MemberSummary';
import { useState } from 'react';
import { useParams, useSearchParams } from 'react-router';
import { useAuth } from '@/core/auth';
import { normalizeError, getErrorMessage } from '@/core/errors';
import { invoiceApi } from '@/features/payment';
import { membershipApi } from '../api/membershipApi';

import { useWorkflowResource as useResource } from '../model/useWorkflowResource';
import { rows, text, version, type Row } from '@/shared/types/records';
import { Alert, Button, ConfirmDialog, DetailHeader } from '@/shared/ui';
import { ResourceFeedback } from '@/shared/ui/RecordView';
import { DetailTabs, type DetailTabItem } from '@/shared/ui/DetailTabs';
import { terminationImpact } from '../model/membershipEndings';

const actions = {
  suspend: 'Tạm ngưng hội viên',
  restore: 'Khôi phục hội viên',
  cancel: 'Chấm dứt tư cách hội viên',
};
type Action = keyof typeof actions;
type Section = 'profile' | 'package-history' | 'history';
const SECTIONS: readonly DetailTabItem<Section>[] = [
  { id: 'profile', label: 'Thông tin công ty' },
  { id: 'package-history', label: 'Lịch sử gói' },
  { id: 'history', label: 'Lịch sử hội viên' },
];
function sectionOf(value: string | null): Section {
  return SECTIONS.find((item) => item.id === value)?.id ?? 'profile';
}
/** What the association can do from the member's current status. */
function memberActions(status: string): Action[] {
  return [
    ...(status === 'ACTIVE' ? (['suspend'] as const) : []),
    ...(status === 'SUSPENDED' ? (['restore'] as const) : []),
    ...(status !== 'CANCELLED' ? (['cancel'] as const) : []),
  ];
}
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
  // The open tab lives in the address, so reloading or coming back opens the same section.
  const [searchParams, setSearchParams] = useSearchParams();
  const section = sectionOf(searchParams.get('section'));
  // Everything else in the address is the list the member was opened from.
  const list = new URLSearchParams(searchParams);
  list.delete('section');
  function selectSection(next: Section) {
    setSearchParams(
      (current) => {
        const params = new URLSearchParams(current);
        if (next === 'profile') params.delete('section');
        else params.set('section', next);
        return params;
      },
      { replace: true },
    );
  }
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
          back={{
            to: `/association/memberships${list.size ? `?${list.toString()}` : ''}`,
            label: 'Danh sách hội viên',
          }}
          title="Chi tiết hội viên"
        />
        <ResourceFeedback {...member} />
        {m ? (
          <>
            <MemberSummary
              member={m}
              actions={memberActions(text(m, 'status')).map((a) => (
                <Button
                  key={a}
                  variant={a === 'cancel' ? 'danger-outline' : 'outline'}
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
            />
            <section className="space-y-4" aria-label="Hồ sơ hội viên">
              <DetailTabs<Section>
                label="Hồ sơ hội viên"
                idPrefix="member"
                tabs={SECTIONS}
                active={section}
                onSelect={selectSection}
              />
              <div role="tabpanel" id="member-tab-panel" aria-labelledby={`member-${section}-tab`}>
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
              </div>
            </section>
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
                  ? 'Doanh nghiệp tạm mất quyền hội viên cho đến khi hiệp hội khôi phục. Thời hạn gói vẫn tính tiếp trong lúc tạm ngưng và không được cộng bù.'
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
