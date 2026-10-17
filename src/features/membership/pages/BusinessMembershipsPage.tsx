import { useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { useAuth } from '@/core/auth';
import { EntityName } from '@/features/directory/components/DisplayNames';
import { useResource } from '@/shared/hooks/useResource';
import {
  Alert,
  buttonClassName,
  DataTable,
  EmptyBlock,
  PageHeader,
  StatusBadge,
  type Column,
  type StatusTone,
} from '@/shared/ui';
import { PageControls } from '@/shared/ui/RecordView';
import { formatDate } from '@/shared/utils/formatMoney';
import { ownerPath } from '../model/membershipContracts';
import { InvitationsPanel } from './InvitationsPage';
import { OwnMemberships } from './MembershipLists';

type Tab = 'members' | 'applications' | 'invitations';
const TABS: readonly { key: Tab; label: string }[] = [
  { key: 'members', label: 'Hiệp hội đã tham gia' },
  { key: 'applications', label: 'Yêu cầu đã gửi' },
  { key: 'invitations', label: 'Lời mời nhận được' },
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

const APPLICATION_STATUS: Record<string, { label: string; tone: StatusTone }> = {
  DRAFT: { label: 'Bản nháp, chưa gửi', tone: 'neutral' },
  SUBMITTED: { label: 'Chờ hiệp hội duyệt', tone: 'warning' },
  APPROVED: { label: 'Đã được chấp nhận', tone: 'success' },
  REJECTED: { label: 'Bị từ chối', tone: 'danger' },
  WITHDRAWN: { label: 'Đã rút', tone: 'neutral' },
};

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
  const base = companyId ? ownerPath(companyId) : null;
  // Counts show what still needs the owner's attention.
  const drafts = useResource<Page<unknown>>(base && `${base}/membership-applications`, {
    status: 'DRAFT',
    page: 1,
    pageSize: 1,
  });
  const invitations = useResource<Page<unknown>>(base && `${base}/membership-invitations`, {
    status: 'PENDING',
    page: 1,
    pageSize: 1,
  });
  const counts: Partial<Record<Tab, number>> = {
    applications: drafts.data?.total,
    invitations: invitations.data?.total,
  };
  const select = (key: Tab) => setParams(key === 'members' ? {} : { tab: key }, { replace: true });

  if (!companyId) return <Alert>Quyền chủ doanh nghiệp chưa được xác nhận.</Alert>;
  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-6">
      <PageHeader
        title="Hiệp hội & gói"
        description="Quản lý tất cả hiệp hội doanh nghiệp tham gia, gói đang sử dụng và các yêu cầu gia nhập."
        actions={
          <Link className={buttonClassName('primary')} to="/business/membership-applications/new">
            Tìm hiệp hội để tham gia
          </Link>
        }
      />
      <div role="tablist" aria-label="Hiệp hội & gói" className="flex flex-wrap gap-2">
        {TABS.map(({ key, label }) => (
          <button
            key={key}
            role="tab"
            type="button"
            aria-selected={tab === key}
            className={buttonClassName(tab === key ? 'primary' : 'ghost')}
            onClick={() => select(key)}
          >
            {label}
            {counts[key] ? ` (${counts[key]})` : ''}
          </button>
        ))}
      </div>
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
    `${ownerPath(companyId)}/membership-applications`,
    {
      page,
      pageSize: 20,
    },
  );
  const items = list.data?.items ?? [];
  const columns: Column<ApplicationRow>[] = [
    {
      header: 'Hiệp hội',
      cell: (row) => (
        <Link
          className="font-semibold text-primary hover:underline"
          to={`/business/membership-applications/${encodeURIComponent(row.applicationId)}`}
        >
          <EntityName kind="tenant" id={row.tenantId} />
        </Link>
      ),
    },
    {
      header: 'Bước tiếp theo',
      cell: (row) => (
        <Link
          className="text-primary underline"
          to={`/business/membership-applications/${row.applicationId}`}
        >
          {row.status === 'DRAFT'
            ? 'Xem và gửi yêu cầu'
            : row.status === 'SUBMITTED'
              ? 'Theo dõi yêu cầu'
              : 'Xem kết quả'}
        </Link>
      ),
    },
    {
      header: 'Nguồn',
      hideOnMobile: true,
      cell: (row) => (row.invitationId ? 'Lời mời của hiệp hội' : 'Tự đăng ký'),
    },
    {
      header: 'Gửi lúc',
      hideOnMobile: true,
      cell: (row) => (row.submittedAt ? formatDate(row.submittedAt) : '—'),
    },
    {
      header: 'Trạng thái',
      cell: (row) => {
        const status = APPLICATION_STATUS[row.status] ?? { label: row.status, tone: 'neutral' };
        return <StatusBadge label={status.label} tone={status.tone} />;
      },
    },
  ];
  return (
    <div className="flex flex-col gap-4">
      {list.error ? <Alert tone="danger">{list.error.message}</Alert> : null}
      {list.data && items.length === 0 ? (
        <EmptyBlock icon="members" title="Chưa có hồ sơ gia nhập nào" />
      ) : (
        <DataTable<ApplicationRow>
          caption="Hồ sơ gia nhập"
          rows={items}
          rowKey={(row) => row.applicationId}
          columns={columns}
        />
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
