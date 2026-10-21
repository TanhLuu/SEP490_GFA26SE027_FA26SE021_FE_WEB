import { KnowledgeBatchUpload } from '../components/KnowledgeBatchUpload';
import { useState, type ReactNode } from 'react';
import { useAuth } from '@/core/auth';
import { apiDownload, apiRequest } from '@/core/api';
import { normalizeError } from '@/core/errors';
import { useSubmitAction } from '@/shared/hooks/useSubmitAction';
import { useTenantId } from '@/features/tenant';
import { useResource } from '@/shared/hooks/useResource';
import { Alert, Button, ConfirmDialog, PageHeader } from '@/shared/ui';
import { RecordPanel, ResourceFeedback } from '@/shared/ui/RecordView';
import { PolicyEditor } from '../components/PolicyEditor';
import {
  KNOWLEDGE_API as api,
  type KnowledgeDocument,
  type KnowledgeLimits,
} from '../model/knowledgeContracts';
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
export function KnowledgeDocumentsPage() {
  const tenant = useTenantId();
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
  return <KnowledgeDocuments key={tenant ?? ''} tenant={tenant ?? ''} />;
}
function KnowledgeDocuments({ tenant }: { tenant: string }) {
  const path = api + '/association/knowledge-documents';
  const query = { tenantId: tenant };
  const resource = useResource<KnowledgeDocument[]>(tenant ? path : null, query);
  const limits = useResource<KnowledgeLimits>(tenant ? path + '/limits' : null, query);
  const [editing, setEditing] = useState<KnowledgeDocument | null | undefined>();
  const [deleting, setDeleting] = useState<KnowledgeDocument | null>(null);
  async function deletePermanently(item: KnowledgeDocument) {
    const current = resource.data?.find((x) => x.documentId === item.documentId) ?? item;
    setDeleting(null);
    await resource.mutate(
      path + '/' + encodeURIComponent(item.documentId) + '/purge',
      { version: current.version },
      'POST',
      query,
    );
  }
  const [downloadError, setDownloadError] = useState('');
  const download = useSubmitAction((signal: AbortSignal, item: KnowledgeDocument) =>
    apiDownload(`${path}/${encodeURIComponent(item.documentId)}/download`, {
      authenticated: true,
      query,
      signal,
    }),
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
    <div className="max-w-5xl space-y-5">
      <PageHeader
        title="Tài liệu trợ lý AI"
        description="Tải và quản lý tài liệu để trợ lý AI trả lời câu hỏi của doanh nghiệp."
      />
      <RecordPanel title="Cách sử dụng">
        <ol className="list-decimal space-y-2 pl-5 text-sm text-fg-secondary">
          <li>Tải tài liệu lên. Khi xử lý thành công, trạng thái chuyển thành “Đang dùng”.</li>
          <li>Chọn “Thay thế” để cập nhật nội dung bằng file mới; không cần tạo thêm tài liệu.</li>
          <li>
            “Ngừng sử dụng” tạm dừng dùng tài liệu để trả lời. Chọn “Kích hoạt lại” khi muốn dùng
            tiếp.
          </li>
          <li>
            “Xóa vĩnh viễn” xóa hẳn tệp gốc, mọi phiên bản và dữ liệu tìm kiếm của tài liệu, đồng
            thời giải phóng một chỗ lưu. Không thể khôi phục.
          </li>
        </ol>
        <p className="mt-3 text-sm text-fg-muted">
          Chọn “Tải tệp gốc” để lưu đúng tệp và định dạng đã tải lên. Thông báo ở cuối trang hiển
          thị trong chat AI.
        </p>
      </RecordPanel>
      <ResourceFeedback
        {...resource}
        message={resource.error ? UPLOAD_ERRORS[resource.error.code ?? ''] : undefined}
      />
      <ResourceFeedback {...limits} />
      {downloadError ? <Alert tone="danger">{downloadError}</Alert> : null}
      {limits.data ? (
        <p>
          Tối đa {limits.data.maxDocumentsPerTenant} tài liệu được lưu (kể cả tạm ngừng hoặc xử lý
          lỗi); mỗi file {(limits.data.maxFileBytes / 1024 / 1024).toLocaleString('vi-VN')} MB
          {limits.data.maxPages ? `, tối đa ${limits.data.maxPages} trang quy đổi` : ''}. Loại file:{' '}
          {limits.data.allowedFileTypes.join(', ')}.
        </p>
      ) : null}
      {limits.data?.charactersPerPage ? (
        <p className="text-caption text-fg-muted">
          TXT, DOC và DOCX quy đổi {limits.data.charactersPerPage.toLocaleString('vi-VN')} ký tự
          thành một trang; số trang Word khai báo lớn hơn sẽ được áp dụng.
        </p>
      ) : null}
      <Button
        disabled={!resource.writable || !limits.writable || full}
        onClick={() => setEditing(null)}
      >
        Tải tài liệu lên
      </Button>
      {full ? (
        <p className="text-sm text-fg-muted">
          Đã đạt số tài liệu tối đa. Dùng “Thay thế” để cập nhật tài liệu hiện có, hoặc “Xóa vĩnh
          viễn” tài liệu không còn dùng để giải phóng chỗ.
        </p>
      ) : null}
      {resource.data?.length === 0 ? <p>Chưa có tài liệu.</p> : null}
      {resource.data?.map((item) => {
        const pendingDelete = DELETE_CODES.has(item.failureCode ?? '');
        return (
          <RecordPanel key={item.documentId} title={item.title}>
            <p className="break-words text-sm text-fg-secondary">{item.originalFileName}</p>
            <p>
              {pendingDelete ? 'Chờ xóa' : (statuses[item.status] ?? item.status)} · Phiên bản{' '}
              {item.sourceVersion}
            </p>
            <p>
              {item.characterCount.toLocaleString('vi-VN')} ký tự
              {item.pageCount ? ` · ${item.pageCount} trang` : ''}
            </p>
            {pendingDelete ? (
              <Alert tone="danger">
                Xóa chưa hoàn tất. Dữ liệu vẫn còn nhưng tài liệu không được dùng để trả lời câu
                hỏi. Chọn “Thử xóa lại” để hoàn tất.
              </Alert>
            ) : null}
            {item.failureCode && item.status !== 'FAILED' && !pendingDelete ? (
              <Alert tone="warning">
                Thao tác trước chưa hoàn tất. Trạng thái đã xác nhận được giữ nguyên; bạn có thể thử
                lại.
              </Alert>
            ) : null}
            {item.status === 'INACTIVE' && !pendingDelete ? (
              <p className="text-sm text-fg-muted">
                Tài liệu đang được giữ lại nhưng không được dùng để trả lời câu hỏi.
              </p>
            ) : null}
            {item.status === 'FAILED' ? (
              <Alert tone="warning">
                Chưa xử lý được tài liệu. Kiểm tra định dạng và tải lại file.
              </Alert>
            ) : null}
            <Button
              variant="primary"
              disabled={!item.hasOriginalFile || download.pending}
              onClick={() => void downloadOriginal(item)}
            >
              Tải tệp gốc
            </Button>
            {!item.hasOriginalFile ? (
              <p className="text-sm text-fg-muted">
                Chưa có tệp gốc để tải xuống. Chọn “Thay thế” để tải lại tệp.
              </p>
            ) : null}
            {pendingDelete ? (
              <Button
                variant="danger"
                disabled={!resource.writable}
                onClick={() => void deletePermanently(item)}
              >
                Thử xóa lại
              </Button>
            ) : (
              <Button
                variant="outline"
                disabled={!resource.writable}
                onClick={() => setEditing(item)}
              >
                Thay thế
              </Button>
            )}
            {!pendingDelete && (item.status === 'ACTIVE' || item.status === 'INACTIVE') ? (
              <Button
                variant="outline"
                disabled={!resource.writable}
                onClick={() =>
                  void resource.mutate(
                    path +
                      '/' +
                      encodeURIComponent(item.documentId) +
                      (item.status === 'INACTIVE' ? '/activate' : ''),
                    { version: item.version },
                    item.status === 'INACTIVE' ? 'POST' : 'DELETE',
                    query,
                  )
                }
              >
                {item.status === 'ACTIVE' ? 'Ngừng sử dụng' : 'Kích hoạt lại'}
              </Button>
            ) : null}
            {!pendingDelete && item.status !== 'PROCESSING' ? (
              <Button
                variant="danger"
                disabled={!resource.writable}
                onClick={() => setDeleting(item)}
              >
                Xóa vĩnh viễn
              </Button>
            ) : null}
          </RecordPanel>
        );
      })}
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
            apiRequest(path, {
              method: 'POST',
              body,
              query,
              authenticated: true,
              replayOnUnauthorized: false,
              signal,
            })
          }
          refresh={resource.reload}
          close={() => setEditing(undefined)}
        />
      ) : null}
      {editing != null && limits.data ? (
        <UploadForm
          key={editing?.documentId ?? 'new'}
          item={
            editing
              ? {
                  ...editing,
                  version:
                    resource.data?.find((x) => x.documentId === editing.documentId)?.version ??
                    editing.version,
                }
              : null
          }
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
            const result = await resource.mutate(
              path + (editing ? '/' + encodeURIComponent(editing.documentId) + '/versions' : ''),
              body,
              'POST',
              query,
            );
            if (result.status === 'success') setEditing(undefined);
          }}
        />
      ) : null}
      {tenant ? <PolicyEditor tenant={tenant} /> : null}
    </div>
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
  item: KnowledgeDocument | null;
  limits: KnowledgeLimits;
  busy: boolean;
  blocked: boolean;
  feedback: ReactNode;
  onUpload: (body: FormData) => Promise<void>;
  onCancel: () => void;
}) {
  const [title, setTitle] = useState(item?.title ?? '');
  const [file, setFile] = useState<File>();
  const [error, setError] = useState('');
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
    if (item) body.set('version', String(item.version));
    await onUpload(body);
  }
  return (
    <ConfirmDialog
      open
      title={item ? 'Thay tài liệu' : 'Tải tài liệu lên'}
      description={
        item
          ? 'Chọn file mới để thay nội dung tài liệu. Phiên bản tăng sau mỗi lần tải lên.'
          : 'Tài liệu sẽ được xử lý và dùng để trả lời câu hỏi về hiệp hội.'
      }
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
          className="block"
          type="file"
          disabled={busy}
          required
          accept={limits.allowedFileTypes.join(',')}
          onChange={(event) => setFile(event.target.files?.[0])}
        />
      </label>
    </ConfirmDialog>
  );
}
