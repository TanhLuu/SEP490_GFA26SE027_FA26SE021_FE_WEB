import { useEffect, useState } from 'react';
import { useManagedResource } from '@/shared/hooks/useManagedResource';
import { Alert, Button, ConfirmDialog, Panel, SelectField, StatusBadge } from '@/shared/ui';
import { ResourceStatus } from '@/shared/ui/ManagementControls';
import { aiApi } from '../api/aiAdminApi';
import { aiError, type AiModel, type AiProvider, type AiRuntimeStatus } from '../model/contracts';
import { ConnectionCheck } from './ConnectionCheck';

export function AiRuntimePanel({
  providers = [],
  models = [],
  refreshKey,
  onRuntime,
}: {
  providers?: AiProvider[];
  models?: AiModel[];
  refreshKey?: number;
  /** Tells the catalog which models serve now, so it can mark them and protect them from deletion. */
  onRuntime?: (runtime: AiRuntimeStatus) => void;
}) {
  const resource = useManagedResource(aiApi.runtime, refreshKey);
  useEffect(() => {
    if (resource.data) onRuntime?.(resource.data);
  }, [resource.data, onRuntime]);
  return (
    <Panel
      title="Mô hình AI dùng chung"
      description="Mọi hiệp hội dùng chung hai mô hình này để hỏi đáp tài liệu, gợi ý đối tác B2B và phân tích hội viên."
      actions={
        resource.data ? (
          <StatusBadge
            label={resource.data.configured ? 'Đã cấu hình' : 'Cần chọn mô hình'}
            tone={resource.data.configured ? 'success' : 'warning'}
          />
        ) : null
      }
    >
      <ResourceStatus
        {...resource}
        status={resource.data ? 'success' : resource.status}
        errorMessage={aiError}
        showReload={Boolean(resource.error || resource.mutationError)}
      />
      {resource.data ? (
        <RuntimeForm
          key={`${resource.data.version}:${models.map((model) => model.id).join(',')}`}
          data={resource.data}
          providers={providers}
          models={models}
          writable={resource.writable}
          busy={resource.busy}
          onSave={async (chat, embedding, confirmed) => {
            const result = await resource.mutate(
              (context) =>
                aiApi.updateRuntime(
                  {
                    chat,
                    embedding,
                    expectedVersion: resource.data?.version ?? '',
                    embeddingReindexConfirmed: confirmed,
                  },
                  context,
                ),
              confirmed
                ? 'Đã đổi mô hình tìm kiếm. Hệ thống đang xử lý lại tài liệu trong nền.'
                : 'Đã đổi mô hình dùng chung.',
            );
            return result.status === 'success';
          }}
        />
      ) : null}
    </Panel>
  );
}

type Reference = { providerCode: string; modelCode: string };
type Kind = 'chat' | 'embedding';

const SLOTS: Record<Kind, { purpose: string; label: string; modelKind: string }> = {
  chat: {
    purpose: 'Đọc tài liệu, soạn câu trả lời và giải thích gợi ý.',
    label: 'Mô hình trả lời',
    modelKind: 'CHAT',
  },
  embedding: {
    purpose: 'Tìm đoạn tài liệu và hồ sơ doanh nghiệp liên quan.',
    label: 'Mô hình tìm kiếm',
    modelKind: 'EMBEDDING',
  },
};

