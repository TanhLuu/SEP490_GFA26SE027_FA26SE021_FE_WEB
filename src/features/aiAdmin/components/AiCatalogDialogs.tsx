import { useEffect, useState, type FormEvent } from 'react';
import { Alert, Button, CheckboxField, FormDialog, SelectField, TextField } from '@/shared/ui';
import { aiApi } from '../api/aiAdminApi';
import type { AiModel, AiModelRequest, AiProvider, AiProviderRequest } from '../model/contracts';

export function ProviderModal({
  editing,
  busy,
  disabled = false,
  error,
  onClose,
  onSave,
}: {
  editing: AiProvider | null;
  busy: boolean;
  disabled?: boolean;
  error?: string;
  onClose: () => void;
  onSave: (code: string, body: AiProviderRequest) => Promise<void>;
}) {
  const [code] = useState(editing?.code ?? `provider-${crypto.randomUUID()}`);
  const [draft, setDraft] = useState<AiProviderRequest>({
    displayName: editing?.displayName ?? 'Ollama',
    baseUrl: editing?.baseUrl ?? '',
    isEnabled: editing?.isEnabled ?? true,
    maxConcurrency: editing?.maxConcurrency ?? 1,
  });
  useEffect(() => {
    if (editing) return;
    const controller = new AbortController();
    void aiApi
      .runtime(controller.signal)
      .then((runtime) => {
        if (!controller.signal.aborted)
          setDraft((old) =>
            old.baseUrl ? old : { ...old, baseUrl: runtime.defaultProviderBaseUrl ?? '' },
          );
      })
      .catch(() => {
        /* The operator can enter the address when defaults cannot be loaded. */
      });
    return () => controller.abort();
  }, [editing]);
  function submit(event: FormEvent) {
    event.preventDefault();
    if (!busy && !disabled)
      void onSave(code, {
        ...draft,
        displayName: draft.displayName.trim(),
        baseUrl: draft.baseUrl.trim(),
      });
  }
  return (
    <FormDialog
      open
      title={editing ? 'Sửa nhà cung cấp' : 'Thêm nhà cung cấp AI'}
      busy={busy}
      onClose={onClose}
    >
      <form className="space-y-4" onSubmit={submit}>
        <p className="text-body text-fg-secondary">
          Mặc định dùng Ollama. Có thể kết nối vLLM, LM Studio hoặc máy chủ tự host có API tương
          thích OpenAI.
        </p>
        {error ? <Alert tone="danger">{error}</Alert> : null}
        <fieldset disabled={busy || disabled} className="space-y-4">
          <TextField
            label="Tên nhà cung cấp"
            required
            maxLength={128}
            value={draft.displayName}
            onChange={(e) => setDraft({ ...draft, displayName: e.target.value })}
          />
          <TextField
            label="Địa chỉ API"
            required
            type="url"
            maxLength={512}
            value={draft.baseUrl}
            onChange={(e) => setDraft({ ...draft, baseUrl: e.target.value })}
            hint="Địa chỉ mà backend AI truy cập được, kết thúc bằng /v1; không phải địa chỉ trình duyệt của bạn."
          />
          <CheckboxField
            label="Bật nhà cung cấp"
            checked={draft.isEnabled}
            onChange={(value) => setDraft({ ...draft, isEnabled: value })}
          />
          <details className="rounded-lg border border-border p-4">
            <summary className="cursor-pointer font-medium text-fg">Nâng cao</summary>
            <div className="mt-4">
              <TextField
                label="Số yêu cầu máy chủ chạy cùng lúc"
                type="number"
                min={1}
                max={16}
                step={1}
                required
                value={draft.maxConcurrency}
                onChange={(e) => setDraft({ ...draft, maxConcurrency: e.target.valueAsNumber })}
                hint="Mặc định 1. Chỉ tăng khi khớp OLLAMA_NUM_PARALLEL hoặc năng lực máy chủ; các provider cùng địa chỉ dùng chung số suất."
              />
            </div>
          </details>
        </fieldset>
        <div className="flex justify-end gap-3">
          <Button variant="outline" disabled={busy} onClick={onClose}>
            Hủy
          </Button>
          <Button type="submit" disabled={disabled} loading={busy}>
            Lưu nhà cung cấp
          </Button>
        </div>
      </form>
    </FormDialog>
  );
}

