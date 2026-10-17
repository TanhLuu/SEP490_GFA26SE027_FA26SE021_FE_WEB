import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link, useNavigate, useParams } from 'react-router';
import { ConnectionCheck } from '../components/ConnectionCheck';
import {
  Button,
  Alert,
  PageHeader,
  Panel,
  Icon,
  EmptyBlock,
  ConfirmDialog,
  DetailList,
} from '@/shared/ui';
import { DataForm, ResourceStatus } from '@/shared/ui/ManagementControls';
import { useManagedResource } from '@/shared/hooks/useManagedResource';
import { formatMoney } from '@/shared/utils/formatMoney';
import { formatDateTime } from '@/shared/utils/formatDateTime';
import {
  AI_ADMIN,
  aiApi,
  aiError,
  adapterLabel,
  apiKeyMissing,
  providerBody,
  providerFields,
  modelFields,
  bodyWithEnabled,
  type AiAdapter,
  type AiProvider,
  type AiModel,
} from '../model/contracts';

/* -------------------------------------------------------------------------- */
/*                               Provider Modal                               */
/* -------------------------------------------------------------------------- */

function ProviderModal({
  editing,
  adapters,
  busy,
  onClose,
  onSave,
}: {
  editing: { value: AiProvider | null };
  adapters: AiAdapter[];
  busy: boolean;
  onClose: () => void;
  onSave: (values: Record<string, unknown>) => Promise<boolean>;
}) {
  const isEdit = Boolean(editing.value);
  const [generatedCode] = useState(() => `provider-${crypto.randomUUID()}`);
  const [kind, setKind] = useState<AiProvider['providerKind']>(
    editing.value?.providerKind ?? 'LOCAL',
  );
  const [adapterCode, setAdapterCode] = useState(
    editing.value?.adapterType ?? adapters[0]?.code ?? 'OPENAI_COMPATIBLE',
  );
  const adapter = adapters.find((item) => item.code === adapterCode);
  // A key stored for another protocol is dropped when the protocol changes.
  const hasStoredKey =
    Boolean(editing.value?.credentialConfigured) && editing.value?.adapterType === adapterCode;

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape' && !busy) onClose();
    }
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [busy, onClose]);

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
      onClick={(e) => {
        if (e.target === e.currentTarget && !busy) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={isEdit ? 'Sửa cấu hình' : 'Thêm cấu hình'}
        className="relative w-full max-w-2xl rounded-2xl border border-slate-200/90 bg-white shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150"
      >
        <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50/70 px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <Icon name="platform" className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-h3 font-semibold text-fg">
                {isEdit
                  ? `Sửa nhà cung cấp: ${editing.value?.displayName}`
                  : 'Thêm nhà cung cấp AI'}
              </h2>
              <p className="text-caption text-fg-secondary">
                {isEdit
                  ? 'Cập nhật địa chỉ kết nối và trạng thái sử dụng.'
                  : 'Kết nối máy chủ AI nội bộ hoặc dịch vụ bên ngoài.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={onClose}
            aria-label="Đóng hộp thoại"
            className="rounded-xl p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition-colors"
          >
            <span className="text-xl font-bold leading-none">&times;</span>
          </button>
        </div>

        <div className="max-h-[80vh] overflow-y-auto p-6">
          <p className="mb-4 text-body text-fg-secondary">
            Chọn giao thức API của nhà cung cấp. API key được mã hóa khi lưu, có hiệu lực ngay và
            không bao giờ hiển thị lại.
          </p>
          {adapters.length === 0 ? (
            <Alert tone="warning">Không tải được danh sách giao thức từ dịch vụ AI.</Alert>
          ) : (
            <DataForm
              key={editing.value?.id ?? 'new-provider'}
              fields={providerFields(kind, adapters, adapter, hasStoredKey)}
              preservePasswordsOnFailure
              initial={
                editing.value
                  ? {
                      ...editing.value,
                      apiKey: '',
                      clearApiKey: 'false',
                      isEnabled: String(editing.value.isEnabled),
                    }
                  : {
                      apiKey: '',
                      providerKind: 'LOCAL',
                      adapterType: adapterCode,
                      isEnabled: 'false',
                    }
              }
              busy={busy}
              label={isEdit ? 'Lưu thay đổi' : 'Thêm mới'}
              onValuesChange={(values) => {
                setKind(values.providerKind === 'REMOTE' ? 'REMOTE' : 'LOCAL');
                if (values.adapterType) setAdapterCode(values.adapterType);
              }}
              validate={(values) => {
                if (values.clearApiKey === 'true' && values.apiKey)
                  return 'Chọn thay bằng khóa mới hoặc xóa API key, không chọn cả hai.';
                return apiKeyMissing(values, adapter, hasStoredKey)
                  ? 'Giao thức này cần API key. Nhập API key hoặc tắt nhà cung cấp.'
                  : undefined;
              }}
              onSave={(values) =>
                onSave({
                  ...providerBody(values, adapter),
                  code: editing.value?.code ?? generatedCode,
                })
              }
            />
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
}

/* -------------------------------------------------------------------------- */
/*                                Model Modal                                 */
/* -------------------------------------------------------------------------- */

function ModelModal({
  editing,
  configuredModels,
  providers,
  adapters,
  owner,
  busy,
  onClose,
  onSave,
}: {
  editing: { value: AiModel | null };
  configuredModels: AiModel[];
  providers: AiProvider[];
  adapters: AiAdapter[];
  owner?: AiProvider | null;
  busy: boolean;
  onClose: () => void;
  onSave: (values: Record<string, string | number | null>) => Promise<boolean>;
}) {
  const isEdit = Boolean(editing.value);
  const [generatedCode] = useState(() => `model-${crypto.randomUUID()}`);
  const [providerName, setProviderName] = useState(editing.value?.providerModelName ?? '');
  const supportsEmbedding =
    adapters.find((a) => a.code === owner?.adapterType)?.supportsEmbeddings ??
    owner?.adapterType === 'OPENAI_COMPATIBLE';
  const [availableModels, setAvailableModels] = useState<string[]>([]);
  const [discovery, setDiscovery] = useState('Đang lấy danh sách mô hình…');
  useEffect(() => {
    if (!owner) return;
    const controller = new AbortController();
    void aiApi
      .availableModels(owner.code, controller.signal)
      .then((result) => {
        if (controller.signal.aborted) return;
        setAvailableModels(result.success ? (result.models ?? []) : []);
        setDiscovery(
          result.success
            ? 'Danh sách mô hình đã được tải từ nhà cung cấp.'
            : 'Chưa lấy được danh sách. Bạn có thể nhập tên mô hình chính xác.',
        );
      })
      .catch(() => {
        if (!controller.signal.aborted)
          setDiscovery('Chưa lấy được danh sách. Bạn có thể nhập tên mô hình chính xác.');
      });
    return () => controller.abort();
  }, [owner]);

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape' && !busy) onClose();
    }
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [busy, onClose]);

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
      onClick={(e) => {
        if (e.target === e.currentTarget && !busy) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={isEdit ? 'Sửa cấu hình' : 'Thêm cấu hình'}
        className="relative w-full max-w-2xl rounded-2xl border border-slate-200/90 bg-white shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150"
      >
        <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50/70 px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <Icon name="ai" className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-h3 font-semibold text-fg">
                {isEdit ? `Sửa mô hình: ${editing.value?.displayName}` : 'Thêm mô hình AI'}
              </h2>
              <p className="text-caption text-fg-secondary">
                {isEdit
                  ? 'Cập nhật thông tin mô hình, giới hạn token và trạng thái.'
                  : 'Khai báo mô hình đang có tại nhà cung cấp này.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={onClose}
            aria-label="Đóng hộp thoại"
            className="rounded-xl p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition-colors"
          >
            <span className="text-xl font-bold leading-none">&times;</span>
          </button>
        </div>

        <div className="max-h-[80vh] overflow-y-auto p-6">
          {owner ? (
            <p className="mb-4 text-body text-fg-secondary">
              Nhà cung cấp: {owner.displayName} · {discovery}
            </p>
          ) : null}
          <DataForm
            key={editing.value?.id ?? 'new-model'}
            fields={modelFields(
              providers,
              isEdit,
              availableModels.length
                ? [...new Set([...availableModels, ...(providerName ? [providerName] : [])])]
                : [],
              supportsEmbedding,
            ).filter((field) => !owner || field.key !== 'providerCode')}
            initial={
              editing.value
                ? { ...editing.value, isEnabled: String(editing.value.isEnabled) }
                : { providerCode: owner?.code ?? '', modelKind: 'CHAT', isEnabled: 'false' }
            }
            busy={busy}
            label={isEdit ? 'Lưu thay đổi' : 'Thêm mới'}
            validate={(v) => {
              if (
                configuredModels.some(
                  (model) =>
                    model.id !== editing.value?.id &&
                    model.providerModelName === v.providerModelName &&
                    model.modelKind === v.modelKind,
                )
              )
                return 'Mô hình này đã có cấu hình cho chức năng đã chọn. Hãy sửa cấu hình đó hoặc chọn chức năng khác.';
              return v.contextWindow != null &&
                v.maxOutputTokens != null &&
                Number(v.maxOutputTokens) > Number(v.contextWindow)
                ? 'Token đầu ra không được vượt cửa sổ ngữ cảnh.'
                : undefined;
            }}
            onValuesChange={(values) => {
              setProviderName(String(values.providerModelName ?? ''));
            }}
            onSave={(values) => onSave({ ...values, code: editing.value?.code ?? generatedCode })}
          />
        </div>
      </div>
    </div>,
    document.body,
  );
}

async function loadAiCatalog(signal: AbortSignal) {
  const [providers, models, adapters] = await Promise.all([
    aiApi.providers(signal),
    aiApi.models(signal),
    aiApi.adapters(signal),
  ]);
  return { providers, models, adapters };
}

type Deletion = { kind: 'providers' | 'models'; code: string; name: string; providerCode: string };

export function AiProvidersPage() {
  return <AiProviderWorkspace />;
}

export function AiProviderDetailPage() {
  const { providerCode } = useParams<{ providerCode: string }>();
  return <AiProviderWorkspace key={providerCode} providerCode={providerCode} />;
}

function AiProviderWorkspace({ providerCode }: { providerCode?: string }) {
  const navigate = useNavigate();
  const isDetail = providerCode !== undefined;
  const resource = useManagedResource(loadAiCatalog);
  const [editingProvider, setEditingProvider] = useState<{ value: AiProvider | null } | null>(null);
  const [editingModel, setEditingModel] = useState<{ value: AiModel | null } | null>(null);
  const [deletion, setDeletion] = useState<Deletion | null>(null);
  const providers = resource.data?.providers ?? [];
  const models = resource.data?.models ?? [];
  const adapters = resource.data?.adapters ?? [];
  const selected = isDetail
    ? providers.find((provider) => provider.code === providerCode)
    : undefined;
  const selectedModels = models.filter((model) => model.providerId === selected?.id);

  async function remove() {
    if (!deletion) return;
    const query =
      deletion.kind === 'models'
        ? `?providerCode=${encodeURIComponent(deletion.providerCode)}`
        : '';
    const result = await resource.mutate(
      `${AI_ADMIN}/${deletion.kind}/${encodeURIComponent(deletion.code)}${query}`,
      { method: 'DELETE' },
      'Đã xóa thành công.',
    );
    if (result.status === 'success') {
      setDeletion(null);
      if (isDetail && deletion.kind === 'providers')
        navigate('/admin/ai/providers', { replace: true });
    }
  }

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-6">
      <PageHeader
        title={
          isDetail
            ? (selected?.displayName ?? 'Chi tiết nhà cung cấp')
            : 'Nhà cung cấp và mô hình AI'
        }
        description={
          isDetail
            ? 'Thông tin kết nối và các mô hình của nhà cung cấp.'
            : 'Quản lý nhà cung cấp và mô hình AI của hệ thống.'
        }
        actions={
          isDetail ? (
            <Link
              to="/admin/ai/providers"
              className="text-body font-medium text-primary hover:underline"
            >
              Quay lại danh sách nhà cung cấp
            </Link>
          ) : (
            <Button
              disabled={!resource.writable}
              onClick={() => setEditingProvider({ value: null })}
            >
              Thêm nhà cung cấp
            </Button>
          )
        }
      />
      <ResourceStatus {...resource} errorMessage={aiError} />
      {resource.status === 'success' ? (
        <>
          {!isDetail ? (
            <Panel title="Danh sách nhà cung cấp" flush>
              {providers.length === 0 ? (
                <EmptyBlock
                  title="Chưa có nhà cung cấp AI"
                  description="Thêm nhà cung cấp trước khi tạo mô hình."
                />
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-body">
                    <thead>
                      <tr className="border-b border-border bg-subtle text-caption text-fg-muted">
                        <th className="p-4">Nhà cung cấp</th>
                        <th className="p-4">Địa chỉ API</th>
                        <th className="p-4">Trạng thái</th>
                        <th className="p-4">Mô hình</th>
                        <th className="p-4">Thao tác</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {providers.map((provider) => (
                        <tr key={provider.id}>
                          <td className="p-4">
                            <Link
                              to={`/admin/ai/providers/${encodeURIComponent(provider.code)}`}
                              className="text-left font-semibold text-primary underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                            >
                              {provider.displayName}
                            </Link>
                            <div className="text-caption text-fg-muted">
                              {provider.code} · {adapterLabel(provider.adapterType, adapters)} ·{' '}
                              {provider.providerKind === 'LOCAL' ? 'Nội bộ' : 'Dịch vụ bên ngoài'}
                            </div>
                          </td>
                          <td className="p-4 break-all">{provider.baseUrl}</td>
                          <td className="p-4">{provider.isEnabled ? 'Đang bật' : 'Đang tắt'}</td>
                          <td className="p-4">
                            {models.filter((model) => model.providerId === provider.id).length}
                          </td>
                          <td className="p-4">
                            <div className="flex flex-wrap gap-2">
                              <ConnectionCheck kind="providers" code={provider.code} />
                              <Button
                                variant="outline"
                                disabled={!resource.writable}
                                onClick={() => setEditingProvider({ value: provider })}
                              >
                                Sửa nhà cung cấp
                              </Button>
                              <Button
                                variant="danger"
                                disabled={!resource.writable}
                                aria-label={`Xóa nhà cung cấp ${provider.displayName}`}
                                onClick={() =>
                                  setDeletion({
                                    kind: 'providers',
                                    code: provider.code,
                                    name: provider.displayName,
                                    providerCode: provider.code,
                                  })
                                }
                              >
                                Xóa
                              </Button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Panel>
          ) : selected ? (
            <Panel
              title="Thông tin nhà cung cấp"
              actions={
                <div className="flex flex-wrap gap-2">
                  <ConnectionCheck kind="providers" code={selected.code} />
                  <Button
                    variant="outline"
                    disabled={!resource.writable}
                    onClick={() => setEditingProvider({ value: selected })}
                  >
                    Sửa nhà cung cấp
                  </Button>
                  <Button
                    variant="danger"
                    disabled={!resource.writable}
                    aria-label={`Xóa nhà cung cấp ${selected.displayName}`}
                    onClick={() =>
                      setDeletion({
                        kind: 'providers',
                        code: selected.code,
                        name: selected.displayName,
                        providerCode: selected.code,
                      })
                    }
                  >
                    Xóa nhà cung cấp
                  </Button>
                </div>
              }
            >
              <DetailList
                items={[
                  { label: 'Tên nhà cung cấp', value: selected.displayName },
                  { label: 'Mã hệ thống', value: selected.code },
                  {
                    label: 'Loại kết nối',
                    value: selected.providerKind === 'LOCAL' ? 'Nội bộ' : 'Dịch vụ bên ngoài',
                  },
                  { label: 'Giao thức', value: adapterLabel(selected.adapterType, adapters) },
                  { label: 'Địa chỉ API', value: selected.baseUrl, wide: true },
                  {
                    label: 'API key',
                    value: selected.credentialConfigured
                      ? `Đã lưu${selected.credentialUpdatedAt ? ` (cập nhật ${formatDateTime(selected.credentialUpdatedAt)})` : ''}`
                      : 'Chưa có',
                  },
                  { label: 'Trạng thái', value: selected.isEnabled ? 'Đang bật' : 'Đang tắt' },
                  { label: 'Ngày tạo', value: formatDateTime(selected.createdAt) },
                  { label: 'Cập nhật lần cuối', value: formatDateTime(selected.updatedAt) },
                ]}
              />
            </Panel>
          ) : (
            <EmptyBlock
              title="Không tìm thấy nhà cung cấp"
              description="Nhà cung cấp không tồn tại hoặc đã được xóa. Hãy quay lại danh sách."
            />
          )}
          {selected ? (
            <Panel
              title={`Mô hình của ${selected.displayName}`}
              flush
              actions={
                <Button
                  disabled={!resource.writable}
                  onClick={() => setEditingModel({ value: null })}
                >
                  Thêm mô hình
                </Button>
              }
            >
              {selectedModels.length === 0 ? (
                <EmptyBlock
                  title="Nhà cung cấp chưa có mô hình"
                  description="Thêm mô hình đã có tại provider này."
                />
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-body">
                    <thead>
                      <tr className="border-b border-border bg-subtle text-caption text-fg-muted">
                        <th className="p-4">Mô hình</th>
                        <th className="p-4">Loại</th>
                        <th className="p-4">Giới hạn token</th>
                        <th className="p-4">Trạng thái</th>
                        <th className="p-4">Thao tác</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {selectedModels.map((model) => (
                        <tr key={model.id}>
                          <td className="p-4">
                            <div className="font-semibold">{model.displayName}</div>
                            <div className="text-caption text-fg-muted">
                              {model.code} · {model.providerModelName}
                            </div>
                          </td>
                          <td className="p-4">{model.modelKind}</td>
                          <td className="p-4 text-caption">
                            <div>
                              Ngữ cảnh:{' '}
                              {model.contextWindow == null
                                ? 'Mặc định'
                                : formatMoney(model.contextWindow)}
                            </div>
                            <div>
                              Đầu ra:{' '}
                              {model.maxOutputTokens == null
                                ? 'Theo mô hình và gói'
                                : formatMoney(model.maxOutputTokens)}
                            </div>
                          </td>
                          <td className="p-4">{model.isEnabled ? 'Đang bật' : 'Đang tắt'}</td>
                          <td className="p-4">
                            <div className="flex flex-wrap gap-2">
                              <ConnectionCheck
                                kind="models"
                                code={model.code}
                                providerCode={selected.code}
                              />
                              <Button
                                variant="outline"
                                disabled={!resource.writable}
                                onClick={() => setEditingModel({ value: model })}
                              >
                                Sửa mô hình
                              </Button>
                              <Button
                                variant="danger"
                                disabled={!resource.writable}
                                aria-label={`Xóa mô hình ${model.displayName}`}
                                onClick={() =>
                                  setDeletion({
                                    kind: 'models',
                                    code: model.code,
                                    name: model.displayName,
                                    providerCode: selected.code,
                                  })
                                }
                              >
                                Xóa
                              </Button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Panel>
          ) : null}
        </>
      ) : null}
      {editingProvider ? (
        <ProviderModal
          editing={editingProvider}
          adapters={adapters}
          busy={resource.busy}
          onClose={() => setEditingProvider(null)}
          onSave={async (values) => {
            const { code, ...body } = values;
            const result = await resource.mutate(
              `${AI_ADMIN}/providers/${encodeURIComponent(editingProvider.value?.code ?? String(code))}`,
              { method: 'PUT', body },
            );
            if (result.status === 'success') setEditingProvider(null);
            return result.status === 'success';
          }}
        />
      ) : null}
      {editingModel && selected ? (
        <ModelModal
          editing={editingModel}
          configuredModels={selectedModels}
          owner={selected}
          providers={[selected]}
          adapters={adapters}
          busy={resource.busy}
          onClose={() => setEditingModel(null)}
          onSave={async (values) => {
            const { code, ...body } = values;
            const result = await resource.mutate(
              `${AI_ADMIN}/models/${encodeURIComponent(editingModel.value?.code ?? String(code))}`,
              { method: 'PUT', body: { ...bodyWithEnabled(body), providerCode: selected.code } },
            );
            if (result.status === 'success') setEditingModel(null);
            return result.status === 'success';
          }}
        />
      ) : null}
      <ConfirmDialog
        open={deletion !== null}
        title={deletion?.kind === 'providers' ? 'Xóa nhà cung cấp' : 'Xóa mô hình'}
        description={`Xóa “${deletion?.name ?? ''}”? Chỉ xóa được khi không còn tham chiếu hoặc lịch sử sử dụng.`}
        confirmLabel="Xóa"
        busy={resource.busy}
        confirmDisabled={!resource.writable}
        onConfirm={() => void remove()}
        onCancel={() => setDeletion(null)}
      >
        {resource.mutationError ? (
          <Alert tone="danger">{aiError(resource.mutationError)}</Alert>
        ) : null}
      </ConfirmDialog>
    </div>
  );
}
