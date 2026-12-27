import { useCallback, useState } from 'react';
import type { RequestContext } from '@/core/api';
import { useAuth } from '@/core/auth';
import { normalizeError } from '@/core/errors';
import { useMutationsBlocked } from '@/core/permissions/mutationAvailabilityState';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import { useSubmitAction } from '@/shared/hooks/useSubmitAction';
import {
  Alert,
  Button,
  ConfirmDialog,
  DataTable,
  EmptyBlock,
  ErrorBlock,
  LoadingBlock,
  Panel,
  StatusBadge,
  type StatusTone,
} from '@/shared/ui';
import { ActionMenu, type ActionMenuItem } from '@/shared/ui/ActionMenu';
import { ReloadButton } from '@/shared/ui/ReloadButton';
import { formatDateTime } from '@/shared/utils/formatDateTime';
import { knowledgeApi } from '../api/knowledgeApi';
import {
  isDeleting,
  isStuck,
  limitsText,
  type KnowledgeDocument,
  type KnowledgeLimits,
} from '../model/knowledgeContracts';
import {
  documentErrorMessage,
  failedDocumentReason,
  uploadFailure,
} from '../model/knowledgeErrors';
import { KnowledgeBatchUpload } from './KnowledgeBatchUpload';
import { KnowledgeReplaceDialog } from './KnowledgeReplaceDialog';

interface KnowledgeRow extends KnowledgeDocument {
  /** Processing for so long that it has to be replaced or deleted. */
  stuck: boolean;
}
type OpenDialog = { kind: 'upload' } | { kind: 'replace' | 'stop' | 'delete'; id: string };

const STATUSES: Record<string, { label: string; tone: StatusTone }> = {
  PROCESSING: { label: 'Đang xử lý', tone: 'neutral' },
  ACTIVE: { label: 'Đang dùng', tone: 'success' },
  INACTIVE: { label: 'Đã ngừng dùng', tone: 'neutral' },
  FAILED: { label: 'Bị lỗi', tone: 'danger' },
};

/** The one sentence that explains the current state of a document, when it needs explaining. */
function stateNote(item: KnowledgeRow, limits: KnowledgeLimits | null): string | null {
  if (isDeleting(item))
    return 'Việc xóa chưa hoàn tất. Tài liệu không còn được dùng để trả lời; chọn “Thử xóa lại” để xóa hẳn.';
  if (item.stuck) return 'AI xử lý đã lâu mà chưa xong. Hãy thay thế tệp hoặc xóa tài liệu.';
  if (item.status === 'PROCESSING') return 'AI đang đọc tài liệu, vui lòng chờ ít phút.';
  if (item.status === 'FAILED') return failedDocumentReason(item.failureCode, limits);
  if (item.failureCode) return 'Lần bật hoặc ngừng dùng trước chưa thực hiện được. Hãy thử lại.';
  return null;
}

/** `tenant`: the association of the signed-in administrator (TENANT scope), or null. */
export function KnowledgeDocumentsPanel({ tenant }: { tenant: string | null }) {
  const { accessContext } = useAuth();
  if (
    accessContext.status !== 'resolved' ||
    accessContext.role !== 'ASSOCIATION_ADMIN' ||
    accessContext.scopeType !== 'TENANT' ||
    !tenant ||
    accessContext.scopeId !== tenant
  ) {
    return (
      <Alert>Chỉ quản trị viên hiệp hội được quản lý tài liệu cho AI của hiệp hội mình.</Alert>
    );
  }
  return <KnowledgeDocuments key={tenant} tenant={tenant} />;
}

