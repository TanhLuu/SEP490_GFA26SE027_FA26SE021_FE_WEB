import { useState } from 'react';
import { useSearchParams } from 'react-router';
import { useAuth } from '@/core/auth';
import type { AppError } from '@/core/errors';
import { useResource } from '@/shared/hooks/useResource';
import {
  Alert,
  Button,
  DataTable,
  EmptyBlock,
  PageHeader,
  FilterChips,
  StatusBadge,
  TextField,
  type Column,
  type StatusTone,
} from '@/shared/ui';
import { PageControls } from '@/shared/ui/RecordView';
import { formatDate } from '@/shared/utils/formatMoney';
import { associationPath } from '../model/membershipContracts';
import { InvitationsPanel } from './InvitationsPage';
import { RecordPreviewLayout } from '@/shared/ui/RecordPreview';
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
const filters = (map: Record<string, { label: string }>, keys: string[]) => [
  { value: '', label: 'Tất cả' },
  ...keys.map((value) => ({ value, label: map[value]?.label ?? value })),
];
const failure = (error: AppError | undefined) =>
  error ? <Alert tone="danger">{error.message}</Alert> : null;

/**
 * `/association/memberships`: one place for the membership lifecycle of the association: invitations, join
 * applications awaiting review and members. Each stage keeps its own table; selected records open beside their list; full management links remain available.
 */
export function AssociationMembersPage() {
  const { accessContext } = useAuth();
  const tenantId = accessContext.status === 'resolved' ? accessContext.scopeId : null;
  const [params, setParams] = useSearchParams();
  const requested = params.get('tab');
  const tab: Tab = isTab(requested) ? requested : 'members';
  const [inviting, setInviting] = useState(false);
  const base = tenantId ? associationPath(tenantId) : null;
  // Counts on the tabs show what still needs attention.
  const members = useResource<Page<unknown>>(base && `${base}/memberships`, {
    page: 1,
    pageSize: 1,
  });
  const waiting = useResource<Page<unknown>>(base && `${base}/membership-applications`, {
    status: 'SUBMITTED',
    page: 1,
    pageSize: 1,
  });
  const open = useResource<Page<unknown>>(base && `${base}/membership-invitations`, {
    status: 'PENDING',
    page: 1,
    pageSize: 1,
  });
  const counts: Record<Tab, number | undefined> = {
    members: members.data?.total,
    applications: waiting.data?.total,
    invitations: open.data?.total,
  };
  const select = (key: Tab) => setParams(key === 'members' ? {} : { tab: key }, { replace: true });

  if (!tenantId) return <Alert>Chỉ quản trị hiệp hội xem được hội viên của hiệp hội.</Alert>;
  return (
    <div className="flex w-full flex-col gap-5">
      <PageHeader
        title="Hội viên"
        description="Theo dõi doanh nghiệp từ lúc được mời, nộp hồ sơ gia nhập đến khi trở thành hội viên."
        actions={
          <Button
            onClick={() => {
              select('invitations');
              setInviting(true);
            }}
          >
            Mời doanh nghiệp
          </Button>
        }
      />
      <div
        role="tablist"
        aria-label="Hội viên"
        className="flex flex-wrap gap-1 self-start rounded-2xl bg-primary-subtle p-1.5"
      >
        {TABS.map(({ key, label }) => (
          <button
            key={key}
            role="tab"
            type="button"
            aria-selected={tab === key}
            className={[
              'inline-flex h-10 items-center gap-2 rounded-xl px-4 text-body transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus',
              tab === key
                ? 'bg-surface font-semibold text-fg shadow-sm'
                : 'font-medium text-fg-secondary hover:text-fg',
            ].join(' ')}
            onClick={() => select(key)}
          >
            {label}
            {counts[key] ? (
              <>
                {' '}
                <span
                  className={`inline-flex min-w-6 items-center justify-center rounded-pill px-1.5 text-caption font-semibold ${tab === key ? 'bg-primary text-fg-on-action' : 'bg-surface text-fg'}`}
                >
                  <span className="sr-only">(</span>
                  {counts[key]}
                  <span className="sr-only">)</span>
                </span>
              </>
            ) : null}
          </button>
        ))}
      </div>
      <div role="tabpanel" aria-label={TABS.find((t) => t.key === tab)?.label}>
        {tab === 'members' ? <MembersTab key={tenantId} tenantId={tenantId} /> : null}
        {tab === 'applications' ? <ApplicationsTab key={tenantId} tenantId={tenantId} /> : null}
        {tab === 'invitations' ? (
          <InvitationsPanel
            association
            inviting={inviting}
            onInvitingChange={(value) => {
              setInviting(value);
              if (!value) open.reload();
            }}
          />
        ) : null}
      </div>
    </div>
  );
}

