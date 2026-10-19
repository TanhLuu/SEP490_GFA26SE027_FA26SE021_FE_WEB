import { useCallback, useState } from 'react';
import { useCommunityClock } from '@/features/community/model/useCommunityClock';
import { Link } from 'react-router';
import { useAuth } from '@/core/auth';
import { useResource } from '@/shared/hooks/useResource';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import { row, rows, text, type Row } from '@/shared/types/records';
import { Alert, Button, Icon, Panel, StatusBadge, buttonClassName } from '@/shared/ui';
import { ResourceFeedback } from '@/shared/ui/RecordView';
import { formatDate, formatMoney } from '@/shared/utils/formatMoney';
import { EntityName } from '@/features/directory/components/DisplayNames';
import { useBusinessAssociations } from '@/features/community/model/scopeContext';
import { BusinessHomeCommunity } from '../components/BusinessHomeCommunity';
import { b2bOwnerApi } from '@/features/networking/api/b2bApi';
import { ResourceView } from '@/features/community/components/CommunityUi';
import { BILLING_API, billingScope } from '@/features/payment/model/paymentExperience';
import {
  membershipStatus,
  membershipNextStep,
} from '@/features/membership/model/businessMembershipPresentation';
import { COMPANY_API } from '../model/companyContracts';

interface Page {
  items: Row[];
  total: number;
}

