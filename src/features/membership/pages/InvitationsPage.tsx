import { useState } from 'react';
import { useNavigate } from 'react-router';
import { useAuth } from '@/core/auth';

import { EntityName } from '@/features/directory';
import { useResource } from '@/shared/hooks/useResource';

import type { ServerPage } from '@/shared/types/serverRecords';
import {
  Alert,
  Button,
  DataTable,
  EmptyBlock,
  Icon,
  ConfirmDialog,
  SelectField,
  StatusBadge,
  type Column,
  type StatusTone,
} from '@/shared/ui';
import { ConfirmAction, PageControls } from '@/shared/ui/RecordView';
import { Pagination } from '@/shared/ui';
import { FilterTabs, ListPanel, ListToolbar } from '@/shared/ui/ListToolbar';
import { formatDate } from '@/shared/utils/formatMoney';
import { invitationApi } from '../api/membershipApi';
import { InviteCompanyDialog } from '../components/InviteCompanyDialog';
import { errorText } from '../model/invitationForm';

interface Invitation {
  invitation: {
    invitationId: string;
    tenantId: string;
    companyId: string;
    status: string;
    expiresAt: string | null;
    createdAt: string;
    respondedAt: string | null;
  };
  effectiveStatus: string;
  companyName?: string | null;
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
  const [pageSize, setPageSize] = useState(20);
  const [notice, setNotice] = useState<string>();
  const [accepting, setAccepting] = useState<string | null>(null);
  const scope = { association, scopeId: scopeId ?? '' };
  const list = useResource<ServerPage<Invitation>>(
    scopeId
      ? (signal) =>
          invitationApi.list<ServerPage<Invitation>>(
            scope,
            { status: status || null, page, pageSize: association ? pageSize : 20 },
            signal,
          )
      : null,
    [association, scopeId, status, page, pageSize],
  );
  const items = list.data?.items ?? [];

  async function respond(id: string, action: 'cancel' | 'accept' | 'decline') {
    if (!scopeId) return;
    const result = await list.mutate((context) =>
      invitationApi.respond(scope, id, action, context),
    );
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

  const inviteDialog =
    association && scopeId ? (
      <InviteCompanyDialog
        open={inviting}
        tenantId={scopeId}
        onClose={() => onInvitingChange?.(false)}
        onInvited={(name) => {
          setNotice(`Đã gửi lời mời tới ${name}.`);
          list.reload();
        }}
      />
    ) : null;

  if (association)
    return (
      <div className="flex flex-col gap-4">
        {notice ? <Alert tone="success">{notice}</Alert> : null}
        {list.error ? <Alert tone="danger">{errorText(list.error)}</Alert> : null}
        <ListPanel label="Lời mời hội viên">
          <FilterTabs
            label="Trạng thái lời mời"
            value={status}
            options={FILTERS.map((item) => [item.value, item.label] as const)}
            onChange={(value) => {
              setStatus(value);
              setPage(1);
            }}
          />
          <ListToolbar>
            <p className="text-[13.5px] text-fg-secondary">
              Mời doanh nghiệp đang hoạt động gia nhập hiệp hội.
            </p>
            <div className="ml-auto">
              <Button variant="primary" onClick={() => onInvitingChange?.(true)}>
                <Icon name="plus" className="h-4 w-4" />
                Mời doanh nghiệp
              </Button>
            </div>
          </ListToolbar>
          {list.data && items.length === 0 ? (
            <EmptyBlock
              icon="members"
              title={status ? 'Không có lời mời ở trạng thái này.' : 'Chưa có lời mời nào.'}
            />
          ) : !list.data ? (
            <p role="status" className="px-4 py-6 text-body text-fg-muted">
              Đang tải lời mời…
            </p>
          ) : (
            <>
              <DataTable
                caption="Lời mời hội viên"
                columns={columns}
                rows={items}
                rowKey={(r) => r.invitation.invitationId}
              />
              <div className="border-t border-border">
                <Pagination
                  page={page}
                  totalPages={Math.ceil(list.data.total / pageSize)}
                  totalCount={list.data.total}
                  disabled={list.loading || list.busy}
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
        {inviteDialog}
      </div>
    );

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
    </div>
  );
}