export function ModelModal({
  editing,
  owner,
  busy,
  disabled = false,
  error,
  onClose,
  onSave,
}: {
  editing: AiModel | null;
  owner: AiProvider;
  busy: boolean;
  disabled?: boolean;
  error?: string;
  onClose: () => void;
  onSave: (code: string, body: AiModelRequest) => Promise<void>;
}) {
  const [code] = useState(editing?.code ?? `model-${crypto.randomUUID()}`);
  const [draft, setDraft] = useState<AiModelRequest>({
    providerCode: owner.code,
    displayName: editing?.displayName ?? '',
    providerModelName: editing?.providerModelName ?? '',
    modelKind: editing?.modelKind ?? 'CHAT',
    contextWindow: editing?.contextWindow ?? null,
    maxOutputTokens: editing?.maxOutputTokens ?? null,
    isEnabled: editing?.isEnabled ?? true,
  });
  const [available, setAvailable] = useState<string[]>([]);
  const [discovery, setDiscovery] = useState('Đang lấy danh sách model…');
  useEffect(() => {
    const controller = new AbortController();
    void aiApi
      .availableModels(owner.code, controller.signal)
      .then((result) => {
        if (controller.signal.aborted) return;
        setAvailable(result.success ? (result.models ?? []) : []);
        setDiscovery(
          result.success
            ? 'Danh sách lấy từ máy chủ; có thể nhập tên model khác.'
            : 'Chưa lấy được danh sách. Nhập tên model chính xác trên máy chủ.',
        );
      })
      .catch(() => {
        if (!controller.signal.aborted)
          setDiscovery('Chưa lấy được danh sách. Nhập tên model chính xác trên máy chủ.');
      });
    return () => controller.abort();
  }, [owner.code]);
  function submit(event: FormEvent) {
    event.preventDefault();
    if (!busy && !disabled)
      void onSave(code, {
        ...draft,
        displayName: draft.displayName.trim(),
        providerModelName: draft.providerModelName.trim(),
        ...(draft.modelKind === 'EMBEDDING' ? { contextWindow: null, maxOutputTokens: null } : {}),
      });
  }
  return (
    <FormDialog
      open
      title={editing ? 'Sửa mô hình' : 'Thêm mô hình AI'}
      busy={busy}
      onClose={onClose}
    >
      <form className="space-y-4" onSubmit={submit}>
        <p className="text-body text-fg-secondary">
          Nhà cung cấp: {owner.displayName}. Thêm vào danh mục chưa thay đổi model đang phục vụ.
        </p>
        {error ? <Alert tone="danger">{error}</Alert> : null}
        <fieldset disabled={busy || disabled} className="space-y-4">
          <TextField
            label="Tên hiển thị"
            required
            maxLength={128}
            value={draft.displayName}
            onChange={(e) => setDraft({ ...draft, displayName: e.target.value })}
          />
          <SelectField
            label="Chức năng"
            value={draft.modelKind}
            onChange={(e) =>
              setDraft({
                ...draft,
                modelKind: e.target.value === 'EMBEDDING' ? 'EMBEDDING' : 'CHAT',
              })
            }
            options={[
              { value: 'CHAT', label: 'Trả lời và giải thích (Chat)' },
              { value: 'EMBEDDING', label: 'Tìm nội dung (Embedding)' },
            ]}
          />
          <TextField
            label="Tên model trên máy chủ"
            required
            maxLength={128}
            value={draft.providerModelName}
            onChange={(e) => setDraft({ ...draft, providerModelName: e.target.value })}
            hint={discovery}
          />
          {available.length ? (
            <SelectField
              label="Chọn nhanh model đã tải"
              value={available.includes(draft.providerModelName) ? draft.providerModelName : ''}
              placeholder="Chọn từ máy chủ"
              onChange={(e) =>
                setDraft((old) => ({
                  ...old,
                  providerModelName: e.target.value,
                  displayName: old.displayName || e.target.value,
                }))
              }
              options={available.map((value) => ({ value, label: value }))}
            />
          ) : null}
          <CheckboxField
            label="Bật mô hình"
            checked={draft.isEnabled}
            onChange={(value) => setDraft({ ...draft, isEnabled: value })}
          />
          {draft.modelKind === 'CHAT' ? (
            <details className="rounded-lg border border-border p-4">
              <summary className="cursor-pointer font-medium text-fg">Nâng cao</summary>
              <div className="mt-4 space-y-4">
                <TextField
                  label="Cửa sổ ngữ cảnh (token)"
                  type="number"
                  min={1}
                  step={1}
                  value={draft.contextWindow ?? ''}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      contextWindow: e.target.value ? e.target.valueAsNumber : null,
                    })
                  }
                  hint="Để trống dùng mức mặc định máy chủ. Không vượt ngữ cảnh máy chủ đã nạp."
                />
                <TextField
                  label="Token đầu ra tối đa"
                  type="number"
                  min={1}
                  step={1}
                  value={draft.maxOutputTokens ?? ''}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      maxOutputTokens: e.target.value ? e.target.valueAsNumber : null,
                    })
                  }
                  hint="Để trống vẫn áp dụng ngân sách sinh văn bản của hệ thống; đây không phải số lượt trong gói."
                />
              </div>
            </details>
          ) : null}
        </fieldset>
        <div className="flex justify-end gap-3">
          <Button variant="outline" disabled={busy} onClick={onClose}>
            Hủy
          </Button>
          <Button type="submit" disabled={disabled} loading={busy}>
            Lưu mô hình
          </Button>
        </div>
      </form>
    </FormDialog>
  );
}
