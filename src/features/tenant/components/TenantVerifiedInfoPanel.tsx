import { useCallback, useState } from 'react';
import {
  ActionFeedbackAlert,
  useResourceAction,
  type TenantProfile,
  TenantProfileHistory,
  TenantProposalTable,
  proposedFields,
  type TenantChangeRequestView,
  tenantChangeApi,
  isOpenTenantChange,
  tenantChangeStatus,
  tenantVerifiedFields,
  type TenantChangeInput,
} from '@/features/platform';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import { Button, ErrorBlock, Icon, LoadingBlock, StatusBadge } from '@/shared/ui';
import { DetailTabs } from '@/shared/ui/DetailTabs';
import { SideSheet } from '@/shared/ui/SideSheet';
import { formatDateTime } from '@/shared/utils/formatDateTime';
import { useTenantPermission } from '../model/useTenantPermission';
import { type FieldKey, type TypedFile, ChangeRequestDialog } from './TenantChangeRequestDialog';
import { OpenRequestCard } from './TenantChangeRequestsPanel';

/** One processed request per row; the row opens to the current → proposed values and the answer. */
function ProcessedRequests({ views }: { views: TenantChangeRequestView[] }) {
  const [openId, setOpenId] = useState<string | null>(null);
  if (views.length === 0)
    return <p className="text-sm text-fg-secondary">Chưa có yêu cầu nào được xử lý.</p>;
  return (
    <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border">
      {views.map((view) => {
        const id = view.request.requestId;
        const expanded = openId === id;
        const fields = proposedFields(view.request).map((field) => field.label);
        return (
          <li key={id}>
            <button
              type="button"
              aria-expanded={expanded}
              onClick={() => setOpenId(expanded ? null : id)}
              className="flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-subtle/60"
            >
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium text-fg">
                  {fields.length ? fields.join(', ') : 'Yêu cầu thay đổi thông tin'}
                </span>
                <span className="block text-xs text-fg-secondary">
                  {formatDateTime(view.request.decidedAt ?? view.request.updatedAt)}
                </span>
              </span>
              <StatusBadge {...tenantChangeStatus[view.request.status]} />
              <Icon
                name="chevron"
                className={`h-4 w-4 shrink-0 text-fg-muted transition-transform ${expanded ? 'rotate-180' : ''}`}
              />
            </button>
            {expanded ? (
              <div className="flex flex-col gap-2 border-t border-border bg-subtle/30 px-4 py-3">
                <TenantProposalTable view={view} />
                {view.request.decisionReason ? (
                  <p className="text-xs text-fg-secondary">
                    Phản hồi của nền tảng: {view.request.decisionReason}
                  </p>
                ) : null}
              </div>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}

function ProfileHistorySheet({
  open,
  tenantId,
  closed,
  onClose,
}: {
  open: boolean;
  tenantId: string;
  closed: TenantChangeRequestView[];
  onClose: () => void;
}) {
  const [tab, setTab] = useState<'requests' | 'changes'>('requests');
  return (
    <SideSheet
      open={open}
      onClose={onClose}
      width="lg"
      eyebrow="Hồ sơ hiệp hội"
      title="Lịch sử"
      subtitle="Các đề nghị đã được nền tảng xử lý và mọi thay đổi đã ghi nhận."
    >
      <div className="flex flex-col gap-4">
        <DetailTabs
          tabs={[
            { id: 'requests', label: 'Yêu cầu đã xử lý', count: closed.length },
            { id: 'changes', label: 'Thay đổi đã ghi nhận' },
          ]}
          active={tab}
          onSelect={setTab}
          label="Lịch sử hồ sơ"
          idPrefix="profile-history"
        />
        <div role="tabpanel" id="profile-history-tab-panel">
          {tab === 'requests' ? (
            <ProcessedRequests views={closed} />
          ) : (
            <TenantProfileHistory tenantId={tenantId} admin={false} />
          )}
        </div>
      </div>
    </SideSheet>
  );
}

/**
 * Verified identity and contact values of the association. They are read-only here: a change is a
 * request that the platform approves (with evidence for a legal name or tax ID change), and every applied
 * change is kept in an append-only history.
 */
export function TenantVerifiedInfoPanel({
  tenantId,
  profile,
}: {
  tenantId: string;
  profile: TenantProfile;
}) {
  const canEdit = useTenantPermission('TENANT_PROFILE_UPDATE');
  const loader = useCallback(
    (signal: AbortSignal) => tenantChangeApi.list(tenantId, signal),
    [tenantId],
  );
  const requests = useAsyncResource(loader);
  const typesLoader = useCallback(
    (signal: AbortSignal) => tenantChangeApi.documentTypes(tenantId, signal),
    [tenantId],
  );
  const documentTypes = useAsyncResource(typesLoader);
  const types = documentTypes.data ?? [];
  const reload = requests.reload;
  const action = useResourceAction(reload);
  const [dialog, setDialog] = useState<'create' | 'edit' | null>(null);
  const [historyOpen, setHistoryOpen] = useState(false);

  const views = requests.data ?? [];
  // Each request carries the live verified values, so an approval shows without reloading the profile.
  const live = views[0]?.current;
  const current: Record<FieldKey, string | null> = live
    ? {
        legalName: live.legalName,
        taxId: live.taxId ?? null,
        displayName: live.displayName,
        shortName: live.shortName,
        contactEmail: live.contactEmail,
        contactPhone: live.contactPhone,
        addressText: live.addressText,
      }
    : {
        legalName: profile.legalName ?? null,
        taxId: profile.taxId ?? null,
        displayName: profile.displayName,
        shortName: profile.shortName,
        contactEmail: profile.contactEmail,
        contactPhone: profile.contactPhone,
        addressText: profile.addressText,
      };
  const open = views.find((view) => isOpenTenantChange(view.request.status)) ?? null;
  const closed = views.filter((view) => !isOpenTenantChange(view.request.status));

  const run = async (task: () => Promise<unknown>, success: string) =>
    (await action.execute(() => task(), { success })) !== undefined;

  async function save(input: TenantChangeInput, files: TypedFile[], send: boolean) {
    if (dialog === 'edit' && open) {
      const saved = await action.execute(
        () =>
          tenantChangeApi.update(tenantId, open.request.requestId, {
            ...input,
            version: open.request.version,
          }),
        { success: 'Đã lưu yêu cầu thay đổi.' },
      );
      return saved !== undefined;
    }
    // One step for the association: create, attach the chosen files, then send for approval.
    let requestId = '';
    const saved = await action.execute(
      async () => {
        const created = await tenantChangeApi.create(tenantId, input);
        requestId = created.request.requestId;
        let version = created.request.version;
        for (const item of files) {
          await tenantChangeApi.upload(tenantId, requestId, version, item.file, item.documentType);
          version = (await tenantChangeApi.get(tenantId, requestId)).request.version;
        }
        return send ? tenantChangeApi.transition(tenantId, requestId, 'submit', version) : created;
      },
      {
        success: send
          ? 'Đã gửi yêu cầu cho nền tảng duyệt.'
          : 'Đã lưu nháp. Yêu cầu chỉ được xem xét sau khi bạn bấm “Gửi duyệt”.',
      },
    );
    // A failure after creation leaves a draft, which the card below lets the association finish.
    return saved !== undefined || requestId !== '';
  }

  return (
    <section
      aria-label="Thông tin đã xác minh"
      className="flex min-w-0 flex-col rounded-xl border border-border bg-surface shadow-card"
    >
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border px-5 py-4">
        <div className="min-w-0 flex-[1_1_16rem]">
          <h2 className="text-title text-fg">Thông tin đã xác minh</h2>
          <p className="mt-0.5 text-[13px] text-fg-secondary">
            Muốn thay đổi, gửi đề nghị để nền tảng duyệt; mã hiệp hội không đổi được.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" onClick={() => setHistoryOpen(true)}>
            <Icon name="clock" className="h-4 w-4" />
            Lịch sử
          </Button>
          {requests.data && !open && canEdit ? (
            <Button variant="outline" onClick={() => setDialog('create')}>
              Đề nghị thay đổi
            </Button>
          ) : null}
        </div>
      </div>
      <div className="flex flex-col gap-4 px-5 py-4">
        <ActionFeedbackAlert feedback={action.feedback} />
        <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2 xl:grid-cols-3">
          {tenantVerifiedFields.map((field) => (
            <div key={field.key} className="min-w-0">
              <dt className="text-xs font-medium text-fg-muted">{field.label}</dt>
              <dd className="mt-0.5 text-sm break-words text-fg">
                {current[field.key] || <span className="text-fg-muted">Chưa cập nhật</span>}
              </dd>
            </div>
          ))}
        </dl>
        {requests.status === 'error' && !requests.data ? (
          <ErrorBlock error={requests.error} onRetry={reload} />
        ) : !requests.data ? (
          <LoadingBlock />
        ) : open ? (
          <OpenRequestCard
            tenantId={tenantId}
            view={open}
            canEdit={canEdit}
            busy={action.pending}
            onEdit={() => setDialog('edit')}
            run={run}
            types={types}
          />
        ) : null}
      </div>
      <ProfileHistorySheet
        open={historyOpen}
        tenantId={tenantId}
        closed={closed}
        onClose={() => setHistoryOpen(false)}
      />
      {dialog ? (
        <ChangeRequestDialog
          current={current}
          editing={dialog === 'edit' ? open : null}
          busy={action.pending}
          types={types}
          onClose={() => setDialog(null)}
          onSave={save}
        />
      ) : null}
    </section>
  );
}
