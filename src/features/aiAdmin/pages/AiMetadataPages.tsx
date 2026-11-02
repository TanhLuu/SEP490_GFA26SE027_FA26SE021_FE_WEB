import { withFormSections } from '@/shared/ui/formSections';
import { ManagementWorkspace } from '@/shared/ui/ManagementWorkspace';
import { useEffect, useState } from 'react';

import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router';
import { ConnectionCheck } from '../components/ConnectionCheck';
import { UsagePolicyPanel } from '../components/UsagePolicyPanel';
import { AiStatisticsContent } from '../components/AiStatisticsContent';
import {
  Button,
  Alert,
  PageHeader,
  Panel,
  EmptyBlock,
  ConfirmDialog,
  FormDialog,
  DetailList,
  Icon,
} from '@/shared/ui';
import { DataForm, ResourceStatus } from '@/shared/ui/ManagementControls';
import { useManagedResource } from '@/shared/hooks/useManagedResource';
import { formatMoney } from '@/shared/utils/formatMoney';
import { formatDateTime } from '@/shared/utils/formatDateTime';
import {
  AI_ADMIN,
  aiApi,
  aiError,
  providerBody,
  providerFields,
  modelBody,
  modelFields,
  bodyWithEnabled,
  type AiProvider,
  type AiModel,
} from '../model/contracts';

/* -------------------------------------------------------------------------- */
/*                               Provider Modal                               */
/* -------------------------------------------------------------------------- */

function ProviderModal({
  editing,
  busy,
  onClose,
  onSave,
}: {
  editing: { value: AiProvider | null };
  busy: boolean;
  onClose: () => void;
  onSave: (values: Record<string, unknown>) => Promise<boolean>;
}) {
  const isEdit = Boolean(editing.value);
  const [generatedCode] = useState(() => `provider-${crypto.randomUUID()}`);

  return (
    <FormDialog
      open
      title={isEdit ? `Sửa nhà cung cấp: ${editing.value?.displayName}` : 'Thêm nhà cung cấp AI'}
      description={
        isEdit
          ? 'Cập nhật địa chỉ kết nối và trạng thái sử dụng.'
          : 'Kết nối máy chủ AI tự host, ví dụ Ollama, vLLM hoặc LM Studio.'
      }
      busy={busy}
      onClose={onClose}
    >
      <p className="mb-4 text-body text-fg-secondary">
        Hệ thống chỉ dùng máy chủ AI tự host, dữ liệu không gửi ra dịch vụ bên ngoài.
      </p>

      <DataForm
        key={editing.value?.id ?? 'new-provider'}
        fields={withFormSections(providerFields(), {
          displayName: 'Thông tin nhà cung cấp',
          baseUrl: 'Kết nối dịch vụ',
          isEnabled: 'Trạng thái sử dụng',
        })}
        initial={
          editing.value
            ? { ...editing.value, isEnabled: String(editing.value.isEnabled) }
            : { isEnabled: 'false' }
        }
        busy={busy}
        label={isEdit ? 'Lưu thay đổi' : 'Thêm mới'}
        onSave={(values) =>
          onSave({
            ...providerBody(values),
            code: editing.value?.code ?? generatedCode,
          })
        }
      />
    </FormDialog>
  );
}

/* -------------------------------------------------------------------------- */
/*                                Model Modal                                 */
/* -------------------------------------------------------------------------- */

