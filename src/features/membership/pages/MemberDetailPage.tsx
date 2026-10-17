import {
  NamedRecordFacts as RecordFacts,
  EntityName,
} from '@/features/directory/components/DisplayNames';
import { AssociationAvailabilityNotice } from '@/features/tenant/components/AssociationAvailabilityNotice';
import { membershipStatus } from '../model/businessMembershipPresentation';
import { MembershipPackagePanel } from '../components/MembershipPackagePanel';
import { MemberCompanyProfile } from '../components/MemberCompanyProfile';
import { MembershipBenefitUsage } from '../components/MembershipBenefitUsage';
import { TenantColorScope } from '@/features/tenant/components/TenantColorScope';
import { useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router';
import { useAuth } from '@/core/auth';
import { useWorkflowResource as useResource } from '../model/useWorkflowResource';
import { rows, text, version, type Row } from '@/shared/types/records';
import { Alert, Button, ConfirmDialog } from '@/shared/ui';
import { RecordPanel, ResourceFeedback } from '@/shared/ui/RecordView';
import { associationPath, ownerPath } from '../model/membershipContracts';

const actions = {
  suspend: 'Tạm ngưng hội viên',
  restore: 'Khôi phục hội viên',
  cancel: 'Chấm dứt tư cách hội viên',
  leave: 'Rời hiệp hội',
};
type Action = keyof typeof actions;
const historyNames: Record<string, string> = {
  ACTIVATED: 'Kích hoạt hội viên',
  APPROVED_PENDING_FEE: 'Chấp nhận gia nhập, chờ mua gói',
  PACKAGE_PAID: 'Đã thanh toán gói',
  SUSPENDED: 'Tạm ngưng hội viên',
  RESTORED: 'Khôi phục hội viên',
  TERMINATED: 'Chấm dứt tư cách hội viên',
  LEFT: 'Doanh nghiệp rời hiệp hội',
  PACKAGE_TERM_ENDED: 'Kỳ gói đã kết thúc',
  REJOINED_PENDING_FEE: 'Được chấp nhận gia nhập lại',
  LEGACY_REQUEST_ARCHIVED: 'Yêu cầu cũ đã lưu trữ',
};
function historicalReason(record: Row): string {
  const reason = text(record, 'reason');
  if (record.eventType !== 'LEGACY_REQUEST_ARCHIVED')
    return (
      (
        {
          VERIFIED_BILLING_PAID: 'Hệ thống đã xác nhận thanh toán',
          PACKAGE_TERM_ENDED: 'Kỳ gói đã kết thúc',
        } as Record<string, string>
      )[reason] ?? reason
    );
  try {
    const request = JSON.parse(reason) as Row;
    const types: Record<string, string> = {
      LEAVE_ASSOCIATION: 'Rời hiệp hội',
      REACTIVATE: 'Khôi phục',
      UPGRADE_PACKAGE: 'Đổi gói',
      DOWNGRADE_PACKAGE: 'Đổi gói',
    };
    const states: Record<string, string> = {
      PENDING: 'Chưa xử lý (đã lưu trữ)',
      APPROVED: 'Đã chấp nhận',
      REJECTED: 'Đã từ chối',
      CANCELLED: 'Đã hủy',
    };
    return `${types[text(request, 'request_type')] ?? 'Yêu cầu cũ'} · ${states[text(request, 'status')] ?? 'Đã lưu trữ'}${request.reason ? ` · ${text(request, 'reason')}` : ''}`;
  } catch {
    return 'Yêu cầu cũ đã lưu trữ';
  }
}
export function MemberDetailPage({ association = false }: { association?: boolean }) {
  const { id = '' } = useParams();
  const { accessContext } = useAuth();
  const scopeId = accessContext.status === 'resolved' ? accessContext.scopeId : null;
  const base = `${association ? associationPath(scopeId ?? '') : ownerPath(scopeId ?? '')}/memberships/${id}`;
  const member = useResource<Row>(base);
  const [searchParams] = useSearchParams();
  const [section, setSection] = useState(() => {
    const requested = searchParams.get('section');
    return association && requested && ['profile', 'package-history', 'history'].includes(requested)
      ? requested
      : association
        ? 'profile'
        : 'history';
  });
  const child = useResource<Row[]>(section === 'profile' ? null : `${base}/${section}`);
  const items = child.data ? rows(child.data) : [];
  const [action, setAction] = useState<Action | null>(null);
  const [reason, setReason] = useState('');
  const needsReason = action === 'suspend' || action === 'cancel';
  const m = member.data;
  const HistoryContainer = association ? 'div' : 'details';
  async function confirm() {
    if (!m || !action) return;
    const result = await member.mutate(`${base}/${action}`, {
      version: version(m),
      ...(needsReason ? { reason: reason.trim() } : {}),
    });
    if (result.status === 'success') {
      setAction(null);
      setReason('');
      child.reload();
    }
  }
  return (
    <TenantColorScope tenantId={association ? null : m ? text(m, 'tenantId') || null : null}>
      <div className="w-full max-w-5xl space-y-6">
        <h1 className="text-h1 font-bold">
          {association ? 'Chi tiết hội viên' : 'Hiệp hội & gói đang sử dụng'}
        </h1>
        <ResourceFeedback {...member} />
        {m ? (
          <>
            {!association ? <AssociationAvailabilityNotice tenantId={text(m, 'tenantId')} /> : null}
            <RecordPanel
              title={
                <EntityName
                  kind={association ? 'company' : 'tenant'}
                  id={text(m, association ? 'companyId' : 'tenantId')}
                  name={association ? text(m, 'companyName') : undefined}
                />
              }
            >
              <RecordFacts
                value={
                  association
                    ? m
                    : { ...m, status: membershipStatus[text(m, 'status')] ?? m.status }
                }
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
              {!association && m.billingInvoiceId ? (
                <Link
                  className="mt-4 block text-primary underline"
                  to={`/business/payments/membership/${id}`}
                >
                  Xem thanh toán
                </Link>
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
            {!association && scopeId ? (
              <MembershipPackagePanel
                companyId={scopeId}
                membership={m}
                onChanged={member.reload}
              />
            ) : null}
            {!association && m.status === 'ACTIVE' ? (
              <MembershipBenefitUsage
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
            {association && section === 'profile' ? (
              <MemberCompanyProfile base={base} />
            ) : (
              <HistoryContainer>
                {!association ? (
                  <summary className="cursor-pointer font-semibold">
                    Lịch sử tham gia hiệp hội
                  </summary>
                ) : null}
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
                              }
                            : r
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
              </HistoryContainer>
            )}
            {!association && m.status !== 'CANCELLED' ? (
              <div className="border-t border-border pt-6">
                <p className="mb-3 text-fg-secondary">
                  Rời hiệp hội sẽ kết thúc quyền hội viên ngay. Bạn cần xin gia nhập lại nếu muốn
                  quay lại.
                </p>
                <Button
                  variant="danger"
                  disabled={!member.writable}
                  onClick={() => setAction('leave')}
                >
                  Rời hiệp hội
                </Button>
              </div>
            ) : null}
          </>
        ) : null}
        <ConfirmDialog
          open={action !== null}
          title={action ? actions[action] : ''}
          confirmLabel={action ? actions[action] : 'Xác nhận'}
          confirmVariant={action === 'restore' ? 'primary' : 'danger'}
          busy={member.busy}
          confirmDisabled={!member.writable || (needsReason && !reason.trim())}
          onConfirm={() => void confirm()}
          onCancel={() => setAction(null)}
          description={
            action === 'restore'
              ? 'Chỉ khôi phục quyền sử dụng khi còn kỳ gói đã thanh toán. Nếu hết hạn, doanh nghiệp cần mua gói tiếp.'
              : action === 'suspend'
                ? 'Doanh nghiệp sẽ tạm mất quyền hội viên. Có thể khôi phục sau.'
                : 'Quyền hội viên sẽ kết thúc ngay. Muốn tham gia lại, doanh nghiệp cần xin gia nhập và mua gói mới.'
          }
        >
          {needsReason ? (
            <label className="space-y-2">
              Lý do
              <textarea
                aria-label="Lý do"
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