function RuntimeForm({
  data,
  providers,
  models,
  writable,
  busy,
  onSave,
}: {
  data: AiRuntimeStatus;
  providers: AiProvider[];
  models: AiModel[];
  writable: boolean;
  busy: boolean;
  onSave: (chat: Reference, embedding: Reference, confirmed: boolean) => Promise<boolean>;
}) {
  function currentId(kind: Kind) {
    const ref = data[kind];
    const provider = providers.find((p) => p.code === ref?.providerCode);
    return models.find((m) => m.providerId === provider?.id && m.code === ref?.modelCode)?.id ?? '';
  }
  const [selected, setSelected] = useState<Record<Kind, string>>({
    chat: currentId('chat'),
    embedding: currentId('embedding'),
  });
  const [confirm, setConfirm] = useState(false);
  const enabled = models.filter(
    (model) => model.isEnabled && providers.some((p) => p.id === model.providerId && p.isEnabled),
  );
  function options(modelKind: string) {
    return enabled
      .filter((m) => m.modelKind === modelKind)
      .map((m) => ({
        value: m.id,
        label: `${m.displayName} · ${providers.find((p) => p.id === m.providerId)?.displayName ?? ''}`,
      }));
  }
  function reference(id: string) {
    const model = enabled.find((m) => m.id === id);
    const provider = providers.find((p) => p.id === model?.providerId);
    return model && provider ? { providerCode: provider.code, modelCode: model.code } : null;
  }
  async function save(confirmed = false) {
    const chat = reference(selected.chat);
    const embedding = reference(selected.embedding);
    if (chat && embedding && writable && (await onSave(chat, embedding, confirmed)))
      setConfirm(false);
  }
  const changedKinds = (['chat', 'embedding'] as const).filter(
    (kind) => selected[kind] !== currentId(kind),
  );
  // Re-indexing applies only when an embedding already in use is replaced.
  const embeddingChanged = changedKinds.includes('embedding') && Boolean(data.embedding);
  return (
    <div className="space-y-4">
      <div className="grid gap-x-8 gap-y-5 md:grid-cols-2">
        {(['chat', 'embedding'] as const).map((kind) => {
          const slot = SLOTS[kind];
          const current = data[kind];
          // The model chosen in the list, so it can be tried before it is put to use.
          const checked = reference(selected[kind]) ?? current;
          return (
            <div key={kind} className="flex min-w-0 flex-col gap-2">
              <SelectField
                label={slot.label}
                value={selected[kind]}
                disabled={!writable}
                placeholder="Chọn mô hình đang bật"
                options={options(slot.modelKind)}
                onChange={(e) => setSelected((value) => ({ ...value, [kind]: e.target.value }))}
                hint={
                  // The list names the model in use; say it here only while the list cannot.
                  current && !selected[kind]
                    ? `${slot.purpose} Đang dùng: ${current.displayName}.`
                    : current
                      ? slot.purpose
                      : `${slot.purpose} Chưa chọn mô hình.`
                }
              />
              {checked ? (
                <div>
                  <ConnectionCheck
                    key={`${checked.providerCode}:${checked.modelCode}`}
                    kind="models"
                    code={checked.modelCode}
                    providerCode={checked.providerCode}
                    compact
                  />
                </div>
              ) : null}
            </div>
          );
        })}
      </div>
      {changedKinds.length ? (
        <div className="space-y-3">
          {embeddingChanged ? (
            <Alert tone="warning">
              Đổi mô hình tìm kiếm thì hệ thống phải xử lý lại toàn bộ tài liệu và dữ liệu B2B.
              Trong lúc chờ vẫn hỏi đáp được, nhưng có thể tìm thiếu.
            </Alert>
          ) : null}
          <div className="flex flex-wrap justify-end gap-2">
            <Button
              variant="outline"
              disabled={busy}
              onClick={() =>
                setSelected({ chat: currentId('chat'), embedding: currentId('embedding') })
              }
            >
              Hủy thay đổi
            </Button>
            <Button
              disabled={!writable || !reference(selected.chat) || !reference(selected.embedding)}
              loading={busy}
              onClick={() => (embeddingChanged ? setConfirm(true) : void save())}
            >
              Sử dụng mô hình đã chọn
            </Button>
          </div>
        </div>
      ) : null}
      <ConfirmDialog
        open={confirm}
        title="Đổi mô hình tìm kiếm?"
        description="Hệ thống sẽ tự xử lý lại tài liệu và dữ liệu B2B trong nền. Trong lúc đó câu trả lời và gợi ý đối tác có thể còn thiếu."
        confirmLabel="Đổi mô hình"
        confirmVariant="primary"
        busy={busy}
        confirmDisabled={!writable}
        onConfirm={() => void save(true)}
        onCancel={() => setConfirm(false)}
      />
    </div>
  );
}
