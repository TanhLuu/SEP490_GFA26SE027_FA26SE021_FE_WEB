import { useCallback, useState } from 'react';
import {
  ActionFeedbackAlert,
  useResourceAction,
  type TenantProfile,
  TenantProfileHistory,
  TenantProposalTable,
  tenantChangeApi,
  isOpenTenantChange,
  tenantChangeStatus,
  tenantVerifiedFields,
  type TenantChangeInput,
} from '@/features/platform';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import { Alert, Button, DetailList, ErrorBlock, LoadingBlock, StatusBadge } from '@/shared/ui';
import { formatDateTime } from '@/shared/utils/formatDateTime';
import { useTenantPermission } from '../model/useTenantPermission';
import { type FieldKey, type TypedFile, ChangeRequestDialog } from './TenantChangeRequestDialog';
import { OpenRequestCard } from './TenantChangeRequestsPanel';

/**
 * Verified identity and contact values of the association. They are read-only here: a change is a
 * request that Super Admin approves (with evidence for a legal name change), and every applied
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

  const views = requests.data ?? [];
  // Each request carries the live verified values, so an approval shows without reloading the profile.
  const live = views[0]?.current;
  const current: Record<FieldKey, string | null> = live
    ? {
        legalName: live.legalName,
        displayName: live.displayName,
        shortName: live.shortName,
        contactEmail: live.contactEmail,
        contactPhone: live.contactPhone,
        addressText: live.addressText,
      }
    : {
        legalName: profile.legalName ?? null,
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
          ? 'Đã gửi yêu cầu cho Super Admin duyệt.'
          : 'Đã lưu nháp. Yêu cầu chỉ được xem xét sau khi bạn bấm “Gửi duyệt”.',
      },
    );
    // A failure after creation leaves a draft, which the card below lets the association finish.
    return saved !== undefined || requestId !== '';
  }

  return (
    <div className="flex flex-col gap-5">
      <ActionFeedbackAlert feedback={action.feedback} />
      <Alert tone="info">
        Tên, thông tin liên hệ và địa chỉ là thông tin đã được xác minh. Muốn thay đổi, hãy gửi yêu
        cầu để Super Admin duyệt; mã hiệp hội không thay đổi được.
      </Alert>
      <DetailList
        items={tenantVerifiedFields.map((field) => ({
          label: field.label,
          value: current[field.key] || 'Chưa cập nhật',
        }))}
      />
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
      ) : canEdit ? (
        <div className="flex justify-end">
          <Button variant="secondary" onClick={() => setDialog('create')}>
            Đề nghị thay đổi thông tin
          </Button>
        </div>
      ) : null}
      {closed.length > 0 ? (
        <details className="rounded-lg border border-border p-4">
          <summary className="cursor-pointer font-semibold">
            Yêu cầu đã xử lý ({closed.length})
          </summary>
          <ul className="mt-3 divide-y divide-border">
            {closed.map((view) => (
              <li key={view.request.requestId} className="flex flex-col gap-2 py-3">
                <div className="flex flex-wrap items-center gap-2">
                  <StatusBadge {...tenantChangeStatus[view.request.status]} />
                  <span className="text-caption text-fg-secondary">
                    {formatDateTime(view.request.decidedAt ?? view.request.updatedAt)}
                  </span>
                </div>
                <TenantProposalTable view={view} />
                {view.request.decisionReason ? (
                  <p className="text-caption text-fg-secondary">
                    Phản hồi của nền tảng: {view.request.decisionReason}
                  </p>
                ) : null}
              </li>
            ))}
          </ul>
        </details>
      ) : null}
      <details className="rounded-lg border border-border p-4">
        <summary className="cursor-pointer font-semibold">Lịch sử thay đổi thông tin</summary>
        <div className="mt-3">
          <TenantProfileHistory tenantId={tenantId} admin={false} />
        </div>
      </details>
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
    </div>
  );
}
