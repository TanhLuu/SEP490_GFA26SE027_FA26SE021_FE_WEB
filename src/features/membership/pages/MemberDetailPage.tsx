import { ReportSupportProblem } from '@/features/support';
import { historicalReason } from '../model/membershipHistory';

import { MembershipTabs } from '../components/MembershipTabs';

import { NamedRecordFacts as RecordFacts, EntityName } from '@/features/directory';
import { AssociationAvailabilityNotice, TenantColorScope } from '@/features/tenant';

import { MembershipPackagePanel } from '../components/MembershipPackagePanel';
import { MemberCompanyProfile } from '../components/MemberCompanyProfile';
import { MembershipAllowanceUsage } from '../components/MembershipAllowanceUsage';
import { MembershipSectionHeading } from '../components/MembershipSectionHeading';
import {
  AssociationMemberRecords,
  BusinessMemberFacts,
  BusinessMemberHistory,
} from '../components/MemberDetailSections';
import { useState } from 'react';
import { useParams, useSearchParams } from 'react-router';
import { useAuth } from '@/core/auth';
import { normalizeError, getErrorMessage } from '@/core/errors';
import { invoiceApi } from '@/features/payment';
import { membershipApi } from '../api/membershipApi';

import { useWorkflowResource as useResource } from '../model/useWorkflowResource';
import { rows, text, version, type Row } from '@/shared/types/records';
import { Alert, Button, ConfirmDialog, DetailHeader, Icon, PageHeader } from '@/shared/ui';
import { RecordPanel, ResourceFeedback } from '@/shared/ui/RecordView';
import '@/styles/business-member-detail.css';