function MembersTab({ tenantId }: { tenantId: string }) {
  const [selected, setSelected] = useState<string | null>(null);
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const list = useResource<Page<MemberRow>>(`${associationPath(tenantId)}/memberships`, {
    status: status || null,
    page,
    pageSize: 20,
  });
  const items = list.data?.items ?? [];
  const columns: Column<MemberRow>[] = [
    {
      header: 'Doanh nghiệp',
      cell: (m) => (
        <button
          type="button"
          className="text-left font-medium text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
          aria-expanded={selected === m.membershipId}
          onClick={() => setSelected(m.membershipId)}
        >
          {m.companyName ?? 'Doanh nghiệp'}
        </button>
      ),
    },
    {
      header: 'Xác minh',
      hideOnMobile: true,
      cell: (m) =>
        m.underReverification ? (
          <span title="Quản trị nền tảng đang yêu cầu doanh nghiệp nộp lại giấy tờ.">
            <StatusBadge label="Đang xác minh lại" tone="warning" />
          </span>
        ) : (
          <span className="text-fg-muted">—</span>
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
        m.startsAt && m.endsAt
          ? `${formatDate(m.startsAt) ?? ''} – ${formatDate(m.endsAt) ?? ''}`
          : '—',
    },
    { header: 'Trạng thái', cell: (m) => badge(MEMBER_STATUS, m.status) },
    {
      header: 'Thao tác',
      align: 'right',
      cell: (m) => (
        <Button variant="ghost" onClick={() => setSelected(m.membershipId)}>
          Xem hồ sơ
        </Button>
      ),
    },
  ];
  return (
    <RecordPreviewLayout
      preview={
        selected ? (
          <MemberRecordPreview
            key={`${tenantId}:${selected}`}
            tenantId={tenantId}
            id={selected}
            kind="member"
            onClose={() => setSelected(null)}
          />
        ) : null
      }
    >
      <div className="flex flex-col gap-4">
        {failure(list.error)}
        <FilterChips
          label="Trạng thái"
          options={filters(MEMBER_STATUS, Object.keys(MEMBER_STATUS))}
          value={status}
          onChange={(value) => {
            setSelected(null);
            setStatus(value);
            setPage(1);
          }}
        />
        {list.data && items.length === 0 ? (
          <EmptyBlock
            icon="members"
            title={status ? 'Không có hội viên ở trạng thái này.' : 'Chưa có hội viên nào.'}
          />
        ) : null}
        {items.length > 0 ? (
          <div className="rounded-xl border border-border bg-surface shadow-card">
            <DataTable
              caption="Hội viên"
              selectedRowKey={selected}
              columns={columns}
              rows={items}
              rowKey={(m) => m.membershipId}
            />
          </div>
        ) : null}
        {list.data && list.data.total > 20 ? (
          <PageControls
            page={page}
            total={list.data.total}
            onPage={(value) => {
              setSelected(null);
              setPage(value);
            }}
            disabled={list.loading}
          />
        ) : null}
      </div>
    </RecordPreviewLayout>
  );
}

function ApplicationsTab({ tenantId }: { tenantId: string }) {
  const [selected, setSelected] = useState<string | null>(null);
  const [status, setStatus] = useState('SUBMITTED');
  const [draft, setDraft] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const list = useResource<Page<ApplicationRow>>(
    `${associationPath(tenantId)}/membership-applications`,
    {
      status: status || null,
      search: search || null,
      page,
      pageSize: 20,
    },
  );
  const items = list.data?.items ?? [];
  const columns: Column<ApplicationRow>[] = [
    {
      header: 'Doanh nghiệp',
      cell: (a) => (
        <button
          type="button"
          className="text-left font-medium text-primary hover:underline"
          aria-expanded={selected === a.applicationId}
          onClick={() => setSelected(a.applicationId)}
        >
          {a.companyName ?? 'Doanh nghiệp'}
        </button>
      ),
    },
    {
      header: 'Nguồn',
      hideOnMobile: true,
      cell: (a) => (a.invitationId ? 'Từ lời mời' : 'Tự đăng ký'),
    },
    { header: 'Ngày nộp', hideOnMobile: true, cell: (a) => formatDate(a.submittedAt) ?? '—' },
    { header: 'Trạng thái', cell: (a) => badge(APPLICATION_STATUS, a.status) },
    {
      header: 'Thao tác',
      align: 'right',
      cell: (a) => (
        <Button
          variant={a.status === 'SUBMITTED' ? 'primary' : 'ghost'}
          onClick={() => setSelected(a.applicationId)}
        >
          {a.status === 'SUBMITTED' ? 'Xem và duyệt' : 'Chi tiết'}
        </Button>
      ),
    },
  ];
  return (
    <RecordPreviewLayout
      preview={
        selected ? (
          <MemberRecordPreview
            key={`${tenantId}:${selected}`}
            tenantId={tenantId}
            id={selected}
            kind="application"
            onClose={() => setSelected(null)}
          />
        ) : null
      }
    >
      <div className="flex flex-col gap-4">
        {failure(list.error)}
        <div className="flex flex-wrap items-end gap-3">
          <div className="w-full">
            <FilterChips
              label="Trạng thái"
              options={filters(APPLICATION_STATUS, [
                'SUBMITTED',
                'APPROVED',
                'REJECTED',
                'WITHDRAWN',
              ])}
              value={status}
              onChange={(value) => {
                setSelected(null);
                setStatus(value);
                setPage(1);
              }}
            />
          </div>
          <form
            className="flex flex-1 flex-wrap items-end gap-3"
            onSubmit={(e) => {
              e.preventDefault();
              setSelected(null);
              setSearch(draft.trim());
              setPage(1);
            }}
          >
            <div className="min-w-[14rem] flex-1">
              <TextField
                label="Tìm doanh nghiệp"
                maxLength={200}
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
              />
            </div>
            <Button type="submit" variant="outline">
              Tìm
            </Button>
          </form>
        </div>
        {list.data && items.length === 0 ? (
          <EmptyBlock
            icon="members"
            title={
              status === 'SUBMITTED' && !search
                ? 'Không có hồ sơ chờ duyệt.'
                : 'Không có hồ sơ phù hợp.'
            }
          />
        ) : null}
        {items.length > 0 ? (
          <div className="rounded-xl border border-border bg-surface shadow-card">
            <DataTable
              caption="Hồ sơ gia nhập"
              selectedRowKey={selected}
              columns={columns}
              rows={items}
              rowKey={(a) => a.applicationId}
            />
          </div>
        ) : null}
        {list.data && list.data.total > 20 ? (
          <PageControls
            page={page}
            total={list.data.total}
            onPage={(value) => {
              setSelected(null);
              setPage(value);
            }}
            disabled={list.loading}
          />
        ) : null}
      </div>
    </RecordPreviewLayout>
  );
}
