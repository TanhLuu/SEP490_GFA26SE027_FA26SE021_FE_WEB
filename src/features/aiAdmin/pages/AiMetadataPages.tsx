import { withFormSections } from '@/shared/ui/formSections';
import { ManagementWorkspace } from '@/shared/ui/ManagementWorkspace';
import { useEffect, useState } from 'react';

import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router';
import { UsagePolicyPanel } from '../components/UsagePolicyPanel';
import { AiStatisticsContent } from '../components/AiStatisticsContent';
import { EngagementModelsPanel } from '../components/EngagementModelsPanel';
import { Button, Alert, PageHeader, ConfirmDialog, FormDialog, buttonClassName } from '@/shared/ui';
import { DataForm, ResourceStatus } from '@/shared/ui/ManagementControls';
import { useManagedResource } from '@/shared/hooks/useManagedResource';

import { aiApi } from '../api/aiAdminApi';
import { AiAdminTabs } from '../components/AiAdminTabs';
import { AiProviderDetail, AiProvidersTable } from '../components/AiProviderPanels';
import { AI_TABS, type AiTab } from '../model/aiTabs';
import {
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
        actionsAlign="end"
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
        actionsAlign="end"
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

const providerDeletion = (provider: AiProvider): Deletion => ({
  kind: 'providers',
  code: provider.code,
  name: provider.displayName,
  providerCode: provider.code,
});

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
  initialTab?: AiTab;
}) {
  const navigate = useNavigate();
  const location = useLocation();
  const [params] = useSearchParams();

  const isDetail = providerCode !== undefined;
  const activeTab: AiTab =
    initialTab ??
    (location.pathname.endsWith('/policy')
      ? 'policy'
      : location.pathname.endsWith('/statistics')
        ? 'statistics'
        : location.pathname.endsWith('/engagement-models')
          ? 'engagement'
          : (params.get('tab') as AiTab) || 'providers');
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
    const result = await resource.mutate(
      (context) => aiApi.remove(deletion.kind, deletion.code, deletion.providerCode, context),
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
            isDetail ? (selected?.displayName ?? 'Chi tiết nhà cung cấp') : AI_TABS[activeTab].title
          }
          description={
            isDetail
              ? 'Thông tin kết nối và các mô hình của nhà cung cấp.'
              : AI_TABS[activeTab].description
          }
          actions={
            isDetail ? (
              <Link to="/admin/ai/providers" className={buttonClassName('outline')}>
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
      toolbar={!isDetail ? <AiAdminTabs active={activeTab} /> : null}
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
                const result = await resource.mutate((context) =>
                  aiApi.saveProvider(editingProvider.value?.code ?? String(code), body, context),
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
                const result = await resource.mutate((context) =>
                  aiApi.saveModel(
                    editingModel.value?.code ?? String(code),
                    { ...bodyWithEnabled(body), providerCode: selected.code },
                    context,
                  ),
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
        ) : activeTab === 'engagement' ? (
          <EngagementModelsPanel />
        ) : resource.status === 'success' ? (
          <AiProvidersTable
            providers={providers}
            models={models}
            writable={resource.writable}
            onEdit={(provider) => setEditingProvider({ value: provider })}
            onDelete={(provider) => setDeletion(providerDeletion(provider))}
          />
        ) : null
      ) : resource.status === 'success' ? (
        <AiProviderDetail
          provider={selected}
          models={selectedModels}
          writable={resource.writable}
          onEditProvider={() => selected && setEditingProvider({ value: selected })}
          onDeleteProvider={() => selected && setDeletion(providerDeletion(selected))}
          onAddModel={() => setEditingModel({ value: null })}
          onEditModel={(model) => setEditingModel({ value: model })}
          onDeleteModel={(model) =>
            selected &&
            setDeletion({
              kind: 'models',
              code: model.code,
              name: model.displayName,
              providerCode: selected.code,
            })
          }
        />
      ) : null}
    </ManagementWorkspace>
  );
}
