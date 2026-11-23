import { useState, type Dispatch, type SetStateAction } from 'react';
import { aiError, type AiModel, type AiProvider } from '@/features/aiAdmin';
import type { PlanAiModel } from '@/features/platform';
import type { ResourceState } from '@/shared/hooks/useAsyncResource';
import { Button, ErrorBlock, LoadingBlock, SelectField } from '@/shared/ui';

type Loaded<T> = ResourceState<T> & { reload: () => void };

/** Ordered AI models of a plan: chat models, plus embedding models when B2B matching is sold. */
export function PlanAiModelsField({
  providers,
  models,
  available,
  value,
  onChange,
  busy,
  error,
}: {
  providers: Loaded<AiProvider[]>;
  models: Loaded<AiModel[]>;
  /** Enabled CHAT/EMBEDDING models of enabled providers. */
  available: readonly AiModel[];
  value: PlanAiModel[];
  onChange: Dispatch<SetStateAction<PlanAiModel[]>>;
  busy: boolean;
  error?: string;
}) {
  const [modelToAdd, setModelToAdd] = useState('');
  function moveModel(index: number, delta: number) {
    onChange((before) => {
      const next = [...before];
      const target = index + delta;
      if (target < 0 || target >= next.length) return before;
      const current = next[index];
      const neighbor = next[target];
      if (!current || !neighbor) return before;
      next[index] = neighbor;
      next[target] = current;
      return next;
    });
  }
  return (
    <fieldset className="space-y-3">
      <legend className="text-body font-semibold">Model AI trong gói (theo thứ tự ưu tiên)</legend>
      <p className="text-caption text-fg-secondary">
        Chọn ít nhất một model hội thoại. Gói có kết nối B2B cần thêm model embedding. Mỗi loại dùng
        thứ tự ưu tiên riêng; chuyển model khi provider lỗi theo chính sách hệ thống.
      </p>
      {providers.status === 'error' ? (
        <ErrorBlock
          error={providers.error}
          message={aiError(providers.error)}
          onRetry={providers.reload}
        />
      ) : null}
      {models.status === 'error' ? (
        <ErrorBlock error={models.error} message={aiError(models.error)} onRetry={models.reload} />
      ) : null}
      {providers.status === 'loading' || models.status === 'loading' ? <LoadingBlock /> : null}
      <SelectField
        label="Chọn model hội thoại hoặc embedding"
        value={modelToAdd}
        onChange={(e) => setModelToAdd(e.target.value)}
        options={[
          { value: '', label: 'Chọn model' },
          ...available.map((m) => ({
            value: m.id,
            label: `${providers.data?.find((p) => p.id === m.providerId)?.displayName} · ${m.displayName} · ${m.modelKind === 'EMBEDDING' ? 'Embedding' : 'Hội thoại'}`,
          })),
        ]}
      />
      <Button
        variant="outline"
        disabled={busy || !modelToAdd || value.length >= 8}
        onClick={() => {
          const model = available.find((m) => m.id === modelToAdd);
          const provider = providers.data?.find((p) => p.id === model?.providerId);
          if (
            !model ||
            !provider ||
            value.some((r) => r.providerCode === provider.code && r.modelCode === model.code)
          )
            return;
          onChange((prev) => [...prev, { providerCode: provider.code, modelCode: model.code }]);
          setModelToAdd('');
        }}
      >
        Thêm model vào gói
      </Button>
      {value.map((entry, index) => (
        <div
          key={`${entry.providerCode}/${entry.modelCode}`}
          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white p-3 shadow-xs"
        >
          <div className="flex items-center gap-2">
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-blue-50 text-xs font-bold text-blue-700 border border-blue-200">
              {index + 1}
            </span>
            <span className="text-sm font-semibold text-slate-800">
              {entry.providerCode} / {entry.modelCode}
            </span>
          </div>
          <div className="flex items-center gap-1">
            <Button
              variant="ghost"
              disabled={busy || index === 0}
              onClick={() => moveModel(index, -1)}
            >
              Lên
            </Button>
            <Button
              variant="ghost"
              disabled={busy || index === value.length - 1}
              onClick={() => moveModel(index, 1)}
            >
              Xuống
            </Button>
            <Button
              variant="ghost"
              disabled={busy}
              onClick={() => onChange((prev) => prev.filter((_, i) => i !== index))}
            >
              Bỏ model
            </Button>
          </div>
        </div>
      ))}
      {error ? (
        <p role="alert" className="text-caption text-fg-secondary">
          {error}
        </p>
      ) : null}
    </fieldset>
  );
}
