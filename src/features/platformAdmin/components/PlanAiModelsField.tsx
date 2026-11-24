import { useEffect, useRef, useState, type Dispatch, type SetStateAction } from 'react';
import { aiError, type AiModel, type AiProvider } from '@/features/aiAdmin';
import type { PlanAiModel } from '@/features/platform';
import type { ResourceState } from '@/shared/hooks/useAsyncResource';
import { Button, ErrorBlock, LoadingBlock, SelectField } from '@/shared/ui';

type Loaded<T> = ResourceState<T> & { reload: () => void };

const MAX_MODELS = 8;

/**
 * The provider's models a plan gets when the provider is chosen: every enabled chat model, and one
 * embedding model unless the plan already has one (vectors of different embedding models cannot be
 * compared, so B2B matching uses a single one).
 */
function providerModels(
  provider: AiProvider,
  available: readonly AiModel[],
  current: readonly PlanAiModel[],
  models: readonly AiModel[],
): PlanAiModel[] {
  const own = available.filter((m) => m.providerId === provider.id);
  const hasEmbedding = current.some((entry) =>
    models.some((m) => m.code === entry.modelCode && m.modelKind === 'EMBEDDING'),
  );
  const embedding = hasEmbedding ? [] : own.filter((m) => m.modelKind === 'EMBEDDING').slice(0, 1);
  return [...own.filter((m) => m.modelKind === 'CHAT'), ...embedding]
    .map((m) => ({ providerCode: provider.code, modelCode: m.code }))
    .filter(
      (entry) =>
        !current.some(
          (r) => r.providerCode === entry.providerCode && r.modelCode === entry.modelCode,
        ),
    );
}

/** Ordered AI models of a plan, added per provider: its chat models plus one embedding model. */
export function PlanAiModelsField({
  providers,
  models,
  available,
  value,
  onChange,
  busy,
  error,
  autoFill = false,
}: {
  providers: Loaded<AiProvider[]>;
  models: Loaded<AiModel[]>;
  /** Enabled CHAT/EMBEDDING models of enabled providers. */
  available: readonly AiModel[];
  value: PlanAiModel[];
  onChange: Dispatch<SetStateAction<PlanAiModel[]>>;
  busy: boolean;
  error?: string;
  /** New plan: when only one provider is available, its models are filled in once. */
  autoFill?: boolean;
}) {
  const [providerToAdd, setProviderToAdd] = useState('');
  const options = (providers.data ?? []).filter(
    (p) => p.isEnabled && available.some((m) => m.providerId === p.id),
  );
  const filled = useRef(!autoFill);
  const only = options.length === 1 ? options[0] : undefined;
  useEffect(() => {
    if (filled.current || !only) return;
    filled.current = true;
    onChange((prev) =>
      prev.length ? prev : providerModels(only, available, prev, models.data ?? []),
    );
  }, [only, available, models.data, onChange]);

  function addProvider(id: string) {
    const provider = options.find((p) => p.id === id);
    if (!provider) return;
    onChange((prev) =>
      [...prev, ...providerModels(provider, available, prev, models.data ?? [])].slice(
        0,
        MAX_MODELS,
      ),
    );
  }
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
        Chọn nhà cung cấp AI: gói nhận model hội thoại và model embedding (dùng cho kết nối B2B) của
        nhà cung cấp đó. Có thể chọn thêm nhà cung cấp dự phòng; mỗi loại dùng thứ tự ưu tiên riêng,
        chuyển model khi provider lỗi theo chính sách hệ thống.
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
        label="Chọn nhà cung cấp AI"
        value={providerToAdd}
        disabled={busy || value.length >= MAX_MODELS}
        onChange={(e) => {
          addProvider(e.target.value);
          setProviderToAdd('');
        }}
        options={[
          { value: '', label: 'Chọn nhà cung cấp' },
          ...options.map((p) => ({
            value: p.id,
            label: `${p.displayName} · ${available
              .filter((m) => m.providerId === p.id)
              .map(
                (m) =>
                  `${m.displayName} (${m.modelKind === 'EMBEDDING' ? 'embedding' : 'hội thoại'})`,
              )
              .join(', ')}`,
          })),
        ]}
      />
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
