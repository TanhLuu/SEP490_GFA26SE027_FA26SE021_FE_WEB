import { useState } from 'react';
import { useLocation } from 'react-router';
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
import { AI_TABS, type AiTab } from '../model/aiTabs';

async function loadCatalog(signal: AbortSignal) {
  const [providers, models] = await Promise.all([aiApi.providers(signal), aiApi.models(signal)]);
  return { providers, models };
}
export function AiProvidersPage() {
  return <AiProviderWorkspace initialTab="providers" />;
}
export function AiProviderWorkspace({ initialTab }: { initialTab?: AiTab }) {
  const location = useLocation();
  const activeTab =
    initialTab ??
    (location.pathname.endsWith('/statistics')
      ? 'statistics'
      : location.pathname.endsWith('/engagement-models')
        ? 'engagement'
        : 'providers');
  const tab = AI_TABS[activeTab];
  if (activeTab === 'providers') return <CatalogWorkspace />;
  return (
    <ManagementWorkspace
      category="Quản trị AI"
      icon="ai"
      header={<PageHeader title={tab.title} description={tab.description} />}
    >
      {activeTab === 'statistics' ? <AiStatisticsContent /> : <EngagementModelsPanel />}
    </ManagementWorkspace>
  );
}
function CatalogWorkspace() {
  const resource = useManagedResource(loadCatalog);
  const [revision, setRevision] = useState(0);
  const [runtime, setRuntime] = useState<AiRuntimeStatus | null>(null);
  const [providerModal, setProviderModal] = useState<{ value: AiProvider | null } | null>(null);
  const [modelModal, setModelModal] = useState<{
    owner: AiProvider;
    value: AiModel | null;
  } | null>(null);
  const [deletion, setDeletion] = useState<{
    kind: 'providers' | 'models';
    code: string;
    providerCode: string;
    name: string;
  } | null>(null);
  const providers = resource.data?.providers ?? [];
  const models = resource.data?.models ?? [];
  const error = resource.mutationError ? aiError(resource.mutationError) : undefined;
  function changed() {
    setRevision((old) => old + 1);
  }
  async function remove() {
    if (!deletion) return;
    const result = await resource.mutate(
      (context) => aiApi.remove(deletion.kind, deletion.code, deletion.providerCode, context),
      'Đã xóa cấu hình.',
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
          description="Chọn model dùng chung và quản lý kết nối. Gói dịch vụ chỉ quy định quyền và số lượt."
        />
      }
      feedback={
        <ResourceStatus
          {...resource}
          showReload={Boolean(resource.error || resource.mutationError)}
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
              onClose={() => setProviderModal(null)}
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
              onClose={() => setModelModal(null)}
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
            description={`Xóa “${deletion?.name ?? ''}”? Chỉ xóa khi không còn được sử dụng hoặc có lịch sử tham chiếu.`}
            confirmLabel="Xóa"
            busy={resource.busy}
            confirmDisabled={!resource.writable}
            onConfirm={() => void remove()}
            onCancel={() => setDeletion(null)}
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
      {resource.status === 'success' ? (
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
            })
          }
        />
      ) : null}
    </ManagementWorkspace>
  );
}