function KnowledgeDocuments({ tenant }: { tenant: string }) {
  const blocked = useMutationsBlocked();
  const loadDocuments = useCallback(
    async (signal: AbortSignal): Promise<KnowledgeRow[]> => {
      const documents = await knowledgeApi.documents(tenant, signal);
      const now = Date.now();
      return documents.map((item) => ({ ...item, stuck: isStuck(item, now) }));
    },
    [tenant],
  );
  const loadLimits = useCallback(
    (signal: AbortSignal) => knowledgeApi.limits(tenant, signal),
    [tenant],
  );
  const documents = useAsyncResource(loadDocuments);
  const { data: limits, ...limitsState } = useAsyncResource(loadLimits);
  const [dialog, setDialog] = useState<OpenDialog | null>(null);
  const [notice, setNotice] = useState<{ tone: 'success' | 'danger'; message: string } | null>(
    null,
  );
  // Not tied to this screen: leaving the page must not cut a deletion or an upload in half.
  const action = useSubmitAction((_, task: (context: RequestContext) => Promise<unknown>) =>
    task({ replayOnUnauthorized: false }),
  );
  const download = useSubmitAction((signal: AbortSignal, item: KnowledgeDocument) =>
    knowledgeApi.download(tenant, item.documentId, signal),
  );

  const rows = documents.data ?? [];
  const writable = !blocked && documents.status === 'success' && !action.pending;
  const remaining = limits ? Math.max(0, limits.maxDocumentsPerTenant - rows.length) : 0;
  const full = limits !== null && documents.data !== null && remaining === 0;
  // The list may have been reloaded since the dialog opened: always act on the current version.
  const selected =
    dialog && dialog.kind !== 'upload' ? rows.find((row) => row.documentId === dialog.id) : null;

  /** One change on a stored document, then the list is reloaded whatever the outcome. */
  async function change(
    task: (context: RequestContext) => Promise<unknown>,
    success: string,
  ): Promise<void> {
    setNotice(null);
    const result = await action.run(task);
    setDialog(null);
    if (result.status === 'skipped') return;
    setNotice(
      result.status === 'success'
        ? { tone: 'success', message: success }
        : { tone: 'danger', message: documentErrorMessage(result.error) },
    );
    documents.reload();
  }
  const remove = (item: KnowledgeRow) =>
    change(
      (context) => knowledgeApi.purge(tenant, item.documentId, item.version, context),
      `Đã xóa vĩnh viễn “${item.title}”.`,
    );

  async function replace(item: KnowledgeRow, body: FormData): Promise<string | null> {
    setNotice(null);
    const result = await action.run((context) =>
      knowledgeApi.uploadVersion(tenant, item.documentId, body, context),
    );
    if (result.status === 'skipped') return null;
    documents.reload();
    if (result.status === 'error') return uploadFailure(result.error, limits).message;
    setDialog(null);
    setNotice({ tone: 'success', message: `Đã thay thế “${item.title}”.` });
    return null;
  }

  async function downloadOriginal(item: KnowledgeRow) {
    setNotice(null);
    const result = await download.run(item);
    if (result.status === 'error') {
      const error = normalizeError(result.error);
      setNotice({
        tone: 'danger',
        message:
          error.code === 'KNOWLEDGE_DOCUMENT_ORIGINAL_UNAVAILABLE'
            ? 'Tài liệu chưa có tệp gốc để tải xuống. Chọn “Thay thế” để tải lại tệp.'
            : error.status === 403
              ? 'Bạn không có quyền tải tài liệu của hiệp hội này.'
              : 'Chưa tải được tệp. Vui lòng thử lại.',
      });
    }
    if (result.status !== 'success') return;
    const url = URL.createObjectURL(result.value.blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = result.value.fileName ?? item.originalFileName;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function actions(item: KnowledgeRow) {
    const deleting = isDeleting(item);
    const waiting = item.status === 'PROCESSING' && !item.stuck;
    const inactive = item.status === 'INACTIVE';
    const open = (kind: 'replace' | 'stop' | 'delete') => () =>
      setDialog({ kind, id: item.documentId });
    const menu: ActionMenuItem[] =
      blocked || deleting || waiting
        ? []
        : [
            ...(inactive
              ? [
                  {
                    key: 'replace',
                    label: 'Thay thế',
                    disabled: !writable || !limits,
                    onSelect: open('replace'),
                  },
                ]
              : []),
            ...(item.status === 'ACTIVE'
              ? [
                  {
                    key: 'stop',
                    label: 'Ngừng dùng',
                    tone: 'warning' as const,
                    disabled: !writable,
                    onSelect: open('stop'),
                  },
                ]
              : []),
            {
              key: 'delete',
              label: 'Xóa vĩnh viễn',
              tone: 'danger',
              disabled: !writable,
              onSelect: open('delete'),
            },
          ];
    return (
      <div className="flex flex-wrap items-center justify-end gap-2">
        {item.hasOriginalFile ? (
          <Button
            variant="outline"
            aria-label={`Tải xuống ${item.title}`}
            disabled={download.pending}
            onClick={() => void downloadOriginal(item)}
          >
            Tải xuống
          </Button>
        ) : null}
        {blocked || waiting ? null : deleting ? (
          <Button
            variant="danger-outline"
            aria-label={`Thử xóa lại ${item.title}`}
            disabled={!writable}
            onClick={() => void remove(item)}
          >
            Thử xóa lại
          </Button>
        ) : inactive ? (
          <Button
            variant="primary-outline"
            aria-label={`Bật lại ${item.title}`}
            disabled={!writable}
            onClick={() =>
              void change(
                (context) => knowledgeApi.activate(tenant, item.documentId, item.version, context),
                `Đã bật lại “${item.title}”. Trợ lý AI sẽ dùng tài liệu này để trả lời.`,
              )
            }
          >
            Bật lại
          </Button>
        ) : (
          <Button
            variant="primary-outline"
            aria-label={`Thay thế ${item.title}`}
            disabled={!writable || !limits}
            onClick={open('replace')}
          >
            Thay thế
          </Button>
        )}
        <ActionMenu compact label={`Thao tác khác với ${item.title}`} items={menu} />
      </div>
    );
  }

  return (
    <section aria-label="Tài liệu cho AI" className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <h2 className="text-h3 font-semibold text-fg">Tài liệu hiệp hội</h2>
          <p className="text-body text-fg-secondary">
            Trợ lý AI dùng các tài liệu đang bật để trả lời hội viên.
          </p>
          {limits ? (
            <p className="text-caption text-fg-muted">
              {documents.data
                ? `Đang lưu ${rows.length}/${limits.maxDocumentsPerTenant} tài liệu. `
                : `Tối đa ${limits.maxDocumentsPerTenant} tài liệu. `}
              {limitsText(limits)}
            </p>
          ) : null}
        </div>
        <div className="flex flex-wrap gap-2">
          {rows.some((row) => row.status === 'PROCESSING') ? (
            <ReloadButton
              variant="outline"
              disabled={documents.status === 'loading' || action.pending}
              onClick={documents.reload}
            >
              Tải lại
            </ReloadButton>
          ) : null}
          {blocked ? null : (
            <Button
              disabled={!writable || !limits || full}
              onClick={() => {
                setNotice(null);
                setDialog({ kind: 'upload' });
              }}
            >
              Tải tài liệu lên
            </Button>
          )}
        </div>
      </div>
      {notice ? <Alert tone={notice.tone}>{notice.message}</Alert> : null}
      {limitsState.error ? (
        <ErrorBlock
          error={limitsState.error}
          message="Chưa tải được giới hạn tài liệu nên tạm thời chưa thể tải lên hoặc thay thế."
          onRetry={limitsState.reload}
        />
      ) : null}
      {full && !blocked ? (
        <p className="text-caption text-fg-muted">
          Đã đủ {limits.maxDocumentsPerTenant} tài liệu. Thay thế hoặc xóa tài liệu cũ để tải thêm.
        </p>
      ) : null}
      {documents.error ? <ErrorBlock error={documents.error} onRetry={documents.reload} /> : null}
      {documents.data ? (
        <Panel flush>
          {rows.length === 0 ? (
            <EmptyBlock
              icon="document"
              title="Chưa có tài liệu"
              description="Tải lên tài liệu đầu tiên để trợ lý AI có nguồn trả lời hội viên."
            />
          ) : (
            <DataTable
              caption="Tài liệu hiệp hội dùng cho AI"
              rows={rows}
              rowKey={(item) => item.documentId}
              columns={[
                {
                  header: 'Tài liệu',
                  cell: (item) => {
                    const note = stateNote(item, limits);
                    return (
                      <div className="min-w-56 space-y-1 [overflow-wrap:anywhere]">
                        <p className="font-medium">{item.title}</p>
                        <p className="text-caption text-fg-muted">
                          {item.originalFileName}
                          {item.pageCount ? ` · ${item.pageCount} trang` : ''}
                        </p>
                        {note ? <p className="text-caption text-fg-secondary">{note}</p> : null}
                        {item.hasOriginalFile ? null : (
                          <p className="text-caption text-fg-muted">
                            Chưa có tệp gốc để tải xuống. Chọn “Thay thế” để bổ sung.
                          </p>
                        )}
                      </div>
                    );
                  },
                },
                {
                  header: 'Trạng thái',
                  cell: (item) => {
                    const status = isDeleting(item)
                      ? { label: 'Chờ xóa', tone: 'warning' as const }
                      : STATUSES[item.status];
                    return (
                      <StatusBadge
                        label={status?.label ?? 'Chưa xác định'}
                        tone={status?.tone ?? 'neutral'}
                      />
                    );
                  },
                },
                {
                  header: 'Cập nhật lúc',
                  cell: (item) => (
                    <span className="whitespace-nowrap tabular-nums">
                      {formatDateTime(item.updatedAt) ?? '—'}
                    </span>
                  ),
                },
                { header: '', align: 'right', cell: actions },
              ]}
            />
          )}
        </Panel>
      ) : documents.status === 'loading' ? (
        <LoadingBlock label="Đang tải tài liệu…" />
      ) : null}
      <details className="rounded-lg border border-border bg-surface p-4">
        <summary className="cursor-pointer font-medium text-fg-secondary">
          Hướng dẫn quản lý tài liệu
        </summary>
        <ul className="mt-3 list-disc space-y-2 pl-5 text-caption text-fg-secondary">
          <li>Thay thế: cập nhật nội dung bằng tệp mới, không chiếm thêm chỗ.</li>
          <li>Ngừng dùng: giữ tệp nhưng trợ lý AI không dùng để trả lời.</li>
          <li>Xóa vĩnh viễn: giải phóng chỗ lưu và không thể khôi phục.</li>
          <li>Tài liệu đang xử lý, đã ngừng dùng hoặc bị lỗi vẫn tính vào số tài liệu đã lưu.</li>
          <li>Tệp chỉ có ảnh chụp hoặc bản quét thì AI không đọc được chữ.</li>
          <li>
            Tệp có mật khẩu, có macro, có tệp khác nhúng bên trong hoặc còn chỉnh sửa đang theo dõi
            (Track Changes) sẽ bị từ chối.
          </li>
          {limits?.charactersPerPage ? (
            <li>
              Cách tính trang: khoảng {limits.charactersPerPage.toLocaleString('vi-VN')} ký tự là
              một trang. Nếu tệp Word ghi số trang lớn hơn thì lấy số của Word.
            </li>
          ) : null}
        </ul>
      </details>
      {dialog?.kind === 'upload' && limits ? (
        <KnowledgeBatchUpload
          limits={limits}
          remaining={remaining}
          blocked={!writable}
          upload={(body, signal) =>
            knowledgeApi.upload(tenant, body, { signal, replayOnUnauthorized: false })
          }
          refresh={documents.reload}
          finished={(count) => {
            setDialog(null);
            setNotice({ tone: 'success', message: `Đã tải lên ${count} tài liệu.` });
          }}
          close={() => setDialog(null)}
        />
      ) : null}
      {dialog?.kind === 'replace' && selected && limits ? (
        <KnowledgeReplaceDialog
          key={selected.documentId}
          item={selected}
          limits={limits}
          busy={action.pending}
          blocked={!writable}
          upload={(body) => replace(selected, body)}
          close={() => setDialog(null)}
        />
      ) : null}
      {dialog?.kind === 'stop' && selected ? (
        <ConfirmDialog
          open
          title="Ngừng dùng tài liệu?"
          description={`Trợ lý AI sẽ không dùng “${selected.title}” để trả lời nữa. Tệp vẫn được giữ và có thể bật lại.`}
          confirmLabel="Ngừng dùng"
          busy={action.pending}
          confirmDisabled={!writable}
          onConfirm={() =>
            void change(
              (context) =>
                knowledgeApi.deactivate(tenant, selected.documentId, selected.version, context),
              `Đã ngừng dùng “${selected.title}”.`,
            )
          }
          onCancel={() => setDialog(null)}
        />
      ) : null}
      {dialog?.kind === 'delete' && selected ? (
        <ConfirmDialog
          open
          title="Xóa vĩnh viễn tài liệu?"
          description={
            <>
              “{selected.title}” sẽ bị xóa hẳn: tệp gốc, mọi phiên bản và dữ liệu tìm kiếm của trợ
              lý AI. Không thể khôi phục. Tin nhắn đã có trong các cuộc trò chuyện được giữ nguyên.
            </>
          }
          confirmLabel="Xóa vĩnh viễn"
          busy={action.pending}
          confirmDisabled={!writable}
          onConfirm={() => void remove(selected)}
          onCancel={() => setDialog(null)}
        />
      ) : null}
    </section>
  );
}
