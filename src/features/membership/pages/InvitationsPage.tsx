import { useState } from 'react';
import { useAuth } from '@/core/auth';

import { EntityName } from '@/features/directory';
import { useListState } from '@/shared/hooks/useListState';
import { useResource } from '@/shared/hooks/useResource';

import type { ServerPage } from '@/shared/types/serverRecords';
import {
  Alert,
  Button,
  DataTable,
  EmptyBlock,
  Icon,
  StatusBadge,
  type Column,
  type StatusTone,
} from '@/shared/ui';
import { ConfirmAction, ResourceFeedback } from '@/shared/ui/RecordView';
import { SearchBox } from '@/shared/ui/SearchBox';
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
    expiresAt: string;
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
const STATUSES = Object.keys(STATUS);
const FILTERS = [
  { value: '', label: 'Tất cả' },
  ...Object.entries(STATUS).map(([value, s]) => ({ value, label: s.label })),
];

/** Invitation list: the association invites ACTIVE companies (dialog controlled by the caller). */
export function InvitationsPanel({
  inviting = false,
  onInvitingChange,
}: {
  inviting?: boolean;
  onInvitingChange?: (open: boolean) => void;
}) {
  const { accessContext } = useAuth();
  const scopeId = accessContext.status === 'resolved' ? accessContext.scopeId : null;
  const { status, search, page, pageSize, ...filters } = useListState(STATUSES);
  const [notice, setNotice] = useState<string>();
  const scope = { association: true, scopeId: scopeId ?? '' };
  const list = useResource<ServerPage<Invitation>>(
    scopeId
      ? (signal) =>
          invitationApi.list<ServerPage<Invitation>>(
            scope,
            { status: status || null, search: search || null, page, pageSize },
            signal,
          )
      : null,
    [scopeId, status, search, page, pageSize],
  );
  const items = list.data?.items ?? [];

  async function cancel(id: string) {
    if (!scopeId) return;
    setNotice(undefined);
    const result = await list.mutate((context) =>
      invitationApi.respond(scope, id, 'cancel', context),
    );
    if (result.status === 'success') setNotice('Đã hủy lời mời.');
  }

  const actionsFor = (r: Invitation) =>
    r.effectiveStatus !== 'PENDING' ? null : (
      <ConfirmAction
        title="Hủy lời mời"
        disabled={!list.writable}
        onConfirm={() => void cancel(r.invitation.invitationId)}
      />
    );

  const columns: Column<Invitation>[] = [
    {
      header: 'Doanh nghiệp',
      cell: (r) => (
        <span className="font-medium">
          <EntityName
            kind="company"
            id={r.invitation.companyId}
            name={r.companyName ?? undefined}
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
      cell: (r) => formatDate(r.invitation.expiresAt) ?? '—',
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

  const inviteDialog = scopeId ? (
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

  return (
    <div className="flex flex-col gap-4">
      {notice ? <Alert tone="success">{notice}</Alert> : null}
      {list.error ? <ResourceFeedback {...list} message={errorText(list.error)} /> : null}
      <ListPanel label="Lời mời hội viên">
        <FilterTabs
          label="Trạng thái lời mời"
          value={status}
          options={FILTERS.map((item) => [item.value, item.label] as const)}
          onChange={filters.setStatus}
        />
        <ListToolbar>
          <SearchBox
            label="Tìm lời mời"
            placeholder="Tên doanh nghiệp"
            value={search}
            onSearch={filters.setSearch}
          />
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
            title={status || search ? 'Không có lời mời phù hợp.' : 'Chưa có lời mời nào.'}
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
                onPageChange={filters.setPage}
                pageSize={pageSize}
                onPageSizeChange={filters.setPageSize}
              />
            </div>
          </>
        )}
      </ListPanel>
      {inviteDialog}
    </div>
  );
}