const actions = {
  suspend: 'Tạm ngưng hội viên',
  restore: 'Khôi phục hội viên',
  cancel: 'Chấm dứt tư cách hội viên',
  leave: 'Rời hiệp hội',
};
type Action = keyof typeof actions;
export function MemberDetailPage({ association = false }: { association?: boolean }) {
  const { id = '' } = useParams();
  const { accessContext } = useAuth();
  const scopeId = accessContext.status === 'resolved' ? accessContext.scopeId : null;
  const scope = { association, scopeId: scopeId ?? '' };
  const member = useResource<Row>(
    (signal) => membershipApi.membership(scope, id, signal),
    [association, scopeId, id],
  );
  const [searchParams, setSearchParams] = useSearchParams();
  const [associationSection, setAssociationSection] = useState(() => {
    const requested = searchParams.get('section');
    return requested && ['profile', 'package-history', 'history'].includes(requested)
      ? requested
      : 'profile';
  });
  const section = association
    ? associationSection
    : searchParams.get('section') === 'history'
      ? 'history'
      : 'package';
  const setSection = (next: string) => {
    if (association) setAssociationSection(next);
    else {
      const params = new URLSearchParams(searchParams);
      if (next === 'package') params.delete('section');
      else params.set('section', next);
      setSearchParams(params, { replace: true });
    }
  };
  const childSection = association
    ? section === 'profile'
      ? null
      : section
    : section === 'history' || member.data?.status === 'SUSPENDED'
      ? 'history'
      : null;
  const child = useResource<Row[]>(
    childSection
      ? (signal) => membershipApi.membershipSection(scope, id, childSection, signal)
      : null,
    [association, scopeId, id, childSection],
  );
  const items = child.data ? rows(child.data) : [];
  const [action, setAction] = useState<Action | null>(null);
  const [reason, setReason] = useState('');
  const [cancelPending, setCancelPending] = useState(false);
  const [pendingCancellation, setPendingCancellation] = useState<Row | null>(null);
  const [pendingResolving, setPendingResolving] = useState(false);
  const [pendingFailure, setPendingFailure] = useState<string>();
  const needsReason = action === 'suspend' || action === 'cancel';
  // Leaving (business) and terminating (association) can first void an unpaid purchase.
  const clearsPending = cancelPending && (action === 'leave' || action === 'cancel');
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
      (action === 'leave' || action === 'cancel') &&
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
    <TenantColorScope tenantId={association ? null : m ? text(m, 'tenantId') || null : null}>
      <div className={`${association ? '' : 'biz-member-detail'} w-full space-y-6`}>
        {association ? (
          <DetailHeader
            back={{ to: '/association/memberships', label: 'Danh sách hội viên' }}
            title="Chi tiết hội viên"
          />
        ) : (
          <div className="biz-member-hero">
            <span className="biz-member-eyebrow">
              <Icon name="association" className="h-3.5 w-3.5" />
              Chi tiết hội viên
            </span>
            <Icon name="network" className="biz-member-decoration" />
            <PageHeader
              title="Hiệp hội & gói của bạn"
              description="Xem tư cách hội viên, gói đang sử dụng và quản lý yêu cầu gia hạn."
              breadcrumbs={[
                { label: 'Hiệp hội & gói', to: '/business/memberships' },
                { label: 'Chi tiết hội viên' },
              ]}
            />
          </div>
        )}
        <ResourceFeedback {...member} />
        {m ? (
          <>
            {!association ? (
              <>
                <AssociationAvailabilityNotice tenantId={text(m, 'tenantId')} />
                <ReportSupportProblem area="business" tenantId={text(m, 'tenantId')} />
              </>
            ) : null}
            <RecordPanel
              title={
                <span className={!association ? 'biz-member-summary-title' : undefined}>
                  {!association ? (
                    <MembershipSectionHeading icon="association">
                      <EntityName kind="tenant" id={text(m, 'tenantId')} />
                    </MembershipSectionHeading>
                  ) : (
                    <EntityName
                      kind={association ? 'company' : 'tenant'}
                      id={text(m, association ? 'companyId' : 'tenantId')}
                      name={association ? text(m, 'companyName') : undefined}
                    />
                  )}
                </span>
              }
            >
              {association ? (
                <RecordFacts
                  value={m}
                  fields={{
                    status: 'Trạng thái',
                    tenantId: 'Hiệp hội',
                    companyId: 'Doanh nghiệp',
                    packageId: 'Gói hội viên',
                    startsAt: 'Bắt đầu',
                    endsAt: 'Kết thúc',
                    createdAt: 'Ngày gia nhập',
                  }}
                />
              ) : (
                <BusinessMemberFacts membership={m} />
              )}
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
              {!association && m.status === 'SUSPENDED' ? (
                <Alert tone="warning">
                  {historicalReason(
                    items
                      .filter((r) => r.eventType === 'SUSPENDED')
                      .sort((a, b) =>
                        text(b, 'occurredAt').localeCompare(text(a, 'occurredAt')),
                      )[0] ?? {},
                  ) || 'Liên hệ hiệp hội để biết lý do và được xem xét khôi phục.'}
                </Alert>
              ) : null}
              <div className="mt-4 flex flex-wrap gap-3">
                {(association
                  ? [
                      ...(m.status === 'ACTIVE' ? ['suspend' as const] : []),
                      ...(m.status === 'SUSPENDED' ? ['restore' as const] : []),
                      ...(m.status !== 'CANCELLED' ? ['cancel' as const] : []),
                    ]
                  : []
                ).map((a) => (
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
            {!association ? (
              <MembershipTabs
                label="Chi tiết hiệp hội"
                value={section}
                onChange={setSection}
                items={[
                  { key: 'package', label: 'Gói hội viên', icon: 'sparkles' },
                  { key: 'history', label: 'Lịch sử tham gia hiệp hội', icon: 'clock' },
                ]}
              />
            ) : null}
            {!association && scopeId && section === 'package' ? (
              <MembershipPackagePanel
                companyId={scopeId}
                membership={m}
                onChanged={member.reload}
              />
            ) : null}
            {!association && section === 'package' && m.status === 'ACTIVE' ? (
              <MembershipAllowanceUsage
                tenantId={text(m, 'tenantId')}
                companyId={text(m, 'companyId')}
              />
            ) : null}
            {association ? (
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
            ) : null}
            {!association && section === 'history' ? (
              <BusinessMemberHistory
                items={items}
                loading={child.loading || !!child.error}
                feedback={<ResourceFeedback {...child} />}
              />
            ) : null}
            {association && section === 'profile' ? (
              <MemberCompanyProfile scope={scope} membershipId={id} />
            ) : association ? (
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
            ) : null}
            {!association && section === 'package' && m.status !== 'CANCELLED' ? (
              <div className="biz-member-leave border-t border-border pt-6">
                <p className="mb-3 text-fg-secondary">
                  Rời hiệp hội sẽ kết thúc quyền hội viên ngay. Bạn cần xin gia nhập lại nếu muốn
                  quay lại.
                </p>
                <Button
                  variant="danger"
                  disabled={!member.writable}
                  onClick={() => {
                    setCancelPending(false);
                    setAction('leave');
                  }}
                >
                  Rời hiệp hội
                </Button>
              </div>
            ) : null}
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
              ? action === 'leave'
                ? 'Hủy khoản đang chờ và rời hiệp hội?'
                : 'Hủy khoản đang chờ và chấm dứt tư cách hội viên?'
              : action
                ? actions[action]
                : ''
          }
          confirmLabel={
            clearsPending
              ? action === 'leave'
                ? 'Hủy khoản chờ và rời hiệp hội'
                : 'Hủy khoản chờ và chấm dứt'
              : action
                ? actions[action]
                : 'Xác nhận'
          }
          confirmVariant={action === 'restore' ? 'primary' : 'danger'}
          busy={member.busy}
          confirmDisabled={!member.writable || (needsReason && !reason.trim())}
          onConfirm={() => void confirm()}
          onCancel={() => setAction(null)}
          description={
            clearsPending
              ? action === 'leave'
                ? 'Hệ thống sẽ kiểm tra và đóng khoản chưa thanh toán trước khi kết thúc tư cách hội viên. Nếu đã nhận tiền thì không thể thực hiện.'
                : 'Doanh nghiệp còn khoản mua gói chưa thanh toán. Hệ thống sẽ hủy hóa đơn đó trước (chỉ khi chưa nhận tiền, doanh nghiệp được thông báo) rồi chấm dứt tư cách hội viên.'
              : action === 'restore'
                ? 'Chỉ khôi phục quyền sử dụng khi còn kỳ gói đã thanh toán. Nếu hết hạn, doanh nghiệp cần mua gói tiếp.'
                : action === 'suspend'
                  ? 'Doanh nghiệp sẽ tạm mất quyền hội viên. Có thể khôi phục sau.'
                  : 'Quyền hội viên sẽ kết thúc ngay. Muốn tham gia lại, doanh nghiệp cần xin gia nhập và mua gói mới.'
          }
        >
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
