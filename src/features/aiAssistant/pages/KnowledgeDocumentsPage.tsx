import { useState, type ReactNode } from 'react';
import { useAuth } from '@/core/auth';
import { useTenantId } from '@/features/tenant';
import { useResource } from '@/shared/hooks/useResource';
import { Alert, Button, ConfirmDialog, PageHeader } from '@/shared/ui';
import { RecordPanel, ResourceFeedback } from '@/shared/ui/RecordView';
import { PolicyEditor } from '../components/PolicyEditor';
import {
  KNOWLEDGE_API as api,
  type KnowledgeCategory,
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
    'Đã đủ số tài liệu đang dùng. Hãy thay tài liệu hiện có hoặc ngừng tài liệu đó trước khi kích hoạt tài liệu khác.',
  KNOWLEDGE_DOCUMENT_PROCESSING: 'Tài liệu đang được xử lý. Chờ ít phút rồi tải lại.',
  KNOWLEDGE_DOCUMENT_NOT_READY: 'Tài liệu chưa sẵn sàng. Hãy thay thế bằng file hợp lệ.',
  AI_DOCUMENT_SYNC_UNAVAILABLE: 'Chưa kết nối được với AI. Tải lại dữ liệu rồi thử lại thao tác.',
  AI_DOCUMENT_SYNC_TIMEOUT: 'AI chưa phản hồi kịp. Tải lại dữ liệu rồi thử lại thao tác.',
};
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
  const categories = useResource<KnowledgeCategory[]>(
    tenant ? api + '/association/knowledge-document-categories' : null,
    query,
  );
  const limits = useResource<KnowledgeLimits>(tenant ? path + '/limits' : null, query);
  const [editing, setEditing] = useState<KnowledgeDocument | null | undefined>();
  const inUse = (resource.data ?? []).filter(
    (x) => x.status === 'ACTIVE' || x.status === 'PROCESSING',
  ).length;
  const full = limits.data ? inUse >= limits.data.maxDocumentsPerTenant : false;
  return (
    <div className="max-w-5xl space-y-5">
      <PageHeader
        title="Tài liệu trợ lý AI"
        description="Tải tài liệu để trợ lý AI trả lời câu hỏi của doanh nghiệp có nguồn trích dẫn."
      />
      <RecordPanel title="Cách sử dụng">
        <ol className="list-decimal space-y-2 pl-5 text-sm text-fg-secondary">
          <li>Tải tài liệu lên. Khi xử lý thành công, trạng thái chuyển thành “Đang dùng”.</li>
          <li>Chọn “Thay thế” để cập nhật nội dung bằng file mới; không cần tạo thêm tài liệu.</li>
          <li>
            “Ngừng sử dụng” tạm dừng dùng tài liệu để trả lời. Chọn “Kích hoạt lại” khi muốn dùng
            tiếp.
          </li>
        </ol>
        <p className="mt-3 text-sm text-fg-muted">
          Hệ thống giữ nội dung đã trích xuất, không giữ file gốc. Thông báo ở cuối trang hiển thị
          trong chat AI.
        </p>
      </RecordPanel>
      <ResourceFeedback
        {...resource}
        message={resource.error ? UPLOAD_ERRORS[resource.error.code ?? ''] : undefined}
      />
      <ResourceFeedback {...categories} />
      <ResourceFeedback {...limits} />
      {limits.data ? (
        <p>
          Tối đa {limits.data.maxDocumentsPerTenant} tài liệu; mỗi file{' '}
          {(limits.data.maxFileBytes / 1024 / 1024).toLocaleString('vi-VN')} MB
          {limits.data.maxPages ? `, tối đa ${limits.data.maxPages} trang` : ''}. Loại file:{' '}
          {limits.data.allowedFileTypes.join(', ')}.
        </p>
      ) : null}
      <Button
        disabled={
          !resource.writable ||
          !categories.writable ||
          !limits.writable ||
          full ||
          !categories.data?.some((x) => x.status === 'ACTIVE')
        }
        onClick={() => setEditing(null)}
      >
        Tải tài liệu lên
      </Button>
      {categories.data && !categories.data.some((x) => x.status === 'ACTIVE') ? (
        <Alert tone="warning">
          Chưa có loại tài liệu khả dụng trong cấu hình hệ thống. Vui lòng liên hệ bộ phận vận hành.
        </Alert>
      ) : null}
      {full ? (
        <p className="text-sm text-fg-muted">
          Đã đạt số tài liệu tối đa. Dùng “Thay thế” để cập nhật tài liệu hiện có.
        </p>
      ) : null}
      {resource.data?.length === 0 ? <p>Chưa có tài liệu.</p> : null}
      {resource.data?.map((item) => (
        <RecordPanel key={item.documentId} title={item.title}>
          <p>
            {categories.data?.find((x) => x.code === item.category)?.name ??
              'Loại tài liệu không còn sử dụng'}{' '}
            · {statuses[item.status] ?? item.status} · Phiên bản {item.sourceVersion}
          </p>
          <p>
            {item.characterCount.toLocaleString('vi-VN')} ký tự
            {item.pageCount ? ` · ${item.pageCount} trang` : ''}
          </p>
          {item.failureCode && item.status !== 'FAILED' ? (
            <Alert tone="warning">
              Thao tác trước chưa hoàn tất. Trạng thái đã xác nhận được giữ nguyên; bạn có thể thử
              lại.
            </Alert>
          ) : null}
          {item.status === 'INACTIVE' ? (
            <p className="text-sm text-fg-muted">
              Tài liệu đang được giữ lại nhưng không được dùng để trả lời câu hỏi.
            </p>
          ) : null}
          {item.status === 'INACTIVE' && full ? (
            <p className="text-sm text-fg-muted">
              Đã đủ số tài liệu đang dùng. Ngừng một tài liệu đang dùng trước khi kích hoạt lại tài
              liệu này.
            </p>
          ) : null}
          {item.status === 'FAILED' ? (
            <Alert tone="warning">
              Chưa xử lý được tài liệu. Kiểm tra định dạng và tải lại file.
            </Alert>
          ) : null}
          <Button variant="outline" disabled={!resource.writable} onClick={() => setEditing(item)}>
            Thay thế
          </Button>
          {item.status === 'ACTIVE' || item.status === 'INACTIVE' ? (
            <Button
              variant="outline"
              disabled={!resource.writable || (item.status === 'INACTIVE' && full)}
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
        </RecordPanel>
      ))}
      {editing !== undefined && categories.data && limits.data ? (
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
          categories={categories.data}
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
  categories,
  limits,
  busy,
  blocked,
  feedback,
  onUpload,
  onCancel,
}: {
  item: KnowledgeDocument | null;
  categories: KnowledgeCategory[];
  limits: KnowledgeLimits;
  busy: boolean;
  blocked: boolean;
  feedback: ReactNode;
  onUpload: (body: FormData) => Promise<void>;
  onCancel: () => void;
}) {
  const [title, setTitle] = useState(item?.title ?? '');
  const [category, setCategory] = useState(item?.category ?? '');
  const [file, setFile] = useState<File>();
  const [error, setError] = useState('');
  async function submit() {
    if (busy || blocked) return;
    setError('');
    if (!title.trim() || !categories.some((x) => x.code === category && x.status === 'ACTIVE')) {
      setError('Nhập tên và chọn loại tài liệu đang sử dụng.');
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
    body.set('category', category);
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
        Loại tài liệu
        <select
          className="min-h-10 w-full border border-border-strong bg-surface px-3 text-sm text-fg focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
          required
          value={category}
          disabled={busy}
          onChange={(event) => setCategory(event.target.value)}
        >
          <option value="">Chọn loại tài liệu</option>
          {categories
            .filter((x) => x.status === 'ACTIVE' || x.code === category)
            .map((x) => (
              <option key={x.code} value={x.code} disabled={x.status !== 'ACTIVE'}>
                {x.name}
              </option>
            ))}
        </select>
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
