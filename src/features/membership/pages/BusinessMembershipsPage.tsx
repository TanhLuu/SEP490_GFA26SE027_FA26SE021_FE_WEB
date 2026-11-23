import { applicationStatus } from '../model/businessMembershipPresentation';
import { MembershipTabs } from '../components/MembershipTabs';
import { useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { useAuth } from '@/core/auth';
import { EntityName } from '@/features/directory';
import { useResource } from '@/shared/hooks/useResource';
import {
  Alert,
  buttonClassName,
  EmptyBlock,
  Icon,
  PageHeader,
  StatusBadge,
  type IconName,
} from '@/shared/ui';
import { PageControls, ResourceFeedback } from '@/shared/ui/RecordView';
import { formatDate } from '@/shared/utils/formatMoney';
import { applicationApi, invitationApi } from '../api/membershipApi';
import { InvitationsPanel } from './InvitationsPage';
import { OwnMemberships } from './MembershipLists';
import '@/styles/business-memberships.css';

type Tab = 'members' | 'applications' | 'invitations';
const TABS: readonly { key: Tab; label: string; icon: IconName }[] = [
  { key: 'members', label: 'Hiệp hội đã tham gia', icon: 'association' },
  { key: 'applications', label: 'Yêu cầu đã gửi', icon: 'document' },
  { key: 'invitations', label: 'Lời mời nhận được', icon: 'mail' },
];
const isTab = (value: string | null): value is Tab => TABS.some((t) => t.key === value);

interface Page<T> {
  items: T[];
  total: number;
}
interface ApplicationRow {
  applicationId: string;
  tenantId: string;
  invitationId: string | null;
  status: string;
  submittedAt: string | null;
  reviewedAt: string | null;
  createdAt: string;
}

/**
 * `/business/memberships`: the business's whole membership journey in one place: invitations received, join
 * applications sent and memberships. Detail pages stay separate.
 */
export function BusinessMembershipsPage() {
  const { accessContext } = useAuth();
  const companyId =
    accessContext.status === 'resolved' && accessContext.scopeType === 'COMPANY'
      ? accessContext.scopeId
      : null;
  const [params, setParams] = useSearchParams();
  const requested = params.get('tab');
  const tab: Tab = isTab(requested) ? requested : 'members';
  const scope = { association: false, scopeId: companyId ?? '' };
  // Application count includes all requests; invitation count highlights pending responses.
  const applications = useResource<Page<unknown>>(
    companyId
      ? (signal) => applicationApi.list<Page<unknown>>(scope, { page: 1, pageSize: 1 }, signal)
      : null,
    [companyId],
  );
  const invitations = useResource<Page<unknown>>(
    companyId
      ? (signal) =>
          invitationApi.list<Page<unknown>>(
            scope,
            { status: 'PENDING', page: 1, pageSize: 1 },
            signal,
          )
      : null,
    [companyId],
  );
  const counts: Partial<Record<Tab, number>> = {
    applications: applications.data?.total,
    invitations: invitations.data?.total,
  };
  const select = (key: Tab) => setParams(key === 'members' ? {} : { tab: key }, { replace: true });

  if (!companyId) return <Alert>Quyền chủ doanh nghiệp chưa được xác nhận.</Alert>;
  return (
    <div className="biz-memberships-page mx-auto flex w-full max-w-6xl flex-col gap-6">
      <div className="biz-memberships-hero">
        <span className="biz-memberships-eyebrow">
          <Icon name="sparkles" className="h-3.5 w-3.5" />
          Không gian hội viên
        </span>
        <Icon name="network" className="biz-memberships-decoration" />
        <PageHeader
          title="Hiệp hội & gói"
          description="Quản lý tất cả hiệp hội doanh nghiệp tham gia, gói đang sử dụng và các yêu cầu gia nhập."
          actions={
            <Link className={buttonClassName('primary')} to="/business/membership-applications/new">
              <Icon name="search" className="h-4 w-4" />
              Tìm hiệp hội để tham gia
              <Icon name="arrowRight" className="h-4 w-4" />
            </Link>
          }
        />
      </div>
      <MembershipTabs
        label="Hiệp hội & gói"
        value={tab}
        onChange={(key) => {
          if (isTab(key)) select(key);
        }}
        items={TABS.map(({ key, label, icon }) => ({
          key,
          icon,
          label: label + (counts[key] ? ` (${counts[key]})` : ''),
        }))}
      />
      <p className="biz-memberships-guidance flex items-start gap-3 text-body text-fg-secondary">
        <Icon
          name={tab === 'members' ? 'association' : tab === 'applications' ? 'clock' : 'mail'}
          className="mt-0.5 h-5 w-5 shrink-0"
        />
        <span>
          {tab === 'members'
            ? 'Mở một hiệp hội để xem gói, quyền lợi hoặc gia hạn. Danh sách này gồm mọi hiệp hội của doanh nghiệp.'
            : tab === 'applications'
              ? 'Theo dõi yêu cầu gia nhập. Bản nháp cần được gửi trước khi hiệp hội có thể xét duyệt.'
              : 'Chấp nhận lời mời để gửi hồ sơ gia nhập. Bạn chỉ cần thanh toán sau khi được hiệp hội chấp nhận.'}
        </span>
      </p>
      <div role="tabpanel" aria-label={TABS.find((t) => t.key === tab)?.label}>
        {tab === 'members' ? <OwnMemberships /> : null}
        {tab === 'applications' ? <ApplicationsTab companyId={companyId} /> : null}
        {tab === 'invitations' ? <InvitationsPanel association={false} /> : null}
      </div>
    </div>
  );
}

function ApplicationsTab({ companyId }: { companyId: string }) {
  const [page, setPage] = useState(1);
  const list = useResource<Page<ApplicationRow>>(
    (signal) =>
      applicationApi.list<Page<ApplicationRow>>(
        { association: false, scopeId: companyId },
        { page, pageSize: 20 },
        signal,
      ),
    [companyId, page],
  );
  const items = list.data?.items ?? [];
  return (
    <div className="flex flex-col gap-4">
      <ResourceFeedback {...list} />
      {list.data && items.length === 0 ? (
        <EmptyBlock icon="members" title="Chưa có hồ sơ gia nhập nào" />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {items.map((item) => {
            const status = applicationStatus[item.status] ?? {
              label: 'Đang cập nhật',
              tone: 'neutral',
            };
            return (
              <article
                key={item.applicationId}
                className="biz-membership-card biz-application-card flex flex-col gap-4 rounded-xl border border-border bg-surface p-5 shadow-card"
                data-status={item.status}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <h2 className="flex min-w-0 items-start gap-3 font-semibold">
                    <span className="biz-membership-icon" aria-hidden="true">
                      <Icon name="document" className="h-5 w-5" />
                    </span>
                    <span className="min-w-0 break-words">
                      <EntityName kind="tenant" id={item.tenantId} />
                    </span>
                  </h2>
                  <StatusBadge label={status.label} tone={status.tone} />
                </div>
                <p className="biz-membership-meta text-body text-fg-secondary">
                  <span>{item.invitationId ? 'Lời mời của hiệp hội' : 'Tự đăng ký'}</span> ·{' '}
                  {item.submittedAt
                    ? `Đã gửi ngày ${formatDate(item.submittedAt)}`
                    : `Tạo ngày ${formatDate(item.createdAt)}`}
                </p>
                <div className="mt-auto border-t border-border pt-4">
                  <Link
                    className={buttonClassName(item.status === 'DRAFT' ? 'primary' : 'outline')}
                    to={`/business/membership-applications/${encodeURIComponent(item.applicationId)}`}
                  >
                    {item.status === 'DRAFT'
                      ? 'Xem và gửi yêu cầu'
                      : item.status === 'SUBMITTED'
                        ? 'Theo dõi yêu cầu'
                        : 'Xem kết quả'}
                    <Icon name="arrowRight" className="h-4 w-4" />
                  </Link>
                </div>
              </article>
            );
          })}
        </div>
      )}
      {list.data && list.data.total > 20 ? (
        <PageControls
          page={page}
          total={list.data.total}
          onPage={setPage}
          disabled={list.loading}
        />
      ) : null}
    </div>
  );
}
