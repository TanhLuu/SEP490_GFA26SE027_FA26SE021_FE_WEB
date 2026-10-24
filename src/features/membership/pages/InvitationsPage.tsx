import { useEffect, useId, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router';
import { apiRequest } from '@/core/api';
import { useAuth } from '@/core/auth';
import { normalizeError, type AppError } from '@/core/errors';
import { EntityName } from '@/features/directory/components/DisplayNames';
import { useResource } from '@/shared/hooks/useResource';
import { useSubmitAction } from '@/shared/hooks/useSubmitAction';
import type { ServerPage } from '@/shared/types/serverRecords';
import {
  Alert,
  Button,
  DataTable,
  EmptyBlock,
  Icon,
  FormDialog,
  ConfirmDialog,
  SelectField,
  StatusBadge,
  TextField,
  type Column,
  type StatusTone,
} from '@/shared/ui';
import { ConfirmAction, PageControls } from '@/shared/ui/RecordView';
import { formatDate, formatMoney } from '@/shared/utils/formatMoney';
import { associationPath, companyLookupPath, ownerPath } from '../model/membershipContracts';

interface Invitation {
  invitation: {
    invitationId: string;
    tenantId: string;
    companyId: string;
    proposedPackageId: string | null;
    status: string;
    expiresAt: string | null;
    createdAt: string;
    respondedAt: string | null;
  };
  effectiveStatus: string;
  companyName?: string | null;
  proposedPackageName?: string | null;
}
interface CompanySuggestion {
  companyId: string;
  displayName: string;
  /** Masked unless the term is the exact address. */
  ownerEmail?: string | null;
  relationship?: 'MEMBER' | 'INVITED' | null;
}
interface PackageOption {
  packageId: string;
  name: string;
  price: number;
  billingCycle: string;
}

const STATUS: Record<string, { label: string; tone: StatusTone }> = {
  PENDING: { label: 'Đang chờ phản hồi', tone: 'warning' },
  ACCEPTED: { label: 'Đã chấp nhận', tone: 'success' },
  DECLINED: { label: 'Đã từ chối', tone: 'danger' },
  CANCELLED: { label: 'Đã hủy', tone: 'neutral' },
  EXPIRED: { label: 'Hết hạn', tone: 'neutral' },
};
const FILTERS = [
  { value: '', label: 'Tất cả' },
  ...Object.entries(STATUS).map(([value, s]) => ({ value, label: s.label })),
];
const ERRORS: Record<string, string> = {
  COMPANY_NOT_ACTIVE: 'Doanh nghiệp không còn hoạt động nên không mời được.',
  BUSINESS_OWNER_REQUIRED: 'Doanh nghiệp chưa có chủ tài khoản đang hoạt động để nhận lời mời.',
  PACKAGE_NOT_ACTIVE: 'Gói đề xuất đã ngừng bán. Chọn gói khác.',
  PACKAGE_NOT_FOUND: 'Không tìm thấy gói đề xuất.',
  INVALID_INVITATION_EXPIRY: 'Hạn phản hồi phải sau thời điểm hiện tại.',
  INVITATION_EXPIRED: 'Lời mời đã hết hạn.',
  INVITATION_NOT_FOUND: 'Không tìm thấy lời mời.',
  MEMBERSHIP_APPLICATION_ALREADY_EXISTS:
    'Đã có yêu cầu gia nhập. Mở tab Yêu cầu đã gửi để theo dõi.',
  MEMBERSHIP_ALREADY_EXISTS: 'Doanh nghiệp đã là hội viên của hiệp hội.',
};
const errorText = (error: AppError | undefined) =>
  error ? (ERRORS[error.code ?? ''] ?? error.message) : undefined;
const CYCLE: Record<string, string> = { MONTHLY: 'tháng', YEARLY: 'năm' };

/** Invitation list: the association invites ACTIVE companies (dialog controlled by the caller); the business accepts or declines. */
export function InvitationsPanel({
  association,
  inviting = false,
  onInvitingChange,
}: {
  association: boolean;
  inviting?: boolean;
  onInvitingChange?: (open: boolean) => void;
}) {
  const { accessContext } = useAuth();
  const scopeId = accessContext.status === 'resolved' ? accessContext.scopeId : null;
  const navigate = useNavigate();
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [notice, setNotice] = useState<string>();
  const [accepting, setAccepting] = useState<string | null>(null);
  const base = scopeId
    ? `${association ? associationPath(scopeId) : ownerPath(scopeId)}/membership-invitations`
    : null;
  const list = useResource<ServerPage<Invitation>>(base, {
    status: status || null,
    page,
    pageSize: 20,
  });
  const items = list.data?.items ?? [];

  async function respond(id: string, action: 'cancel' | 'accept' | 'decline') {
    if (!base) return;
    const result = await list.mutate(`${base}/${id}/${action}`, {});
    if (result.status !== 'success') return;
    if (action === 'accept') {
      const value = result.value as { application?: { application?: { applicationId?: string } } };
      const applicationId = value.application?.application?.applicationId;
      if (applicationId) void navigate(`/business/membership-applications/${applicationId}`);
    } else setNotice(action === 'cancel' ? 'Đã hủy lời mời.' : 'Đã từ chối lời mời.');
  }

  const actionsFor = (r: Invitation) =>
    r.effectiveStatus !== 'PENDING' ? null : association ? (
      <ConfirmAction
        title="Hủy lời mời"
        disabled={!list.writable}
        onConfirm={() => void respond(r.invitation.invitationId, 'cancel')}
      />
    ) : (
      <div className="flex flex-wrap justify-end gap-2">
        <Button disabled={!list.writable} onClick={() => setAccepting(r.invitation.invitationId)}>
          Chấp nhận lời mời và gửi yêu cầu gia nhập
        </Button>
        <ConfirmAction
          title="Từ chối lời mời"
          disabled={!list.writable}
          onConfirm={() => void respond(r.invitation.invitationId, 'decline')}
        />
      </div>
    );

  const columns: Column<Invitation>[] = [
    {
      header: association ? 'Doanh nghiệp' : 'Hiệp hội',
      cell: (r) => (
        <span className="font-medium">
          <EntityName
            kind={association ? 'company' : 'tenant'}
            id={association ? r.invitation.companyId : r.invitation.tenantId}
            name={association ? (r.companyName ?? undefined) : undefined}
          />
        </span>
      ),
    },
    {
      header: 'Gói đề xuất',
      cell: (r) => r.proposedPackageName ?? <span className="text-fg-muted">Không đề xuất</span>,
      hideOnMobile: true,
    },
    {
      header: 'Ngày mời',
      cell: (r) => formatDate(r.invitation.createdAt),
      hideOnMobile: true,
    },
    {
      header: 'Hạn phản hồi',
      cell: (r) => formatDate(r.invitation.expiresAt) ?? 'Không giới hạn',
      hideOnMobile: true,
    },
    {
      header: 'Trạng thái',
      cell: (r) => {
        const s = STATUS[r.effectiveStatus] ?? { label: r.effectiveStatus, tone: 'neutral' };
        return <StatusBadge label={s.label} tone={s.tone} />;
      },
    },
    {
      header: 'Thao tác',
      align: 'right',
      cell: actionsFor,
    },
  ];

  return (
    <div className="flex flex-col gap-6">
      <ConfirmDialog
        open={accepting !== null}
        title="Chấp nhận lời mời và gửi yêu cầu gia nhập"
        description="Hệ thống sẽ gửi hồ sơ doanh nghiệp đã được Super Admin duyệt tới hiệp hội. Bạn chỉ chọn gói và thanh toán sau khi hiệp hội chấp nhận."
        confirmLabel="Chấp nhận và gửi yêu cầu"
        confirmDisabled={!list.writable}
        busy={list.busy}
        onCancel={() => setAccepting(null)}
        onConfirm={() => {
          if (accepting) {
            const id = accepting;
            setAccepting(null);
            void respond(id, 'accept');
          }
        }}
      />
      {notice ? <Alert tone="success">{notice}</Alert> : null}
      {list.error ? <Alert tone="danger">{errorText(list.error)}</Alert> : null}
      <div className="biz-invitation-filters flex flex-wrap items-end justify-between gap-3">
        <div className="w-full sm:max-w-xs">
          <SelectField
            label="Trạng thái"
            options={FILTERS}
            value={status}
            onChange={(event) => {
              setStatus(event.target.value);
              setPage(1);
            }}
          />
        </div>
        {list.data ? (
          <p className="text-body text-fg-secondary">{list.data.total} lời mời</p>
        ) : null}
      </div>
      {list.data && items.length === 0 ? (
        <EmptyBlock
          icon="members"
          title={status ? 'Không có lời mời ở trạng thái này.' : 'Chưa có lời mời nào.'}
        />
      ) : null}
      {list.loading ? (
        <p role="status" className="text-body text-fg-muted">
          Đang tải lời mời…
        </p>
      ) : null}
      {items.length > 0 ? (
        association ? (
          <div className="rounded-xl border border-border bg-surface shadow-card">
            <DataTable
              caption="Lời mời hội viên"
              columns={columns}
              rows={items}
              rowKey={(r) => r.invitation.invitationId}
            />
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {items.map((item) => (
              <article
                key={item.invitation.invitationId}
                className="biz-membership-card biz-invitation-card flex flex-col gap-4 rounded-xl border border-border bg-surface p-5 shadow-card"
                data-status={item.effectiveStatus}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <h2 className="flex min-w-0 items-start gap-3 font-semibold">
                    <span className="biz-membership-icon" aria-hidden="true">
                      <Icon name="mail" className="h-5 w-5" />
                    </span>
                    <span className="min-w-0 break-words">
                      <EntityName kind="tenant" id={item.invitation.tenantId} />
                    </span>
                  </h2>
                  <StatusBadge
                    label={STATUS[item.effectiveStatus]?.label ?? 'Đang cập nhật'}
                    tone={STATUS[item.effectiveStatus]?.tone ?? 'neutral'}
                  />
                </div>
                <dl className="grid gap-3 text-body sm:grid-cols-2">
                  <div>
                    <dt className="text-caption text-fg-muted">Ngày mời</dt>
                    <dd>{formatDate(item.invitation.createdAt)}</dd>
                  </div>
                  <div>
                    <dt className="text-caption text-fg-muted">Hạn phản hồi</dt>
                    <dd>
                      {item.invitation.expiresAt
                        ? formatDate(item.invitation.expiresAt)
                        : 'Không giới hạn'}
                    </dd>
                  </div>
                  {item.proposedPackageName ? (
                    <div className="sm:col-span-2">
                      <dt className="text-caption text-fg-muted">Gói được đề xuất</dt>
                      <dd>{item.proposedPackageName}</dd>
                    </div>
                  ) : null}
                </dl>
                {item.effectiveStatus === 'PENDING' ? (
                  <div className="mt-auto border-t border-border pt-4">{actionsFor(item)}</div>
                ) : null}
              </article>
            ))}
          </div>
        )
      ) : null}
      {list.data && list.data.total > 20 ? (
        <PageControls
          page={page}
          total={list.data.total}
          onPage={setPage}
          disabled={list.loading || list.busy}
        />
      ) : null}
      {association && scopeId ? (
        <InviteCompanyDialog
          open={inviting}
          tenantId={scopeId}
          onClose={() => onInvitingChange?.(false)}
          onInvited={(name) => {
            setNotice(`Đã gửi lời mời tới ${name}.`);
            list.reload();
          }}
        />
      ) : null}
    </div>
  );
}

function InviteCompanyDialog({
  open,
  tenantId,
  onClose,
  onInvited,
}: {
  open: boolean;
  tenantId: string;
  onClose: () => void;
  onInvited: (companyName: string) => void;
}) {
  const action = useSubmitAction((signal, body: Record<string, unknown>) =>
    apiRequest(`${associationPath(tenantId)}/membership-invitations`, {
      method: 'POST',
      body,
      authenticated: true,
      signal,
    }),
  );
  return (
    <FormDialog
      open={open}
      title="Mời doanh nghiệp"
      description="Doanh nghiệp được mời sẽ nhận email và có thể chấp nhận để gửi hồ sơ gia nhập."
      busy={action.pending}
      onClose={onClose}
    >
      {open ? (
        <InviteForm
          tenantId={tenantId}
          pending={action.pending}
          onCancel={onClose}
          onSubmit={async (body, name) => {
            const outcome = await action.run(body);
            if (outcome.status === 'success') {
              onInvited(name);
              onClose();
              return undefined;
            }
            return outcome.status === 'error'
              ? errorText(normalizeError(outcome.error))
              : undefined;
          }}
        />
      ) : null}
    </FormDialog>
  );
}

function InviteForm({
  tenantId,
  pending,
  onCancel,
  onSubmit,
}: {
  tenantId: string;
  pending: boolean;
  onCancel: () => void;
  onSubmit: (body: Record<string, unknown>, name: string) => Promise<string | undefined>;
}) {
  // One id per opened form: a retried submit after a network error cannot create a second invitation.
  const [requestId] = useState(() => crypto.randomUUID());
  const [company, setCompany] = useState<CompanySuggestion | null>(null);
  const [packageId, setPackageId] = useState('');
  const [expiresOn, setExpiresOn] = useState('');
  const [error, setError] = useState<string>();
  const packages = useResource<ServerPage<PackageOption>>(
    `${associationPath(tenantId)}/membership-packages`,
    { status: 'ACTIVE', page: 1, pageSize: 100 },
  );
  // Earliest response deadline, as a local yyyy-mm-dd for the date input.
  const [tomorrow] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  });

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!company) return setError('Chọn doanh nghiệp cần mời.');
    if (expiresOn && expiresOn < tomorrow) return setError('Hạn phản hồi phải từ ngày mai trở đi.');
    setError(
      await onSubmit(
        {
          clientRequestId: requestId,
          companyId: company.companyId,
          proposedPackageId: packageId || null,
          // End of the chosen day in the administrator's time zone.
          expiresAt: expiresOn ? new Date(`${expiresOn}T23:59:59`).toISOString() : null,
        },
        company.displayName,
      ),
    );
  }

  return (
    <form
      className="flex flex-col gap-5"
      aria-label="Mời doanh nghiệp"
      onSubmit={(e) => void submit(e)}
    >
      {error ? <Alert tone="danger">{error}</Alert> : null}
      {company ? (
        <div className="flex items-center justify-between gap-3 rounded-lg border border-primary bg-primary-subtle px-4 py-3">
          <div className="min-w-0">
            <p className="text-caption text-fg-muted">Doanh nghiệp được mời</p>
            <p className="font-semibold text-fg">{company.displayName}</p>
            {company.ownerEmail ? (
              <p className="text-caption text-fg-secondary">{company.ownerEmail}</p>
            ) : null}
          </div>
          <Button variant="ghost" disabled={pending} onClick={() => setCompany(null)}>
            Đổi
          </Button>
        </div>
      ) : (
        <CompanyCombobox tenantId={tenantId} onSelect={setCompany} />
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        <SelectField
          label="Gói đề xuất"
          placeholder="Không đề xuất gói"
          hint="Doanh nghiệp vẫn có thể chọn gói khác khi gia nhập."
          options={(packages.data?.items ?? []).map((p) => ({
            value: p.packageId,
            label: `${p.name} · ${formatMoney(p.price) ?? ''}/${CYCLE[p.billingCycle] ?? p.billingCycle}`,
          }))}
          value={packageId}
          onChange={(e) => setPackageId(e.target.value)}
        />
        <TextField
          label="Hạn phản hồi"
          type="date"
          min={tomorrow}
          hint="Để trống nếu không giới hạn."
          value={expiresOn}
          onChange={(e) => setExpiresOn(e.target.value)}
        />
      </div>
      <div className="flex flex-wrap justify-end gap-3">
        <Button variant="ghost" disabled={pending} onClick={onCancel}>
          Hủy
        </Button>
        <Button type="submit" loading={pending} disabled={pending || !company}>
          Gửi lời mời
        </Button>
      </div>
    </form>
  );
}

const RELATION: Record<string, string> = {
  MEMBER: 'Đã là hội viên',
  INVITED: 'Đang có lời mời',
};

/** Suggestions appear while typing (name, legal name or owner email); members and open invitations cannot be picked. */
function CompanyCombobox({
  tenantId,
  onSelect,
}: {
  tenantId: string;
  onSelect: (company: CompanySuggestion) => void;
}) {
  const listId = useId();
  const [term, setTerm] = useState('');
  const [state, setState] = useState<{
    term: string;
    items: CompanySuggestion[];
    error?: string;
  }>({ term: '', items: [] });
  const query = term.trim();
  const ready = query.length >= 2;

  useEffect(() => {
    if (!ready) return;
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      apiRequest<ServerPage<CompanySuggestion>>(companyLookupPath(tenantId), {
        authenticated: true,
        signal: controller.signal,
        query: { search: query, page: 1, pageSize: 8 },
      })
        .then((page) => setState({ term: query, items: page.items }))
        .catch((error: unknown) => {
          if (!controller.signal.aborted)
            setState({ term: query, items: [], error: errorText(normalizeError(error)) });
        });
    }, 300);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [tenantId, query, ready]);

  const settled = ready && state.term === query;
  return (
    <div className="flex flex-col gap-2">
      <TextField
        label="Doanh nghiệp"
        required
        role="combobox"
        aria-expanded={settled && state.items.length > 0}
        aria-controls={listId}
        aria-autocomplete="list"
        autoComplete="off"
        placeholder="Nhập tên doanh nghiệp hoặc email chủ doanh nghiệp"
        hint="Nhập từ 2 ký tự. Chỉ doanh nghiệp đang hoạt động trên BizConnect mới được mời."
        maxLength={200}
        value={term}
        onChange={(e) => setTerm(e.target.value)}
      />
      {ready && !settled ? <p className="text-caption text-fg-muted">Đang tìm…</p> : null}
      {settled && state.error ? <Alert tone="danger">{state.error}</Alert> : null}
      {settled && !state.error && state.items.length === 0 ? (
        <p className="text-body text-fg-secondary">
          Không tìm thấy doanh nghiệp đang hoạt động phù hợp.
        </p>
      ) : null}
      {settled && state.items.length > 0 ? (
        <ul
          id={listId}
          role="listbox"
          aria-label="Gợi ý doanh nghiệp"
          className="max-h-72 divide-y divide-border overflow-y-auto rounded-lg border border-border bg-surface shadow-card"
        >
          {state.items.map((c) => {
            const blocked = c.relationship ? RELATION[c.relationship] : undefined;
            return (
              <li key={c.companyId} role="option" aria-selected={false} aria-disabled={!!blocked}>
                <button
                  type="button"
                  disabled={!!blocked}
                  onClick={() => onSelect(c)}
                  className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left hover:bg-subtle disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <span className="min-w-0">
                    <span className="block font-medium text-fg">{c.displayName}</span>
                    {c.ownerEmail ? (
                      <span className="block text-caption text-fg-secondary">{c.ownerEmail}</span>
                    ) : null}
                  </span>
                  {blocked ? <StatusBadge label={blocked} tone="neutral" /> : null}
                </button>
              </li>
            );
          })}
        </ul>
      ) : null}
    </div>
  );
}
