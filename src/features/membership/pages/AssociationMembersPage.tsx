import { useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { useAuth } from '@/core/auth';
import type { AppError } from '@/core/errors';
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
  type StatusTone,
} from '@/shared/ui';
import { ManagementWorkspace } from '@/shared/ui/ManagementWorkspace';
import { FilterTabs, ListPanel, ListToolbar, SearchInput } from '@/shared/ui/ListToolbar';
import { formatDate } from '@/shared/utils/formatMoney';
import { applicationApi, membershipApi } from '../api/membershipApi';
import { InvitationsPanel } from './InvitationsPage';
import { MemberRecordPreview } from '../components/MemberRecordPreview';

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
}
interface ApplicationRow {
  applicationId: string;
  companyId: string;
  companyName: string | null;
  invitationId: string | null;
  status: string;
  submittedAt: string | null;
  reviewedAt: string | null;
}

const MEMBER_STATUS: Record<string, { label: string; tone: StatusTone }> = {
  PENDING_FEE: { label: 'Chờ đóng phí', tone: 'warning' },
  ACTIVE: { label: 'Đang hoạt động', tone: 'success' },
  SUSPENDED: { label: 'Tạm ngưng', tone: 'danger' },
  EXPIRED: { label: 'Hết hạn', tone: 'neutral' },
  CANCELLED: { label: 'Đã hủy', tone: 'neutral' },
};
const APPLICATION_STATUS: Record<string, { label: string; tone: StatusTone }> = {
  SUBMITTED: { label: 'Chờ duyệt', tone: 'warning' },
  APPROVED: { label: 'Đã duyệt', tone: 'success' },
  REJECTED: { label: 'Từ chối', tone: 'danger' },
  WITHDRAWN: { label: 'Đã rút', tone: 'neutral' },
  DRAFT: { label: 'Bản nháp', tone: 'neutral' },
};
const badge = (map: Record<string, { label: string; tone: StatusTone }>, status: string) => {
  const s = map[status] ?? { label: status, tone: 'neutral' as StatusTone };
  return <StatusBadge label={s.label} tone={s.tone} />;
};
const filters = (map: Record<string, { label: string }>, keys: string[]) =>
  [['', 'Tất cả'], ...keys.map((value) => [value, map[value]?.label ?? value])] as [
    string,
    string,
  ][];
const failure = (error: AppError | undefined) =>
  error ? <Alert tone="danger">{error.message}</Alert> : null;