function ModelModal({
  editing,
  configuredModels,
  providers,
  owner,
  busy,
  onClose,
  onSave,
}: {
  editing: { value: AiModel | null };
  configuredModels: AiModel[];
  providers: AiProvider[];
  owner?: AiProvider | null;
  busy: boolean;
  onClose: () => void;
  onSave: (values: Record<string, string | number | null>) => Promise<boolean>;
}) {
  const isEdit = Boolean(editing.value);
  const [generatedCode] = useState(() => `model-${crypto.randomUUID()}`);
  const [providerName, setProviderName] = useState(editing.value?.providerModelName ?? '');
  const [modelKind, setModelKind] = useState<AiModel['modelKind']>(
    editing.value?.modelKind ?? 'CHAT',
  );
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

  return (
    <FormDialog
      open
      title={isEdit ? `Sửa mô hình: ${editing.value?.displayName}` : 'Thêm mô hình AI'}
      description={
        isEdit
          ? 'Cập nhật thông tin mô hình, giới hạn kỹ thuật và trạng thái.'
          : 'Khai báo mô hình đang có tại nhà cung cấp này.'
      }
      busy={busy}
      onClose={onClose}
    >
      {owner ? (
        <p className="mb-4 text-body text-fg-secondary">
          Nhà cung cấp: {owner.displayName} · {discovery}
        </p>
      ) : null}

      <DataForm
        key={editing.value?.id ?? 'new-model'}
        fields={withFormSections(
          modelFields(
            providers,
            isEdit,
            availableModels.length
              ? [...new Set([...availableModels, ...(providerName ? [providerName] : [])])]
              : [],
            modelKind,
          ).filter((field) => !owner || field.key !== 'providerCode'),
          {
            displayName: 'Thông tin mô hình',
            contextWindow: 'Giới hạn xử lý',
            isEnabled: 'Trạng thái sử dụng',
          },
        )}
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
          setModelKind(values.modelKind === 'EMBEDDING' ? 'EMBEDDING' : 'CHAT');
        }}
        onSave={(values) =>
          onSave(modelBody({ ...values, code: editing.value?.code ?? generatedCode }))
        }
      />
    </FormDialog>
  );
}

async function loadAiCatalog(signal: AbortSignal) {
  const [providers, models] = await Promise.all([aiApi.providers(signal), aiApi.models(signal)]);
  return { providers, models };
}

type Deletion = { kind: 'providers' | 'models'; code: string; name: string; providerCode: string };

export function AiProvidersPage() {
  return <AiProviderWorkspace initialTab="providers" />;
}

export function AiProviderDetailPage() {
  const { providerCode } = useParams<{ providerCode: string }>();
  return <AiProviderWorkspace key={providerCode} providerCode={providerCode} />;
}

