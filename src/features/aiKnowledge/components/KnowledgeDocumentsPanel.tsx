import { KnowledgeBatchUpload } from './KnowledgeBatchUpload';
import { useRef, useState, type ReactNode } from 'react';
import { useAuth } from '@/core/auth';
import { normalizeError } from '@/core/errors';
import { useSubmitAction } from '@/shared/hooks/useSubmitAction';
import { useResource } from '@/shared/hooks/useResource';
import { Alert, Button, ConfirmDialog, DataTable, Panel, StatusBadge } from '@/shared/ui';
import { ResourceFeedback } from '@/shared/ui/RecordView';
import { PolicyEditor } from './PolicyEditor';
import { knowledgeApi } from '../api/knowledgeApi';
import type { KnowledgeDocument, KnowledgeLimits } from '../model/knowledgeContracts';
const statuses: Record<string, string> = {
  PROCESSING: 'Đang xử lý',
  ACTIVE: 'Đang dùng',
  INACTIVE: 'Ngừng sử dụng',
  FAILED: 'Xử lý thất bại',
};
/** Upload refusals the association admin can fix themselves; other errors keep the generic message. */
const UPLOAD_ERRORS: Record<string, string> = {
  AI_DOCUMENT_TOO_MANY_PAGES: 'Tài liệu vượt quá số trang cho phép. Rút gọn nội dung rồi tải lại.',
  KNOWLEDGE_DOCUMENT_FILE_TOO_LARGE: 'File vượt quá dung lượng cho phép.',
  AI_DOCUMENT_UNSUPPORTED_TYPE: 'Loại file chưa được hỗ trợ.',
  AI_DOCUMENT_INVALID_ENCODING:
    'File TXT phải dùng mã hóa UTF-8. Hãy lưu lại file bằng UTF-8 rồi chọn Thay thế.',
  AI_DOCUMENT_UNSUPPORTED_STRUCTURE:
    'Chưa đọc được cấu trúc Word này. Hãy chuyển số thứ tự và chú thích thành văn bản thường, chấp nhận các thay đổi được theo dõi rồi tải lại.',
  KNOWLEDGE_DOCUMENT_TYPE_NOT_ALLOWED: 'Loại file chưa được hỗ trợ.',
  KNOWLEDGE_DOCUMENT_LIMIT_REACHED:
    'Đã đủ số tài liệu được lưu. Hãy dùng Thay thế hoặc Xóa vĩnh viễn một tài liệu không còn dùng.',
  KNOWLEDGE_DOCUMENT_DELETE_INCOMPLETE:
    'Chưa xóa xong tài liệu. Dữ liệu vẫn còn nhưng không được dùng để trả lời. Tải lại dữ liệu rồi chọn Thử xóa lại.',
  KNOWLEDGE_DOCUMENT_DELETING: 'Tài liệu đang chờ xóa. Hãy hoàn tất việc xóa trước.',
  KNOWLEDGE_DOCUMENT_PROCESSING: 'Tài liệu đang được xử lý. Chờ ít phút rồi tải lại.',
  KNOWLEDGE_DOCUMENT_NOT_READY: 'Tài liệu chưa sẵn sàng. Hãy thay thế bằng file hợp lệ.',
  AI_DOCUMENT_SYNC_UNAVAILABLE: 'Chưa kết nối được với AI. Tải lại dữ liệu rồi thử lại thao tác.',
  AI_DOCUMENT_SYNC_TIMEOUT: 'AI chưa phản hồi kịp. Tải lại dữ liệu rồi thử lại thao tác.',
};
/** A document whose permanent deletion started; it no longer answers questions and can only be deleted again. */
const DELETE_CODES = new Set([
  'KNOWLEDGE_DOCUMENT_DELETE_PENDING',
  'KNOWLEDGE_DOCUMENT_DELETE_INCOMPLETE',
]);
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
      <Alert>Chỉ quản trị hiệp hội được quản lý tài liệu và thông báo AI của hiệp hội mình.</Alert>
    );
  }
  return <KnowledgeDocuments key={tenant} tenant={tenant} />;
}
function KnowledgeDocuments({ tenant }: { tenant: string }) {
  const resource = useResource<KnowledgeDocument[]>(
    tenant ? (signal) => knowledgeApi.documents(tenant, signal) : null,
    [tenant],
  );
  const limits = useResource<KnowledgeLimits>(
    tenant ? (signal) => knowledgeApi.limits(tenant, signal) : null,
    [tenant],
  );
  const [editing, setEditing] = useState<KnowledgeDocument | null | undefined>();
  const [deleting, setDeleting] = useState<KnowledgeDocument | null>(null);
  const [showPolicy, setShowPolicy] = useState(false);
  async function deletePermanently(item: KnowledgeDocument) {
    const current = resource.data?.find((x) => x.documentId === item.documentId) ?? item;
    setDeleting(null);
    await resource.mutate((context) =>
      knowledgeApi.purge(tenant, item.documentId, current.version, context),
    );
  }
  const [downloadError, setDownloadError] = useState('');
  const download = useSubmitAction((signal: AbortSignal, item: KnowledgeDocument) =>
    knowledgeApi.download(tenant, item.documentId, signal),
  );
  async function downloadOriginal(item: KnowledgeDocument) {
    setDownloadError('');
    const result = await download.run(item);
    if (result.status === 'error') {
      const error = normalizeError(result.error);
      setDownloadError(
        error.code === 'KNOWLEDGE_DOCUMENT_ORIGINAL_UNAVAILABLE'
          ? 'Tài liệu chưa có tệp gốc để tải xuống. Chọn Thay thế để tải lại tệp.'
          : error.status === 403
            ? 'Bạn không có quyền tải tài liệu của hiệp hội này.'
            : 'Chưa tải được tệp. Vui lòng thử lại.',
      );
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
  const inUse = resource.data?.length ?? 0;
  const full = limits.data ? inUse >= limits.data.maxDocumentsPerTenant : false;
  return (
    <section aria-label="Tài liệu cho AI" className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <h2 className="text-h3 font-semibold text-fg">Tài liệu hiệp hội</h2>
          <p className="text-body text-fg-secondary">
            Trợ lý AI dùng các tài liệu đang bật để trả lời hội viên.
          </p>
          {limits.data ? (
            <p className="text-caption text-fg-muted">
              {resource.data
                ? `${inUse}/${limits.data.maxDocumentsPerTenant} tài liệu`
                : `Tối đa ${limits.data.maxDocumentsPerTenant} tài liệu`}
              {' · '}
              {limits.data.allowedFileTypes.join(', ')}
              {' · '}
              {(limits.data.maxFileBytes / 1024 / 1024).toLocaleString('vi-VN')} MB/tệp
              {limits.data.maxPages ? ` · ${limits.data.maxPages} trang quy đổi/tệp` : ''}
            </p>
          ) : null}
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            disabled={!resource.writable || !limits.writable || full}
            onClick={() => setEditing(null)}
          >
            Tải tài liệu lên
          </Button>
        </div>
      </div>
      <ResourceFeedback
        {...resource}
        message={resource.error ? UPLOAD_ERRORS[resource.error.code ?? ''] : undefined}
      />
      <ResourceFeedback {...limits} />
      {downloadError ? <Alert tone="danger">{downloadError}</Alert> : null}
      {full ? (
        <p className="text-caption text-fg-muted">
          Đã đủ tài liệu. Thay thế hoặc xóa tài liệu cũ để tải thêm.
        </p>
      ) : null}
      {resource.data ? (
        <Panel flush>
          {resource.data.length === 0 ? (
            <p className="p-6 text-center text-fg-secondary">
              Chưa có tài liệu. Tải lên tài liệu đầu tiên để AI có nguồn trả lời.
            </p>
          ) : (
            <DataTable
              caption="Tài liệu hiệp hội dùng cho AI"
              rows={resource.data}
              rowKey={(item) => item.documentId}
              columns={[
                {
                  header: 'Tài liệu',
                  cell: (item) => (
                    <div className="space-y-1">
                      <p className="break-words font-medium">{item.title}</p>
                      <p className="break-words text-caption text-fg-muted">
                        {item.originalFileName}
                        {item.pageCount ? ` · ${item.pageCount} trang` : ''}
                      </p>
                      {DELETE_CODES.has(item.failureCode ?? '') ? (
                        <p className="text-caption text-fg-secondary">
                          Xóa chưa hoàn tất. Chọn “Thử xóa lại” để hoàn tất; tài liệu đã ngừng dùng.
                        </p>
                      ) : item.status === 'FAILED' ? (
                        <p className="text-caption text-fg-secondary">
                          {UPLOAD_ERRORS[item.failureCode ?? ''] ??
                            'Chưa xử lý được. Kiểm tra định dạng và thay tệp.'}
                        </p>
                      ) : item.failureCode ? (
                        <p className="text-caption text-fg-secondary">
                          Thao tác trước chưa hoàn tất. Bạn có thể thử lại.
                        </p>
                      ) : null}
                      {!item.hasOriginalFile ? (
                        <p className="text-caption text-fg-muted">
                          Chưa có tệp gốc để tải. Chọn “Thay thế” để bổ sung.
                        </p>
                      ) : null}
                    </div>
                  ),
                },
                {
                  header: 'Trạng thái',
                  cell: (item) => (
                    <StatusBadge
                      label={
                        DELETE_CODES.has(item.failureCode ?? '')
                          ? 'Chờ xóa'
                          : (statuses[item.status] ?? 'Chưa xác định')
                      }
                      tone={
                        DELETE_CODES.has(item.failureCode ?? '')
                          ? 'warning'
                          : item.status === 'ACTIVE'
                            ? 'success'
                            : item.status === 'FAILED'
                              ? 'danger'
                              : 'neutral'
                      }
                    />
                  ),
                },
                {
                  header: 'Thao tác',
                  align: 'right',
                  cell: (item) => (
                    <div className="flex flex-wrap justify-end gap-1">
                      <Button
                        variant="primary"
                        disabled={!item.hasOriginalFile || download.pending}
                        onClick={() => void downloadOriginal(item)}
                      >
                        Tải xuống
                      </Button>
                      {DELETE_CODES.has(item.failureCode ?? '') ? (
                        <Button
                          variant="danger"
                          disabled={!resource.writable}
                          onClick={() => void deletePermanently(item)}
                        >
                          Thử xóa lại
                        </Button>
                      ) : (
                        <>
                          <Button
                            variant="primary-outline"
                            disabled={
                              !resource.writable || !limits.writable || item.status === 'PROCESSING'
                            }
                            onClick={() => setEditing(item)}
                          >
                            Thay thế
                          </Button>
                          {item.status === 'ACTIVE' || item.status === 'INACTIVE' ? (
                            <Button
                              variant={item.status === 'ACTIVE' ? 'danger-outline' : 'info-outline'}
                              disabled={!resource.writable}
                              onClick={() =>
                                void resource.mutate((context) =>
                                  item.status === 'INACTIVE'
                                    ? knowledgeApi.activate(
                                        tenant,
                                        item.documentId,
                                        item.version,
                                        context,
                                      )
                                    : knowledgeApi.deactivate(
                                        tenant,
                                        item.documentId,
                                        item.version,
                                        context,
                                      ),
                                )
                              }
                            >
                              {item.status === 'ACTIVE' ? 'Ngừng dùng' : 'Bật lại'}
                            </Button>
                          ) : null}
                          {item.status !== 'PROCESSING' ? (
                            <Button
                              variant="danger"
                              disabled={!resource.writable}
                              onClick={() => setDeleting(item)}
                            >
                              Xóa
                            </Button>
                          ) : null}
                        </>
                      )}
                    </div>
                  ),
                },
              ]}
            />
          )}
        </Panel>
      ) : null}
      <details className="rounded-lg border border-border bg-surface p-4">
        <summary className="cursor-pointer font-medium text-fg-secondary">
          Hướng dẫn quản lý tài liệu
        </summary>
        <div className="mt-3 space-y-2 text-caption text-fg-secondary">
          <p>
            Thay thế để cập nhật nội dung. Ngừng dùng để giữ tệp nhưng không dùng trả lời. Xóa vĩnh
            viễn giải phóng chỗ lưu và không thể khôi phục.
          </p>
          <p>Tài liệu đang xử lý, ngừng dùng hoặc bị lỗi vẫn được tính vào số tài liệu đã lưu.</p>
          {limits.data?.charactersPerPage ? (
            <p>
              Mỗi trang quy đổi tương ứng {limits.data.charactersPerPage.toLocaleString('vi-VN')} ký
              tự; số trang Word khai báo lớn hơn sẽ được áp dụng.
            </p>
          ) : null}
        </div>
      </details>
      <ConfirmDialog
        open={deleting !== null}
        title="Xóa vĩnh viễn tài liệu?"
        description={
          deleting ? (
            <>
              “{deleting.title}” sẽ bị xóa hẳn: tệp gốc, mọi phiên bản và dữ liệu tìm kiếm của trợ
              lý AI. Không thể khôi phục. Tin nhắn đã có trong các cuộc trò chuyện được giữ nguyên.
            </>
          ) : undefined
        }
        confirmLabel="Xóa vĩnh viễn"
        confirmVariant="danger"
        busy={resource.busy}
        onConfirm={() => deleting && void deletePermanently(deleting)}
        onCancel={() => setDeleting(null)}
      />
      {editing === null && limits.data ? (
        <KnowledgeBatchUpload
          limits={limits.data}
          remaining={Math.max(0, limits.data.maxDocumentsPerTenant - inUse)}
          blocked={!resource.writable}
          upload={(body, signal) =>
            knowledgeApi.upload(tenant, body, { signal, replayOnUnauthorized: false })
          }
          refresh={resource.reload}
          close={() => setEditing(undefined)}
        />
      ) : null}
      {editing != null && limits.data ? (
        <UploadForm
          key={editing.documentId}
          item={{
            ...editing,
            version:
              resource.data?.find((x) => x.documentId === editing.documentId)?.version ??
              editing.version,
          }}
          limits={limits.data}
          busy={resource.busy || resource.loading}
          blocked={!resource.writable}
          feedback={
            <ResourceFeedback
              {...resource}
              message={resource.error ? UPLOAD_ERRORS[resource.error.code ?? ''] : undefined}
            />
          }
          onCancel={() => setEditing(undefined)}
          onUpload={async (body) => {
            const result = await resource.mutate((context) =>
              knowledgeApi.uploadVersion(tenant, editing.documentId, body, context),
            );
            if (result.status === 'success') setEditing(undefined);
          }}
        />
      ) : null}
      <details
        className="rounded-lg border border-border bg-surface p-4"
        onToggle={(event) => setShowPolicy(event.currentTarget.open)}
      >
        <summary className="cursor-pointer font-medium text-fg-secondary">
          Thông báo trong trò chuyện AI
        </summary>
        {showPolicy ? (
          <div className="mt-3">
            <PolicyEditor tenant={tenant} />
          </div>
        ) : null}
      </details>
    </section>
  );
}
function UploadForm({
  item,
  limits,
  busy,
  blocked,
  feedback,
  onUpload,
  onCancel,
}: {
  item: KnowledgeDocument;
  limits: KnowledgeLimits;
  busy: boolean;
  blocked: boolean;
  feedback: ReactNode;
  onUpload: (body: FormData) => Promise<void>;
  onCancel: () => void;
}) {
  const [title, setTitle] = useState(item.title);
  const [file, setFile] = useState<File>();
  const [error, setError] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);
  async function submit() {
    if (busy || blocked) return;
    setError('');
    if (!title.trim()) {
      setError('Nhập tên tài liệu.');
      return;
    }
    if (!file || file.size <= 0 || file.size > limits.maxFileBytes) {
      setError('Chọn file có dung lượng hợp lệ.');
      return;
    }
    const extension = '.' + (file.name.split('.').pop() ?? '').toLowerCase();
    if (!limits.allowedFileTypes.includes(extension)) {
      setError('Loại file chưa được hỗ trợ.');
      return;
    }
    const body = new FormData();
    body.set('title', title.trim());
    body.set('file', file);
    body.set('version', String(item.version));
    await onUpload(body);
  }
  return (
    <ConfirmDialog
      open
      title="Thay tài liệu"
      description="Chọn tệp mới để cập nhật nội dung tài liệu."
      confirmLabel="Tải lên"
      confirmVariant="primary"
      busy={busy}
      confirmDisabled={blocked}
      onConfirm={() => void submit()}
      onCancel={onCancel}
    >
      {feedback}
      {error ? <Alert tone="warning">{error}</Alert> : null}
      <label className="block">
        Tên tài liệu
        <input
          className="min-h-10 w-full border border-border-strong bg-surface px-3 text-sm text-fg focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
          required
          maxLength={256}
          disabled={busy}
          value={title}
          onChange={(event) => setTitle(event.target.value)}
        />
      </label>
      <label className="block">
        File tài liệu
        <input
          ref={fileInputRef}
          className="sr-only"
          type="file"
          disabled={busy}
          required
          accept={limits.allowedFileTypes.join(',')}
          onChange={(event) => setFile(event.target.files?.[0])}
        />
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <Button variant="outline" disabled={busy} onClick={() => fileInputRef.current?.click()}>
            Chọn tệp
          </Button>
          <span className="text-sm text-fg-secondary">
            {file?.name ?? `Định dạng cho phép: ${limits.allowedFileTypes.join(', ')}`}
          </span>
        </div>
      </label>
    </ConfirmDialog>
  );
}
