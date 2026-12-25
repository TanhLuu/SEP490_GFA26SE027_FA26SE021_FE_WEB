import { useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router';
import { useAuth } from '@/core/auth';
import { useListState } from '@/shared/hooks/useListState';
import { useResource } from '@/shared/hooks/useResource';
import {
  Alert,
  Button,
  DataTable,
  EmptyBlock,
  Icon,
  LoadingBlock,
  PageHeader,
  Pagination,
  StatusBadge,
  type Column,
} from '@/shared/ui';
import { ManagementWorkspace } from '@/shared/ui/ManagementWorkspace';
import { FilterTabs, ListPanel, ListToolbar } from '@/shared/ui/ListToolbar';
import { ResourceFeedback } from '@/shared/ui/RecordView';
import { SearchBox } from '@/shared/ui/SearchBox';
import { formatDate } from '@/shared/utils/formatMoney';
import { applicationApi, membershipApi } from '../api/membershipApi';
import { CompanyStandingBadges } from '../components/CompanyStandingBadges';
import { applicationStatus, membershipStatus } from '../model/businessMembershipPresentation';
import { EXPIRING, expiringMembersQuery } from '../model/memberListFilters';
import { membershipStatusTone } from '../model/memberRecordCards';
import { InvitationsPanel } from './InvitationsPage';

type Tab = 'members' | 'applications' | 'invitations';
const TABS: readonly { key: Tab; label: string }[] = [
  { key: 'members', label: 'Hội viên' },
  { key: 'applications', label: 'Hồ sơ gia nhập' },
  { key: 'invitations', label: 'Lời mời' },
];
const isTab = (value: string | null): value is Tab => TABS.some((t) => t.key === value);

interface Page<T> {
  items: T[];
  total: number;
}
interface MemberRow {
  membershipId: string;
  companyId: string;
  companyName: string | null;
  packageName: string | null;
  status: string;
  startsAt: string | null;
  endsAt: string | null;
  /** The platform asked the company for documents again (no details are shared with the association). */
  underReverification?: boolean;
  /** The platform suspended the company itself, whatever its membership says. */
  companySuspended?: boolean;
}
interface ApplicationRow {
  applicationId: string;
  companyId: string;
  companyName: string | null;
  invitationId: string | null;
  status: string;
  submittedAt: string | null;
  /** Review deadline: the end of the 30th day after sending. */
  expiresAt: string | null;
  reviewedAt: string | null;
}

const MEMBER_FILTERS: readonly (readonly [value: string, label: string])[] = [
  ['', 'Tất cả'],
  ...['PENDING_FEE', 'ACTIVE'].map((value) => [value, membershipStatus[value] ?? value] as const),
  [EXPIRING, 'Hết hạn trong 7 ngày'],
  ...['EXPIRED', 'SUSPENDED', 'CANCELLED'].map(
    (value) => [value, membershipStatus[value] ?? value] as const,
  ),
];
const MEMBER_STATUSES = MEMBER_FILTERS.map(([value]) => value).filter(Boolean);
const APPLICATION_STATUSES = Object.keys(applicationStatus);
const APPLICATION_FILTERS: readonly (readonly [value: string, label: string])[] = [
  ['', 'Tất cả'],
  ...Object.entries(applicationStatus).map(([value, s]) => [value, s.label] as const),
];
/** The result of a decision taken on a request's page, shown once back on the list. */
const noticeOf = (state: unknown) =>
  state && typeof state === 'object' && 'notice' in state && typeof state.notice === 'string'
    ? state.notice
    : null;

/**
 * `/association/memberships`: one place for the membership lifecycle of the association: invitations, join
 * applications awaiting review and members. Each stage keeps its own table; a member opens its management page.
 */
export function AssociationMembersPage() {
  const { accessContext } = useAuth();
  const tenantId = accessContext.status === 'resolved' ? accessContext.scopeId : null;
  const [params] = useSearchParams();
  const requested = params.get('tab');
  const tab: Tab = isTab(requested) ? requested : 'members';
  const [inviting, setInviting] = useState(false);

  if (!tenantId) return <Alert>Chỉ quản trị hiệp hội xem được hội viên của hiệp hội.</Alert>;
  const label = TABS.find((t) => t.key === tab)?.label ?? 'Hội viên';
  return (
    <ManagementWorkspace
      category="Hội viên"
      icon="members"
      header={
        <PageHeader
          title={label}
          description="Theo dõi doanh nghiệp từ lúc được mời, nộp hồ sơ gia nhập đến khi trở thành hội viên."
        />
      }
    >
      {tab === 'members' ? <MembersTab key={tenantId} tenantId={tenantId} /> : null}
      {tab === 'applications' ? <ApplicationsTab key={tenantId} tenantId={tenantId} /> : null}
      {tab === 'invitations' ? (
        <InvitationsPanel inviting={inviting} onInvitingChange={setInviting} />
      ) : null}
    </ManagementWorkspace>
  );
}

function MembersTab({ tenantId }: { tenantId: string }) {
  const navigate = useNavigate();
  const { status, search, page, pageSize, back, ...filters } = useListState(MEMBER_STATUSES);
  const memberPath = (m: MemberRow) =>
    `/association/memberships/${encodeURIComponent(m.membershipId)}${back}`;
  const list = useResource<Page<MemberRow>>(
    (signal) =>
      membershipApi.memberships<Page<MemberRow>>(
        { association: true, scopeId: tenantId },
        {
          ...(status === EXPIRING ? expiringMembersQuery() : { status: status || null }),
          search: search || null,
          page,
          pageSize,
        },
        signal,
      ),
    [tenantId, status, search, page, pageSize],
  );
  const items = list.data?.items ?? [];
  const columns: Column<MemberRow>[] = [
    {
      header: 'Doanh nghiệp',
      cell: (m) => (
        <Link to={memberPath(m)} className="font-semibold text-fg hover:text-primary">
          {m.companyName ?? 'Doanh nghiệp'}
        </Link>
      ),
    },
    {
      header: 'Gói',
      hideOnMobile: true,
      cell: (m) => m.packageName ?? <span className="text-fg-muted">Chưa chọn</span>,
    },
    {
      header: 'Kỳ hội viên',
      hideOnMobile: true,
      cell: (m) =>
        m.startsAt && m.endsAt ? (
          <span className="text-fg-secondary tabular-nums">
            {formatDate(m.startsAt)} – {formatDate(m.endsAt)}
          </span>
        ) : (
          '—'
        ),
    },
    {
      header: 'Trạng thái',
      cell: (m) => (
        <div className="flex flex-wrap items-center gap-1.5">
          <StatusBadge
            label={membershipStatus[m.status] ?? m.status}
            tone={membershipStatusTone[m.status] ?? 'neutral'}
          />
          <CompanyStandingBadges
            suspended={m.companySuspended === true}
            underReverification={m.underReverification === true}
          />
        </div>
      ),
    },
    {
      header: 'Thao tác',
      align: 'right',
      cell: (m) => (
        <Link
          to={memberPath(m)}
          aria-label={`Quản lý hội viên ${m.companyName ?? ''}`.trim()}
          title="Quản lý hội viên"
          className="inline-grid size-8 place-items-center rounded-lg text-fg-secondary hover:bg-subtle hover:text-fg"
        >
          <Icon name="chevronRight" className="h-[18px] w-[18px]" />
        </Link>
      ),
    },
  ];
  return (
    <>
      {list.error ? <ResourceFeedback {...list} /> : null}
      <ListPanel label="Danh sách hội viên">
        <FilterTabs
          label="Trạng thái hội viên"
          options={MEMBER_FILTERS}
          value={status}
          onChange={filters.setStatus}
        />
        <ListToolbar>
          <SearchBox
            label="Tìm hội viên"
            placeholder="Tên doanh nghiệp"
            value={search}
            onSearch={filters.setSearch}
          />
        </ListToolbar>
        {!list.data ? (
          list.error ? null : (
            <LoadingBlock />
          )
        ) : items.length === 0 ? (
          <EmptyBlock
            icon="members"
            title={status || search ? 'Không có hội viên phù hợp' : 'Chưa có hội viên nào'}
          />
        ) : (
          <DataTable
            caption="Hội viên"
            columns={columns}
            rows={items}
            rowKey={(m) => m.membershipId}
            onRowClick={(m) => void navigate(memberPath(m))}
          />
        )}
        {list.data ? (
          <div className="border-t border-border">
            <Pagination
              page={page}
              totalPages={Math.ceil(list.data.total / pageSize)}
              totalCount={list.data.total}
              disabled={list.loading}
              onPageChange={filters.setPage}
              pageSize={pageSize}
              onPageSizeChange={filters.setPageSize}
            />
          </div>
        ) : null}
      </ListPanel>
    </>
  );
}

function ApplicationsTab({ tenantId }: { tenantId: string }) {
  const { status, search, page, pageSize, back, ...filters } = useListState(
    APPLICATION_STATUSES,
    'SUBMITTED',
  );
  const notice = noticeOf(useLocation().state);
  const list = useResource<Page<ApplicationRow>>(
    (signal) =>
      applicationApi.list<Page<ApplicationRow>>(
        { association: true, scopeId: tenantId },
        { status: status || null, search: search || null, page, pageSize },
        signal,
      ),
    [tenantId, status, search, page, pageSize],
  );
  const items = list.data?.items ?? [];
  const href = (a: ApplicationRow) =>
    `/association/membership-applications/${encodeURIComponent(a.applicationId)}${back}`;
  const columns: Column<ApplicationRow>[] = [
    {
      header: 'Doanh nghiệp',
      cell: (a) => (
        <Link to={href(a)} className="font-semibold text-fg hover:text-primary">
          {a.companyName ?? 'Doanh nghiệp'}
        </Link>
      ),
    },
    {
      header: 'Nguồn',
      hideOnMobile: true,
      cell: (a) => (a.invitationId ? 'Từ lời mời' : 'Tự đăng ký'),
    },
    {
      header: 'Ngày nộp',
      hideOnMobile: true,
      cell: (a) => <span className="tabular-nums">{formatDate(a.submittedAt) ?? '—'}</span>,
    },
    {
      header: 'Hạn xét duyệt',
      hideOnMobile: true,
      cell: (a) => (
        <span className="tabular-nums">
          {a.status === 'SUBMITTED' ? (formatDate(a.expiresAt) ?? '—') : '—'}
        </span>
      ),
    },
    {
      header: 'Trạng thái',
      cell: (a) => (
        <StatusBadge
          label={applicationStatus[a.status]?.label ?? a.status}
          tone={applicationStatus[a.status]?.tone ?? 'neutral'}
        />
      ),
    },
    {
      header: 'Thao tác',
      align: 'right',
      cell: (a) =>
        a.status === 'SUBMITTED' ? (
          <Link to={href(a)}>
            <Button variant="primary">Xem và duyệt</Button>
          </Link>
        ) : (
          <Link
            to={href(a)}
            aria-label={`Chi tiết hồ sơ ${a.companyName ?? ''}`}
            title="Chi tiết"
            className="inline-grid size-8 place-items-center rounded-lg text-fg-secondary hover:bg-subtle hover:text-fg"
          >
            <Icon name="chevronRight" className="h-[18px] w-[18px]" />
          </Link>
        ),
    },
  ];
  return (
    <>
      {notice ? <Alert tone="success">{notice}</Alert> : null}
      {list.error ? <ResourceFeedback {...list} /> : null}
      <ListPanel label="Hồ sơ gia nhập">
        <FilterTabs
          label="Trạng thái hồ sơ"
          options={APPLICATION_FILTERS}
          value={status}
          onChange={filters.setStatus}
        />
        <ListToolbar>
          <SearchBox
            label="Tìm doanh nghiệp"
            placeholder="Tên doanh nghiệp"
            value={search}
            onSearch={filters.setSearch}
          />
        </ListToolbar>
        {!list.data ? (
          list.error ? null : (
            <LoadingBlock />
          )
        ) : items.length === 0 ? (
          <EmptyBlock
            icon="members"
            title={
              status === 'SUBMITTED' && !search
                ? 'Không có hồ sơ chờ duyệt'
                : 'Không có hồ sơ phù hợp'
            }
          />
        ) : (
          <>
            <DataTable
              caption="Hồ sơ gia nhập"
              columns={columns}
              rows={items}
              rowKey={(a) => a.applicationId}
              rowHref={href}
            />
            <div className="border-t border-border">
              <Pagination
                page={page}
                totalPages={Math.ceil(list.data.total / pageSize)}
                totalCount={list.data.total}
                disabled={list.loading}
                onPageChange={filters.setPage}
                pageSize={pageSize}
                onPageSizeChange={filters.setPageSize}
              />
            </div>
          </>
        )}
      </ListPanel>
    </>
  );
}