export function AiProviderWorkspace({
  providerCode,
  initialTab,
}: {
  providerCode?: string;
  initialTab?: 'providers' | 'policy' | 'statistics';
}) {
  const navigate = useNavigate();
  const location = useLocation();
  const [params] = useSearchParams();

  const isDetail = providerCode !== undefined;
  const activeTab: 'providers' | 'policy' | 'statistics' =
    initialTab ??
    (location.pathname.endsWith('/policy')
      ? 'policy'
      : location.pathname.endsWith('/statistics')
        ? 'statistics'
        : (params.get('tab') as 'providers' | 'policy' | 'statistics') || 'providers');
  const resource = useManagedResource(loadAiCatalog);
  const [editingProvider, setEditingProvider] = useState<{ value: AiProvider | null } | null>(null);
  const [editingModel, setEditingModel] = useState<{ value: AiModel | null } | null>(null);
  const [deletion, setDeletion] = useState<Deletion | null>(null);
  const providers = resource.data?.providers ?? [];
  const models = resource.data?.models ?? [];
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
    <ManagementWorkspace
      category="Quản trị AI"
      icon="ai"
      header={
        <PageHeader
          title={
            isDetail
              ? (selected?.displayName ?? 'Chi tiết nhà cung cấp')
              : activeTab === 'policy'
                ? 'Chính sách AI'
                : activeTab === 'statistics'
                  ? 'Thống kê sử dụng AI'
                  : 'Nhà cung cấp và mô hình AI'
          }
          description={
            isDetail
              ? 'Thông tin kết nối và các mô hình của nhà cung cấp.'
              : activeTab === 'policy'
                ? 'Cách trả lời, độ dài câu trả lời, trí nhớ hội thoại, dùng lại câu trả lời và chuyển mô hình khi lỗi.'
                : activeTab === 'statistics'
                  ? 'Theo dõi yêu cầu thành công, lỗi và lượt sử dụng theo hiệp hội.'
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
            ) : activeTab === 'providers' ? (
              <Button
                disabled={!resource.writable}
                onClick={() => setEditingProvider({ value: null })}
              >
                Thêm nhà cung cấp
              </Button>
            ) : null
          }
        />
      }
      toolbar={
        !isDetail ? (
          <div className="flex border-b border-border gap-2" role="tablist">
            <Link
              id="ai-tab-providers"
              to="/admin/ai/providers"
              role="tab"
              aria-selected={activeTab === 'providers'}
              className={`flex items-center gap-2 px-5 py-3 text-sm font-semibold border-b-2 transition-all -mb-px ${
                activeTab === 'providers'
                  ? 'border-primary text-primary bg-primary/5 rounded-t-lg'
                  : 'border-transparent text-fg-muted hover:text-fg hover:border-border'
              }`}
            >
              <Icon name="ai" className="h-4 w-4" />
              <span>Nhà cung cấp và mô hình</span>
            </Link>
            <Link
              id="ai-tab-policy"
              to="/admin/ai/policy"
              role="tab"
              aria-selected={activeTab === 'policy'}
              className={`flex items-center gap-2 px-5 py-3 text-sm font-semibold border-b-2 transition-all -mb-px ${
                activeTab === 'policy'
                  ? 'border-primary text-primary bg-primary/5 rounded-t-lg'
                  : 'border-transparent text-fg-muted hover:text-fg hover:border-border'
              }`}
            >
              <Icon name="shield" className="h-4 w-4" />
              <span>Chính sách AI</span>
            </Link>
            <Link
              id="ai-tab-statistics"
              to="/admin/ai/statistics"
              role="tab"
              aria-selected={activeTab === 'statistics'}
              className={`flex items-center gap-2 px-5 py-3 text-sm font-semibold border-b-2 transition-all -mb-px ${
                activeTab === 'statistics'
                  ? 'border-primary text-primary bg-primary/5 rounded-t-lg'
                  : 'border-transparent text-fg-muted hover:text-fg hover:border-border'
              }`}
            >
              <Icon name="compass" className="h-4 w-4" />
              <span>Thống kê sử dụng</span>
            </Link>
          </div>
        ) : null
      }
      toolbarLabel="Phân hệ Quản trị AI"
      feedback={
        !isDetail && activeTab !== 'providers' ? null : (
          <ResourceStatus {...resource} errorMessage={aiError} />
        )
      }
      dialogs={
        <>
          {editingProvider ? (
            <ProviderModal
              editing={editingProvider}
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
              busy={resource.busy}
              onClose={() => setEditingModel(null)}
              onSave={async (values) => {
                const { code, ...body } = values;
                const result = await resource.mutate(
                  `${AI_ADMIN}/models/${encodeURIComponent(editingModel.value?.code ?? String(code))}`,
                  {
                    method: 'PUT',
                    body: { ...bodyWithEnabled(body), providerCode: selected.code },
                  },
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
        </>
      }
    >
      {!isDetail ? (
        activeTab === 'policy' ? (
          <UsagePolicyPanel />
        ) : activeTab === 'statistics' ? (
          <AiStatisticsContent />
        ) : resource.status === 'success' ? (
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
                          <div className="text-caption text-fg-muted">{provider.code}</div>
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
        ) : null
      ) : resource.status === 'success' ? (
        <>
          {selected ? (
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
                  { label: 'Địa chỉ API', value: selected.baseUrl, wide: true },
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
                            {model.modelKind === 'EMBEDDING' ? (
                              <div>Không áp dụng</div>
                            ) : (
                              <>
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
                              </>
                            )}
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
    </ManagementWorkspace>
  );
}