export function BusinessHomePage() {
  const now = useCommunityClock();
  const [revision, setRevision] = useState(0);
  const { account, accessContext } = useAuth();
  const companyId =
    accessContext.status === 'resolved' && accessContext.scopeType === 'COMPANY'
      ? accessContext.scopeId
      : null;
  const base = companyId ? `${COMPANY_API}/companies/${companyId}` : null;
  const company = useResource<Row>(base);
  const profile = company.data ? row(company.data.company) : null;
  const memberships = useResource<Page>(base && `${base}/memberships`, { page: 1, pageSize: 3 });
  const drafts = useResource<Page>(base && `${base}/membership-applications`, {
    status: 'DRAFT',
    page: 1,
    pageSize: 1,
  });
  const invitations = useResource<Page>(base && `${base}/membership-invitations`, {
    status: 'PENDING',
    page: 1,
    pageSize: 1,
  });
  const invoices = useResource<Row>(companyId ? `${BILLING_API}/invoices` : null, {
    ...billingScope('COMPANY', companyId ?? ''),
    status: 'ISSUED',
    page: 1,
    pageSize: 3,
  });
  const workspace = useBusinessAssociations();
  const suspended = profile?.status === 'SUSPENDED';
  const active = profile?.status === 'ACTIVE' && !company.error;
  const current = workspace?.current;
  const outstanding = invoices.data ? rows(invoices.data.items) : [];
  function reload() {
    setRevision((value) => value + 1);
    company.reload();
    memberships.reload();
    drafts.reload();
    invitations.reload();
    invoices.reload();
    workspace?.associations.reload();
  }
  return (
    <div className="mx-auto w-full max-w-6xl space-y-6">
      <section className="relative overflow-hidden rounded-[1.75rem] bg-primary px-6 py-7 text-fg-on-action shadow-card sm:px-9 sm:py-9">
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -right-28 -top-40 h-[26rem] w-[26rem] rounded-full border border-white/15"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -right-10 -top-24 h-64 w-64 rounded-full border border-white/10"
        />
        <div className="relative flex flex-wrap items-end justify-between gap-6">
          <div className="max-w-2xl">
            <p className="text-caption font-semibold uppercase tracking-[0.2em] text-white/70">
              {account?.displayName ? `Xin chào, ${account.displayName}` : 'Xin chào'}
            </p>
            <h1 className="mt-3 font-serif text-[2.25rem] font-medium leading-tight sm:text-[2.5rem]">
              Trang chủ doanh nghiệp
            </h1>
            <p className="mt-3 text-body-lg text-white/80">
              Đây là những việc cần theo dõi và hoạt động dành cho doanh nghiệp của bạn.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            {profile ? (
              <Link
                to="/business/company"
                className="group flex min-w-0 max-w-full items-center gap-3 rounded-2xl border border-white/15 bg-white/[0.07] px-4 py-3 transition-colors hover:bg-white/[0.12] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70"
              >
                <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-white/30">
                  <Icon name="business" className="h-5 w-5" />
                </span>
                <span className="min-w-0">
                  <span className="block break-words font-semibold">
                    {text(profile, 'displayName') || text(profile, 'legalName')}
                  </span>
                  <span className="block text-caption text-white/70">
                    Mã số thuế: {text(profile, 'taxId') || 'Chưa có thông tin'} · Xem hồ sơ doanh
                    nghiệp
                  </span>
                </span>
                <Icon
                  name="chevron"
                  className="h-4 w-4 shrink-0 -rotate-90 text-white/70 transition-transform group-hover:translate-x-0.5"
                />
              </Link>
            ) : null}
            <button
              type="button"
              onClick={reload}
              disabled={
                company.loading ||
                memberships.loading ||
                drafts.loading ||
                invitations.loading ||
                invoices.loading
              }
              className="inline-flex h-11 items-center gap-2 rounded-xl border border-white/25 px-4 text-body font-semibold transition-colors hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70 disabled:opacity-50"
            >
              <Icon name="refresh" className="h-4 w-4" />
              Cập nhật dữ liệu
            </button>
          </div>
        </div>
      </section>
      <ResourceFeedback {...company} />
      <section aria-label="Việc cần theo dõi" className="space-y-4">
        <h2 className="text-h3 font-semibold">Việc cần theo dõi</h2>
        <div className="grid gap-4 sm:grid-cols-3">
          {[
            {
              label: 'Đơn chờ thanh toán',
              count: invoices.error ? undefined : invoices.data?.total,
              to: '/business/payments',
              hint: 'Xem đơn và lịch sử giao dịch',
            },
            {
              label: 'Yêu cầu gia nhập chưa gửi',
              count: drafts.error ? undefined : drafts.data?.total,
              to: '/business/memberships?tab=applications',
              hint: 'Kiểm tra hồ sơ trước khi gửi',
            },
            {
              label: 'Lời mời đang chờ phản hồi',
              count: invitations.error ? undefined : invitations.data?.total,
              to: '/business/memberships?tab=invitations',
              hint: 'Xem lời mời từ hiệp hội',
            },
          ].map((item) => (
            <Link
              key={item.label}
              to={item.to}
              className={`group flex flex-col gap-2 rounded-2xl border bg-surface p-5 shadow-card transition-all duration-200 hover:-translate-y-0.5 hover:shadow-card-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus ${Number(item.count) > 0 ? 'border-warning/50' : 'border-border hover:border-primary/40'}`}
            >
              <span className="flex items-start justify-between gap-3">
                <strong className="block font-serif text-[2.25rem] font-medium leading-none text-fg">
                  {item.count === undefined ? '—' : Number(item.count)}
                </strong>
                {Number(item.count) > 0 ? (
                  <span className="rounded-pill bg-warning/10 px-2.5 py-1 text-caption font-semibold text-fg">
                    Cần xử lý
                  </span>
                ) : null}
              </span>
              <span className="text-body font-semibold">{item.label}</span>
              <span className="mt-auto inline-flex items-center gap-1.5 text-caption font-semibold text-primary">
                {item.hint}
                <Icon
                  name="arrowRight"
                  className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5"
                />
              </span>
            </Link>
          ))}
        </div>
        <ResourceFeedback {...drafts} />
        <ResourceFeedback {...invitations} />
      </section>
      <div className="grid items-start gap-6 lg:grid-cols-2">
        <Panel
          title="Hiệp hội & gói của bạn"
          actions={
            <Link className="text-primary hover:underline" to="/business/memberships">
              Xem tất cả
            </Link>
          }
        >
          <ResourceFeedback {...memberships} />
          {memberships.data?.items.map((member) => {
            const former = member.status === 'CANCELLED' || member.status === 'EXPIRED';
            const end = Date.parse(text(member, 'endsAt'));
            const days = Math.ceil((end - now) / 86400000);
            return (
              <article
                key={text(member, 'membershipId')}
                className="space-y-3 rounded-2xl bg-subtle p-4"
              >
                <h3 className="font-semibold">
                  <EntityName kind="tenant" id={text(member, 'tenantId')} />
                </h3>
                <StatusBadge
                  label={membershipStatus[text(member, 'status')] ?? 'Đang cập nhật'}
                  tone={member.status === 'ACTIVE' ? 'success' : 'neutral'}
                />
                <p className="text-body text-fg-secondary">
                  {former ? 'Gói gần nhất' : 'Gói hội viên'}:{' '}
                  {member.startsAt && member.packageId ? (
                    <EntityName
                      kind="package"
                      id={text(member, 'packageId')}
                      name={text(member, 'packageName')}
                    />
                  ) : (
                    'Chưa kích hoạt'
                  )}
                </p>
                {member.endsAt ? (
                  <p className="text-body text-fg-secondary">
                    {former ? 'Kỳ gói kết thúc' : 'Có hiệu lực đến'}:{' '}
                    {formatDate(text(member, 'endsAt'))}
                  </p>
                ) : null}
                {member.status === 'ACTIVE' && days > 0 && days <= 30 ? (
                  <p className="text-body font-medium text-warning">
                    Gói còn {days} ngày. Bạn có thể gia hạn để tiếp tục sử dụng.
                  </p>
                ) : null}
                <Link
                  className="inline-block font-semibold text-primary hover:underline"
                  to={`/business/memberships/${text(member, 'membershipId')}${member.status === 'CANCELLED' ? '?section=history' : ''}`}
                >
                  {membershipNextStep[text(member, 'status')] ?? 'Xem chi tiết'}
                </Link>
              </article>
            );
          })}
          {memberships.data && !memberships.data.items.length ? (
            <div className="space-y-4">
              <p className="text-fg-secondary">
                Doanh nghiệp chưa tham gia hiệp hội nào. Tìm hiệp hội phù hợp, gửi hồ sơ và chọn gói
                sau khi được chấp nhận.
              </p>
              <Link
                className={buttonClassName('primary')}
                to="/business/membership-applications/new"
              >
                Tìm hiệp hội để tham gia
              </Link>
            </div>
          ) : (
            <Link
              className="text-primary hover:underline"
              to="/business/membership-applications/new"
            >
              Khám phá thêm hiệp hội
            </Link>
          )}
        </Panel>
        <Panel
          title="Đơn chờ thanh toán"
          description="Chỉ hiển thị đơn còn chờ; đơn đã hủy và đã trả tiền nằm trong lịch sử."
          actions={
            <Link className="text-primary hover:underline" to="/business/payments">
              Lịch sử giao dịch
            </Link>
          }
        >
          <ResourceFeedback {...invoices} />
          {outstanding.map((invoice) => (
            <article
              key={text(invoice, 'invoiceId')}
              className="space-y-2 rounded-2xl border border-warning/40 bg-warning/5 p-4"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <h3 className="break-all font-semibold">{text(invoice, 'invoiceNumber')}</h3>
                <strong>{formatMoney(Number(invoice.totalAmount))} đ</strong>
              </div>
              <p className="text-body text-fg-secondary">
                {invoice.sourceType === 'EVENT_FEE' ? 'Phí sự kiện' : 'Phí hội viên'} ·{' '}
                <EntityName kind="tenant" id={text(invoice, 'tenantId')} />
              </p>
              {invoice.dueAt ? (
                <p className="text-caption text-fg-muted">
                  Hạn thanh toán: {formatDate(text(invoice, 'dueAt'))}
                </p>
              ) : null}
            </article>
          ))}
          {invoices.data && !outstanding.length ? (
            <p className="text-fg-secondary">Bạn không có đơn chờ thanh toán.</p>
          ) : null}
        </Panel>
      </div>
      {active && companyId ? (
        <BusinessHomeConnections key={`${companyId}:${revision}`} companyId={companyId} />
      ) : null}
      {workspace?.associations.status === 'error' ? (
        <Alert tone="warning">
          Chưa tải được hiệp hội đang xem.{' '}
          <Button variant="ghost" onClick={workspace.associations.reload}>
            Thử lại
          </Button>
        </Alert>
      ) : active && current?.membershipStatus === 'ACTIVE' ? (
        <BusinessHomeCommunity
          key={`${current.tenantId}:${revision}`}
          tenantId={current.tenantId}
          name={current.name}
        />
      ) : (
        <Panel title="Hoạt động hiệp hội">
          <p className="text-fg-secondary">
            {suspended
              ? 'Hoạt động sẽ mở lại khi doanh nghiệp được khôi phục.'
              : 'Chọn một hiệp hội có gói đang hoạt động để xem tin tức, sự kiện, khảo sát và biểu quyết.'}
          </p>
          <Link className="text-primary hover:underline" to="/business/memberships">
            Xem hiệp hội & gói
          </Link>
        </Panel>
      )}
    </div>
  );
}

function BusinessHomeConnections({ companyId }: { companyId: string }) {
  const pending = useAsyncResource(
    useCallback(
      (signal: AbortSignal) =>
        b2bOwnerApi.connections(
          companyId,
          { status: 'PENDING', direction: 'INCOMING', page: 1, pageSize: 1 },
          signal,
        ),
      [companyId],
    ),
  );
  return (
    <Panel
      title="Kết nối doanh nghiệp"
      actions={
        <Link className="text-primary hover:underline" to="/business/networking/connections">
          Xem kết nối
        </Link>
      }
    >
      <ResourceView resource={pending}>
        {(data) => (
          <p className="text-fg-secondary">
            {data.totalCount
              ? `Có ${data.totalCount} yêu cầu kết nối đang chờ bạn phản hồi.`
              : 'Bạn không có yêu cầu kết nối mới.'}
          </p>
        )}
      </ResourceView>
      <div className="flex flex-wrap gap-3">
        <Link className={buttonClassName('outline')} to="/business/networking/needs">
          Bài đăng Muốn Mua / Muốn Bán
        </Link>
        <Link className={buttonClassName('outline')} to="/business/networking/needs/for-you">
          Bài đăng dành cho bạn
        </Link>
      </div>
    </Panel>
  );
}
