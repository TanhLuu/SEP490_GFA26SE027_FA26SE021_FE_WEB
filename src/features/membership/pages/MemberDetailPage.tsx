import { ReportSupportProblem } from '@/features/platform/components/ReportSupportProblem';
import { historyNames, historicalReason } from '../model/membershipHistory';
import { MembershipHistoryTimeline } from '../components/MembershipHistoryTimeline';
import { MembershipTabs } from '../components/MembershipTabs';
import { formatDate } from '@/shared/utils/formatMoney';
import { formatDateTime } from '@/shared/utils/formatDateTime';
import {
  NamedRecordFacts as RecordFacts,
  EntityName,
} from '@/features/directory/components/DisplayNames';
import { AssociationAvailabilityNotice } from '@/features/tenant/components/AssociationAvailabilityNotice';
import { membershipStatus } from '../model/businessMembershipPresentation';
import { MembershipPackagePanel } from '../components/MembershipPackagePanel';
import { MemberCompanyProfile } from '../components/MemberCompanyProfile';
import { MembershipAllowanceUsage } from '../components/MembershipAllowanceUsage';
import { MembershipSectionHeading } from '../components/MembershipSectionHeading';
import { TenantColorScope } from '@/features/tenant/components/TenantColorScope';
import { useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router';
import { useAuth } from '@/core/auth';
import { normalizeError, getErrorMessage } from '@/core/errors';
import { apiRequest, billingPath } from '@/core/api';
import { invoiceStatus } from '@/features/platform';
import { useWorkflowResource as useResource } from '../model/useWorkflowResource';
import { rows, text, version, type Row } from '@/shared/types/records';
import { Alert, Button, ConfirmDialog, Icon, PageHeader, StatusBadge } from '@/shared/ui';
import { RecordPanel, ResourceFeedback } from '@/shared/ui/RecordView';
import { associationPath, ownerPath } from '../model/membershipContracts';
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
  const base = `${association ? associationPath(scopeId ?? '') : ownerPath(scopeId ?? '')}/memberships/${id}`;
  const member = useResource<Row>(base);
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
  const child = useResource<Row[]>(
    association
      ? section === 'profile'
        ? null
        : `${base}/${section}`
      : section === 'history' || member.data?.status === 'SUSPENDED'
        ? `${base}/history`
        : null,
  );
  const items = child.data ? rows(child.data) : [];
  const [action, setAction] = useState<Action | null>(null);
  const [reason, setReason] = useState('');
  const [cancelPending, setCancelPending] = useState(false);
  const [pendingCancellation, setPendingCancellation] = useState<Row | null>(null);
  const [pendingResolving, setPendingResolving] = useState(false);
  const [pendingFailure, setPendingFailure] = useState<string>();
  const needsReason = action === 'suspend' || action === 'cancel';
  const m = member.data;
  async function cancelPendingPurchase() {
    if (!pendingCancellation || pendingResolving || !member.writable) return;
    setPendingResolving(true);
    setPendingFailure(undefined);
    try {
      let subscriptionId = text(pendingCancellation, 'subscriptionId');
      if (!subscriptionId && pendingCancellation.billingInvoiceId) {
        const detail = await apiRequest<{ invoice: Row }>(
          billingPath(
            `/api/billing/invoices/${encodeURIComponent(text(pendingCancellation, 'billingInvoiceId'))}`,
          ),
          {
            authenticated: true,
            query: { iamScopeType: 'TENANT', iamScopeId: scopeId },
          },
        );
        if (detail.invoice.sourceType !== 'MEMBERSHIP_FEE' || detail.invoice.tenantId !== scopeId)
          throw new Error('Invoice source mismatch');
        subscriptionId = text(detail.invoice, 'sourceId');
      }
      if (!subscriptionId) throw new Error('Subscription identity unavailable');
      const result = await member.mutate(
        `${base}/package-subscriptions/${encodeURIComponent(subscriptionId)}/cancel`,
        {},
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
    const result = await member.mutate(`${base}/${action}`, {
      version: version(m),
      ...(needsReason ? { reason: reason.trim() } : {}),
      ...(action === 'leave' && cancelPending
        ? {
            cancelPendingPurchase: true,
          }
        : {}),
    });
    if (
      result.status === 'error' &&
      action === 'leave' &&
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
      <div
        className={`${association ? '' : 'biz-member-detail'} mx-auto w-full max-w-5xl space-y-6`}
      >
        {association ? (
          <h1 className="text-h1 font-bold">Chi tiết hội viên</h1>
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
                <dl className="biz-member-facts grid gap-4 sm:grid-cols-2">
                  <div>
                    <dt className="mb-2 flex items-center gap-2 text-caption text-fg-muted">
                      <Icon name="shield" className="h-4 w-4" />
                      Tư cách hội viên
                    </dt>
                    <dd>
                      <StatusBadge
                        label={membershipStatus[text(m, 'status')] ?? text(m, 'status')}
                        tone={
                          m.status === 'ACTIVE'
                            ? 'success'
                            : m.status === 'SUSPENDED' || m.status === 'PENDING_FEE'
                              ? 'warning'
                              : 'neutral'
                        }
                      />
                    </dd>
                  </div>
                  <div>
                    <dt className="flex items-center gap-2 text-caption text-fg-muted">
                      <Icon name="sparkles" className="h-4 w-4" />
                      {m.status === 'CANCELLED' || m.status === 'EXPIRED'
                        ? 'Gói gần nhất'
                        : 'Gói đang sử dụng'}
                    </dt>
                    <dd className="mt-1 font-semibold">
                      {m.startsAt && m.packageId ? (
                        <EntityName
                          kind="package"
                          id={text(m, 'packageId')}
                          name={text(m, 'packageName')}
                        />
                      ) : (
                        'Chưa kích hoạt gói'
                      )}
                    </dd>
                  </div>
                  <div>
                    <dt className="flex items-center gap-2 text-caption text-fg-muted">
                      <Icon name="events" className="h-4 w-4" />
                      Kỳ gói đang sử dụng
                    </dt>
                    <dd className="mt-1">
                      {m.currentTermStartsAt && m.currentTermEndsAt
                        ? `${formatDate(text(m, 'currentTermStartsAt'))} – ${formatDate(text(m, 'currentTermEndsAt'))}`
                        : 'Chưa có kỳ gói đã kích hoạt'}
                    </dd>
                  </div>
                  <div>
                    <dt className="flex items-center gap-2 text-caption text-fg-muted">
                      <Icon name="clock" className="h-4 w-4" />
                      Ngày gia nhập
                    </dt>
                    <dd className="mt-1">
                      {formatDate(text(m, 'createdAt')) || 'Chưa có thông tin'}
                    </dd>
                  </div>
                </dl>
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
              <RecordPanel
                title={
                  <MembershipSectionHeading icon="clock">
                    Lịch sử tham gia hiệp hội
                  </MembershipSectionHeading>
                }
              >
                <p className="mb-6 text-body text-fg-secondary">
                  Các mốc thay đổi tư cách hội viên, mới nhất ở trên. Hóa đơn và biên nhận được lưu
                  riêng trong{' '}
                  <Link className="text-primary underline" to="/business/payments">
                    Lịch sử giao dịch
                  </Link>
                  .
                </p>
                <ResourceFeedback {...child} />
                <MembershipHistoryTimeline items={items} loading={child.loading || !!child.error} />
              </RecordPanel>
            ) : null}
            {association && section === 'profile' ? (
              <MemberCompanyProfile base={base} />
            ) : association ? (
              <div>
                <ResourceFeedback {...child} />
                <RecordPanel
                  title={section === 'package-history' ? 'Lịch sử gói' : 'Lịch sử hội viên'}
                >
                  {items.length === 0 && !child.loading ? <p>Chưa có dữ liệu.</p> : null}
                  {items.map((r, i) => (
                    <div className="space-y-3 border-t border-border py-4" key={i}>
                      <RecordFacts
                        value={
                          section === 'history'
                            ? {
                                ...r,
                                eventType: historyNames[text(r, 'eventType')] ?? r.eventType,
                                reason: historicalReason(r),
                                occurredAt: formatDateTime(text(r, 'occurredAt')),
                                fromStatus: membershipStatus[text(r, 'fromStatus')] ?? r.fromStatus,
                                toStatus: membershipStatus[text(r, 'toStatus')] ?? r.toStatus,
                              }
                            : {
                                ...r,
                                status: invoiceStatus(
                                  text(r, 'status') === 'PENDING' ? 'ISSUED' : text(r, 'status'),
                                ).label,
                              }
                        }
                        fields={
                          section === 'package-history'
                            ? {
                                packageName: 'Gói hội viên',
                                status: 'Trạng thái',
                                createdAt: 'Ngày đăng ký',
                                startsAt: 'Bắt đầu',
                                endsAt: 'Kết thúc',
                              }
                            : {
                                eventType: 'Thao tác',
                                fromStatus: 'Trước',
                                toStatus: 'Sau',
                                reason: 'Lý do',
                                occurredAt: 'Thời điểm',
                              }
                        }
                      />
                      {association &&
                      section === 'package-history' &&
                      r.status === 'PENDING' &&
                      (r.subscriptionId || r.billingInvoiceId) ? (
                        <Button
                          variant="outline"
                          disabled={!member.writable}
                          onClick={() => {
                            setPendingFailure(undefined);
                            setPendingCancellation(r);
                          }}
                        >
                          Hủy khoản mua đang chờ
                        </Button>
                      ) : null}
                      {section === 'package-history' && r.billingInvoiceId ? (
                        <Link
                          className="text-primary underline"
                          to={`/association/billing/invoices/${r.billingInvoiceId}`}
                        >
                          Xem hóa đơn
                        </Link>
                      ) : null}
                    </div>
                  ))}
                </RecordPanel>
              </div>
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
            action === 'leave' && cancelPending
              ? 'Hủy khoản đang chờ và rời hiệp hội?'
              : action
                ? actions[action]
                : ''
          }
          confirmLabel={
            action === 'leave' && cancelPending
              ? 'Hủy khoản chờ và rời hiệp hội'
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
            action === 'leave' && cancelPending
              ? 'Hệ thống sẽ kiểm tra và đóng khoản chưa thanh toán trước khi kết thúc tư cách hội viên. Nếu đã nhận tiền thì không thể thực hiện.'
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
