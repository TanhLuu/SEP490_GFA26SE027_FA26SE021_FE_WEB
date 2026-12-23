import { useState } from 'react';
import { useManagedResource } from '@/shared/hooks/useManagedResource';
import { Alert, ConfirmDialog, PageHeader } from '@/shared/ui';
import { ResourceStatus } from '@/shared/ui/ManagementControls';
import { ManagementWorkspace } from '@/shared/ui/ManagementWorkspace';
import { aiApi } from '../api/aiAdminApi';
import { AiRuntimePanel } from '../components/AiRuntimePanel';
import { AiProviderCatalog } from '../components/AiProviderPanels';
import { ModelModal, ProviderModal } from '../components/AiCatalogDialogs';
import { AiStatisticsContent } from '../components/AiStatisticsContent';
import { EngagementModelsPanel } from '../components/EngagementModelsPanel';
import { aiError, type AiModel, type AiProvider, type AiRuntimeStatus } from '../model/contracts';

async function loadCatalog(signal: AbortSignal) {
  const [providers, models] = await Promise.all([aiApi.providers(signal), aiApi.models(signal)]);
  return { providers, models };
}
export function AiStatisticsPage() {
  return (
    <ManagementWorkspace
      category="Quản trị AI"
      icon="ai"
      header={
        <PageHeader
          title="Thống kê sử dụng"
          description="Số câu hỏi và lượt phân tích hội viên của từng hiệp hội trong tháng này."
        />
      }
    >
      <AiStatisticsContent />
    </ManagementWorkspace>
  );
}

export function AiEngagementModelsPage() {
  return (
    <ManagementWorkspace
      category="Quản trị AI"
      icon="ai"
      header={
        <PageHeader
          title="Phân loại hội viên"
          description="Mô hình đoán hội viên nào có khả năng không gia hạn, dùng chung cho mọi hiệp hội."
        />
      }
    >
      <EngagementModelsPanel />
    </ManagementWorkspace>
  );
}

interface Deletion {
  kind: 'providers' | 'models';
  code: string;
  providerCode: string;
  name: string;
  searchModel: boolean;
}

/** What is lost and what stays, so the decision needs no knowledge of how the data is stored. */
function DeletionEffects({ deletion }: { deletion: Deletion }) {
  const effects =
    deletion.kind === 'providers'
      ? ['Chỉ xóa kết nối này khỏi BizConnect, máy chủ AI không bị ảnh hưởng.']
      : [
          ...(deletion.searchModel
            ? [
                'Xóa luôn dữ liệu tìm kiếm mà mô hình này đã tạo. Hệ thống không còn dùng dữ liệu đó.',
              ]
            : []),
          'Giữ nguyên số lượt đã dùng và lịch sử hỏi đáp.',
          deletion.searchModel
            ? 'Muốn dùng lại thì thêm lại mô hình và chờ hệ thống xử lý lại tài liệu.'
            : 'Muốn dùng lại thì thêm lại mô hình.',
          'Không xóa file mô hình trên máy chủ AI.',
        ];
  return (
    <>
      <p>
        Xóa <strong className="font-semibold">“{deletion.name}”</strong>?
      </p>
      <ul className="list-disc space-y-1 pl-5">
        {effects.map((effect) => (
          <li key={effect}>{effect}</li>
        ))}
      </ul>
    </>
  );
}

