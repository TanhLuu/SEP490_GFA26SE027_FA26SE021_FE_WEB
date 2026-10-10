import { useState } from 'react';
import { Link } from 'react-router';
import { Button, Alert } from '@/shared/ui';
import { Panel, DataForm, ResourceStatus } from '@/shared/ui/ManagementControls';
import { useManagedResource } from '@/shared/hooks/useManagedResource';
import {
  AI_ADMIN,
  aiApi,
  aiError,
  providerFields,
  modelFields,
  bodyWithEnabled,
  type AiProvider,
  type AiModel,
} from '../model/contracts';

export function AiProvidersPage() {
  const resource = useManagedResource(aiApi.providers);
  const [editing, setEditing] = useState<{ value: AiProvider | null } | null>(null);
  return (
    <div className="space-y-5">
      <h1 className="text-h1 font-bold">Provider AI</h1>
      <Alert>
        Chỉ cấu hình địa chỉ và tham chiếu credential. Khóa truy cập thật được đặt bên ngoài source.
        Bật provider không tự cấp quyền AI cho hiệp hội.
      </Alert>
      <ResourceStatus {...resource} errorMessage={aiError} />
      <Button disabled={!resource.writable} onClick={() => setEditing({ value: null })}>
        Thêm provider
      </Button>
      <Panel title="Danh sách provider">
        {resource.data?.length === 0 ? (
          <p>Chưa có provider AI. Thêm provider trước khi cấu hình model.</p>
        ) : null}
        {resource.data?.map((p) => (
          <div
            key={p.id}
            className="flex flex-wrap items-center justify-between gap-3 border-b border-border py-3"
          >
            <div>
              <p className="font-semibold">
                {p.displayName} · {p.code}
              </p>
              <p>
                {p.providerKind} · {p.baseUrl} · {p.isEnabled ? 'Bật' : 'Tắt'}
              </p>
            </div>
            <Button
              variant="outline"
              disabled={!resource.writable}
              onClick={() => setEditing({ value: p })}
            >
              Sửa provider
            </Button>
          </div>
        ))}
      </Panel>
      {editing ? (
        <Panel title={editing.value ? `Sửa provider ${editing.value.code}` : 'Thêm provider'}>
          <DataForm
            key={editing.value?.id ?? 'new-provider'}
            fields={providerFields(Boolean(editing.value))}
            initial={
              editing.value
                ? { ...editing.value, isEnabled: String(editing.value.isEnabled) }
                : { providerKind: 'LOCAL', adapterType: 'OPENAI_COMPATIBLE', isEnabled: 'false' }
            }
            busy={resource.busy}
            onSave={async (values) => {
              const { code, ...body } = values;
              const result = await resource.mutate(
                `${AI_ADMIN}/providers/${encodeURIComponent(editing.value?.code ?? String(code))}`,
                { method: 'PUT', body: bodyWithEnabled(body) },
              );
              if (result.status === 'success') setEditing(null);
              return result.status === 'success';
            }}
          />
          <Button variant="outline" disabled={resource.busy} onClick={() => setEditing(null)}>
            Hủy
          </Button>
        </Panel>
      ) : null}
      <Link className="text-action-primary" to="/admin/ai/models">
        Quản lý model AI
      </Link>
    </div>
  );
}

export function AiModelsPage() {
  const resource = useManagedResource(aiApi.models);
  const providers = useManagedResource(aiApi.providers);
  const [editing, setEditing] = useState<{ value: AiModel | null } | null>(null);
  const editingModel = editing?.value;
  const owner = editingModel ? providers.data?.find((p) => p.id === editingModel.providerId) : null;
  const ready = resource.writable && providers.status === 'success';
  return (
    <div className="space-y-5">
      <h1 className="text-h1 font-bold">Model AI</h1>
      <ResourceStatus {...resource} errorMessage={aiError} />
      {providers.error ? <ResourceStatus {...providers} errorMessage={aiError} /> : null}
      <Button
        disabled={!ready || !providers.data?.length}
        onClick={() => setEditing({ value: null })}
      >
        Thêm model
      </Button>
      <Panel title="Danh sách model">
        {resource.data?.length === 0 ? (
          <p>Chưa có model AI. Cấu hình provider rồi thêm model tương ứng.</p>
        ) : null}
        {resource.data?.map((m) => (
          <div
            key={m.id}
            className="flex flex-wrap items-center justify-between gap-3 border-b border-border py-3"
          >
            <div>
              <p className="font-semibold">
                {m.displayName} · {m.code}
              </p>
              <p>
                {providers.data?.find((p) => p.id === m.providerId)?.displayName ??
                  'Provider chưa tải'}{' '}
                · {m.providerModelName} · {m.modelKind} · {m.isEnabled ? 'Bật' : 'Tắt'}
              </p>
            </div>
            <Button variant="outline" disabled={!ready} onClick={() => setEditing({ value: m })}>
              Sửa model
            </Button>
          </div>
        ))}
      </Panel>
      {editing && (!editing.value || owner) ? (
        <Panel
          title={
            editing.value ? `Sửa model ${editing.value.code} (${owner?.displayName})` : 'Thêm model'
          }
        >
          <DataForm
            key={editing.value?.id ?? 'new-model'}
            fields={modelFields(providers.data ?? [], Boolean(editing.value))}
            initial={
              editing.value
                ? { ...editing.value, isEnabled: String(editing.value.isEnabled) }
                : { modelKind: 'CHAT', isEnabled: 'false' }
            }
            busy={resource.busy}
            validate={(v) =>
              v.contextWindow != null &&
              v.maxOutputTokens != null &&
              Number(v.maxOutputTokens) > Number(v.contextWindow)
                ? 'Token đầu ra không được vượt cửa sổ ngữ cảnh.'
                : undefined
            }
            onSave={async (values) => {
              const { code, ...body } = values;
              const result = await resource.mutate(
                `${AI_ADMIN}/models/${encodeURIComponent(editing.value?.code ?? String(code))}`,
                {
                  method: 'PUT',
                  body: {
                    ...bodyWithEnabled(body),
                    providerCode: owner?.code ?? body.providerCode,
                  },
                },
              );
              if (result.status === 'success') setEditing(null);
              return result.status === 'success';
            }}
          />
          <Button variant="outline" disabled={resource.busy} onClick={() => setEditing(null)}>
            Hủy
          </Button>
        </Panel>
      ) : null}
      <Link className="text-action-primary" to="/admin/ai/tenants">
        Cấu hình AI theo hiệp hội
      </Link>
    </div>
  );
}