/**
 * `/association/memberships`: one place for the membership lifecycle of the association: invitations, join
 * applications awaiting review and members. Each stage keeps its own table; selected member records open in a modal; full management links remain available.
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
        <InvitationsPanel association inviting={inviting} onInvitingChange={setInviting} />
      ) : null}
    </ManagementWorkspace>
  );
}

function MembersTab({ tenantId }: { tenantId: string }) {
  const [selected, setSelected] = useState<string | null>(null);
  const [status, setStatus] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const list = useResource<Page<MemberRow>>(
    (signal) =>
      membershipApi.memberships<Page<MemberRow>>(
        { association: true, scopeId: tenantId },
        { status: status || null, page, pageSize },
        signal,
      ),
    [tenantId, status, page, pageSize],
  );
  const term = search.trim().toLocaleLowerCase('vi-VN');
  const items = (list.data?.items ?? []).filter(
    (m) => !term || (m.companyName ?? '').toLocaleLowerCase('vi-VN').includes(term),
  );
  const columns: Column<MemberRow>[] = [
    {
      header: 'Doanh nghiệp',
      cell: (m) => (
        <button
          type="button"
          className="text-left font-semibold text-fg hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
          aria-expanded={selected === m.membershipId}
          onClick={() => setSelected(m.membershipId)}
        >
          {m.companyName ?? 'Doanh nghiệp'}
        </button>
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
          {badge(MEMBER_STATUS, m.status)}
          {m.underReverification ? (
            <span title="Quản trị nền tảng đang yêu cầu doanh nghiệp nộp lại giấy tờ.">
              <StatusBadge label="Đang xác minh lại" tone="warning" />
            </span>
          ) : null}
        </div>
      ),
    },
    {
      header: 'Thao tác',
      align: 'right',
      cell: (m) => (
        <button
          type="button"
          onClick={() => setSelected(m.membershipId)}
          aria-label={`Xem hồ sơ ${m.companyName ?? 'hội viên'}`}
          title="Xem hồ sơ"
          className="inline-grid size-8 place-items-center rounded-lg text-fg-secondary hover:bg-subtle hover:text-fg"
        >
          <Icon name="chevronRight" className="h-[18px] w-[18px]" />
        </button>
      ),
    },
  ];
  return (
    <>
      {failure(list.error)}
      <ListPanel label="Danh sách hội viên">
        <FilterTabs
          label="Trạng thái hội viên"
          options={filters(MEMBER_STATUS, Object.keys(MEMBER_STATUS))}
          value={status}
          onChange={(value) => {
            setSelected(null);
            setStatus(value);
            setPage(1);
          }}
        />
        <ListToolbar>
          <SearchInput
            label="Tìm hội viên trong trang này"
            placeholder="Tên doanh nghiệp"
            value={search}
            onChange={setSearch}
          />
        </ListToolbar>
        {!list.data ? (
          list.error ? null : (
            <LoadingBlock />
          )
        ) : items.length === 0 ? (
          <EmptyBlock
            icon="members"
            title={status || term ? 'Không có hội viên phù hợp' : 'Chưa có hội viên nào'}
          />
        ) : (
          <>
            <DataTable
              caption="Hội viên"
              selectedRowKey={selected}
              columns={columns}
              rows={items}
              rowKey={(m) => m.membershipId}
              onRowClick={(m) => setSelected(m.membershipId)}
            />
            <div className="border-t border-border">
              <Pagination
                page={page}
                totalPages={Math.ceil(list.data.total / pageSize)}
                totalCount={list.data.total}
                disabled={list.loading}
                onPageChange={(value) => {
                  setSelected(null);
                  setPage(value);
                }}
                pageSize={pageSize}
                onPageSizeChange={(size) => {
                  setPageSize(size);
                  setPage(1);
                }}
              />
            </div>
          </>
        )}
      </ListPanel>
      {selected ? (
        <MemberRecordPreview
          key={`${tenantId}:${selected}`}
          tenantId={tenantId}
          id={selected}
          kind="member"
          onClose={() => setSelected(null)}
        />
      ) : null}
    </>
  );
}

function ApplicationsTab({ tenantId }: { tenantId: string }) {
  const [status, setStatus] = useState('SUBMITTED');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const list = useResource<Page<ApplicationRow>>(
    (signal) =>
      applicationApi.list<Page<ApplicationRow>>(
        { association: true, scopeId: tenantId },
        { status: status || null, search: search.trim() || null, page, pageSize },
        signal,
      ),
    [tenantId, status, search.trim(), page, pageSize],
  );
  const items = list.data?.items ?? [];
  const href = (a: ApplicationRow) =>
    `/association/membership-applications/${encodeURIComponent(a.applicationId)}`;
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
    { header: 'Trạng thái', cell: (a) => badge(APPLICATION_STATUS, a.status) },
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
      {failure(list.error)}
      <ListPanel label="Hồ sơ gia nhập">
        <FilterTabs
          label="Trạng thái hồ sơ"
          options={filters(APPLICATION_STATUS, ['SUBMITTED', 'APPROVED', 'REJECTED', 'WITHDRAWN'])}
          value={status}
          onChange={(value) => {
            setStatus(value);
            setPage(1);
          }}
        />
        <ListToolbar>
          <SearchInput
            label="Tìm doanh nghiệp"
            placeholder="Tên doanh nghiệp"
            maxLength={200}
            value={search}
            onChange={(value) => {
              setSearch(value);
              setPage(1);
            }}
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
              status === 'SUBMITTED' && !search.trim()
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
                onPageChange={setPage}
                pageSize={pageSize}
                onPageSizeChange={(size) => {
                  setPageSize(size);
                  setPage(1);
                }}
              />
            </div>
          </>
        )}
      </ListPanel>
    </>
  );
}