export function AiProvidersPage() {
  const resource = useManagedResource(loadCatalog);
  const [revision, setRevision] = useState(0);
  const [runtime, setRuntime] = useState<AiRuntimeStatus | null>(null);
  const [providerModal, setProviderModal] = useState<{ value: AiProvider | null } | null>(null);
  const [modelModal, setModelModal] = useState<{
    owner: AiProvider;
    value: AiModel | null;
  } | null>(null);
  const [deletion, setDeletion] = useState<Deletion | null>(null);
  const providers = resource.data?.providers ?? [];
  const models = resource.data?.models ?? [];
  const error = resource.mutationError ? aiError(resource.mutationError) : undefined;
  const dialogOpen = Boolean(providerModal ?? modelModal ?? deletion);
  /** Closing a dialog also leaves its error behind; a refused change must not lock the rest of the page. */
  function close(dialog: () => void) {
    dialog();
    if (resource.mutationError) resource.reload();
  }
  function changed() {
    setRevision((old) => old + 1);
  }
  async function remove() {
    if (!deletion) return;
    const result = await resource.mutate(
      (context) => aiApi.remove(deletion.kind, deletion.code, deletion.providerCode, context),
      `Đã xóa “${deletion.name}”.`,
    );
    if (result.status === 'success') {
      setDeletion(null);
      changed();
    }
  }
  return (
    <ManagementWorkspace
      category="Quản trị AI"
      icon="ai"
      header={
        <PageHeader
          title="Cấu hình AI"
          description="Chọn mô hình AI cho cả nền tảng và quản lý máy chủ chạy AI."
        />
      }
      feedback={
        <ResourceStatus
          {...resource}
          // A reload keeps the list on screen; an open dialog shows its own error.
          status={resource.data ? 'success' : resource.status}
          mutationError={dialogOpen ? null : resource.mutationError}
          showReload={Boolean(resource.error || (resource.mutationError && !dialogOpen))}
          errorMessage={aiError}
        />
      }
      dialogs={
        <>
          {providerModal ? (
            <ProviderModal
              editing={providerModal.value}
              busy={resource.busy}
              disabled={!resource.writable}
              error={error}
              onClose={() => close(() => setProviderModal(null))}
              onSave={async (code, body) => {
                const result = await resource.mutate((context) =>
                  aiApi.saveProvider(code, body, context),
                );
                if (result.status === 'success') {
                  setProviderModal(null);
                  changed();
                }
              }}
            />
          ) : null}
          {modelModal ? (
            <ModelModal
              editing={modelModal.value}
              owner={modelModal.owner}
              busy={resource.busy}
              disabled={!resource.writable}
              error={error}
              onClose={() => close(() => setModelModal(null))}
              onSave={async (code, body) => {
                const result = await resource.mutate((context) =>
                  aiApi.saveModel(code, body, context),
                );
                if (result.status === 'success') {
                  setModelModal(null);
                  changed();
                }
              }}
            />
          ) : null}
          <ConfirmDialog
            open={deletion !== null}
            title={deletion?.kind === 'providers' ? 'Xóa nhà cung cấp' : 'Xóa mô hình'}
            description={deletion ? <DeletionEffects deletion={deletion} /> : null}
            confirmLabel="Xóa"
            busy={resource.busy}
            confirmDisabled={!resource.writable}
            onConfirm={() => void remove()}
            onCancel={() => close(() => setDeletion(null))}
          >
            {error ? <Alert tone="danger">{error}</Alert> : null}
          </ConfirmDialog>
        </>
      }
    >
      <AiRuntimePanel
        refreshKey={revision}
        providers={providers}
        models={models}
        onRuntime={setRuntime}
      />
      {resource.data ? (
        <AiProviderCatalog
          providers={providers}
          models={models}
          runtime={runtime}
          writable={resource.writable}
          onAdd={() => setProviderModal({ value: null })}
          onEdit={(value) => setProviderModal({ value })}
          onDelete={(provider) =>
            setDeletion({
              kind: 'providers',
              code: provider.code,
              name: provider.displayName,
              providerCode: provider.code,
              searchModel: false,
            })
          }
          onAddModel={(owner) => setModelModal({ owner, value: null })}
          onEditModel={(owner, value) => setModelModal({ owner, value })}
          onDeleteModel={(owner, model) =>
            setDeletion({
              kind: 'models',
              code: model.code,
              name: model.displayName,
              providerCode: owner.code,
              searchModel: model.modelKind === 'EMBEDDING',
            })
          }
        />
      ) : null}
    </ManagementWorkspace>
  );
}
