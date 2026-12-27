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
          Là máy chủ chạy AI của bạn, thường dùng Ollama. Cũng dùng được vLLM, LM Studio hoặc máy
          chủ có API kiểu OpenAI.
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
            hint="Địa chỉ mà máy chủ BizConnect kết nối tới được, kết thúc bằng /v1."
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
                hint="Mặc định 1. Chỉ tăng khi máy chủ chạy được nhiều yêu cầu cùng lúc (OLLAMA_NUM_PARALLEL)."
              />
            </div>
          </details>
        </fieldset>
        <div className="management-form-actions">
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
  const [discovery, setDiscovery] = useState('Đang lấy danh sách mô hình…');
  useEffect(() => {
    const controller = new AbortController();
    void aiApi
      .availableModels(owner.code, controller.signal)
      .then((result) => {
        if (controller.signal.aborted) return;
        setAvailable(result.success ? (result.models ?? []) : []);
        setDiscovery(
          result.success
            ? 'Chọn trong danh sách bên dưới hoặc nhập đúng tên trên máy chủ.'
            : 'Chưa lấy được danh sách. Hãy nhập đúng tên trên máy chủ.',
        );
      })
      .catch(() => {
        if (!controller.signal.aborted)
          setDiscovery('Chưa lấy được danh sách. Hãy nhập đúng tên trên máy chủ.');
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
          Nhà cung cấp: {owner.displayName}. Lưu ở đây chưa làm đổi mô hình đang dùng chung.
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
              { value: 'CHAT', label: 'Trả lời câu hỏi (Chat)' },
              { value: 'EMBEDDING', label: 'Tìm kiếm nội dung (Embedding)' },
            ]}
          />
          <TextField
            label="Tên mô hình trên máy chủ"
            required
            maxLength={128}
            value={draft.providerModelName}
            onChange={(e) => setDraft({ ...draft, providerModelName: e.target.value })}
            hint={discovery}
          />
          {available.length ? (
            <SelectField
              label="Mô hình đã tải trên máy chủ"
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
                  hint="Độ dài tối đa mô hình đọc được mỗi lần. Để trống sẽ dùng mức mặc định của máy chủ."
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
                  hint="Độ dài tối đa của mỗi câu trả lời. Để trống sẽ dùng mức của hệ thống."
                />
              </div>
            </details>
          ) : null}
        </fieldset>
        <div className="management-form-actions">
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
