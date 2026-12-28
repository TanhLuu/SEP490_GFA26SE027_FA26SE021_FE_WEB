import { TableRow } from '@/shared/ui/TableRow';
import { Button, EmptyBlock, Icon, Panel, StatusBadge } from '@/shared/ui';
import { LIST_TD, LIST_TH, RowIconButton } from '@/shared/ui/ListToolbar';
import { formatMoney } from '@/shared/utils/formatMoney';
import type { AiModel, AiProvider, AiRuntimeStatus } from '../model/contracts';
import { ConnectionCheck } from './ConnectionCheck';

/**
 * Every AI provider with its models on one page: SA adds, edits and checks providers and models here
 * without opening a separate detail page. Edit, delete and dialogs stay with the workspace.
 */
export function AiProviderCatalog({
  providers,
  models,
  writable,
  onAdd,
  onEdit,
  onDelete,
  onAddModel,
  onEditModel,
  onDeleteModel,
  runtime,
}: {
  providers: readonly AiProvider[];
  models: readonly AiModel[];
  writable: boolean;
  /** The shared pair in use: its models are marked and cannot be deleted from here. */
  runtime?: AiRuntimeStatus | null;
  onAdd: () => void;
  onEdit: (provider: AiProvider) => void;
  onDelete: (provider: AiProvider) => void;
  onAddModel: (provider: AiProvider) => void;
  onEditModel: (provider: AiProvider, model: AiModel) => void;
  onDeleteModel: (provider: AiProvider, model: AiModel) => void;
}) {
  return (
    <Panel
      title="Nhà cung cấp và mô hình"
      description="Máy chủ AI tự host (Ollama, vLLM…) và các mô hình đã tải trên đó."
      flush
      actions={
        <Button disabled={!writable} onClick={onAdd}>
          <Icon name="plus" className="h-4 w-4" />
          Thêm nhà cung cấp
        </Button>
      }
    >
      {providers.length === 0 ? (
        <EmptyBlock
          title="Chưa có nhà cung cấp AI"
          description="Thêm nhà cung cấp trước khi thêm mô hình."
        />
      ) : (
        <div className="divide-y divide-border">
          {providers.map((provider) => (
            <ProviderSection
              key={provider.id}
              provider={provider}
              models={models.filter((model) => model.providerId === provider.id)}
              writable={writable}
              onEdit={() => onEdit(provider)}
              onDelete={() => onDelete(provider)}
              onAddModel={() => onAddModel(provider)}
              onEditModel={(model) => onEditModel(provider, model)}
              onDeleteModel={(model) => onDeleteModel(provider, model)}
              serving={(model) =>
                [runtime?.chat, runtime?.embedding].some(
                  (ref) => ref?.providerCode === provider.code && ref.modelCode === model.code,
                )
              }
            />
          ))}
        </div>
      )}
    </Panel>
  );
}

function ProviderSection({
  provider,
  models,
  writable,
  onEdit,
  onDelete,
  onAddModel,
  onEditModel,
  onDeleteModel,
  serving,
}: {
  provider: AiProvider;
  models: readonly AiModel[];
  writable: boolean;
  serving: (model: AiModel) => boolean;
  onEdit: () => void;
  onDelete: () => void;
  onAddModel: () => void;
  onEditModel: (model: AiModel) => void;
  onDeleteModel: (model: AiModel) => void;
}) {
  return (
    <section aria-label={`Nhà cung cấp ${provider.displayName}`} className="min-w-0">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-subtle px-5 py-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-body font-semibold text-fg">{provider.displayName}</h3>
            <StatusBadge
              label={provider.isEnabled ? 'Đang bật' : 'Đang tắt'}
              tone={provider.isEnabled ? 'success' : 'neutral'}
            />
          </div>
          <p className="mt-0.5 text-caption text-fg-muted">
            <span className="font-mono">{provider.baseUrl}</span> · {provider.maxConcurrency} yêu
            cầu chạy cùng lúc
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-1">
          <ConnectionCheck kind="providers" code={provider.code} compact />
          <Button
            variant="outline"
            className="min-h-8 px-3 py-1 text-caption"
            disabled={!writable}
            onClick={onAddModel}
          >
            <Icon name="plus" className="h-4 w-4" />
            Thêm mô hình
          </Button>
          <RowIconButton
            icon="edit"
            label={`Sửa nhà cung cấp ${provider.displayName}`}
            disabled={!writable}
            onClick={onEdit}
          />
          <RowIconButton
            icon="trash"
            tone="danger"
            label={
              models.length
                ? `${provider.displayName} còn mô hình; xóa các mô hình trước`
                : `Xóa nhà cung cấp ${provider.displayName}`
            }
            disabled={!writable || models.length > 0}
            onClick={onDelete}
          />
        </div>
      </div>
      {models.length === 0 ? (
        <p className="px-5 py-4 text-caption text-fg-muted">
          Chưa có mô hình nào. Bấm “Thêm mô hình” để thêm mô hình đã tải trên máy chủ này.
        </p>
      ) : (
        <div className="overflow-x-auto">
          <table className="stack-table w-full min-w-[600px] border-collapse text-left">
            <caption className="sr-only">Mô hình của {provider.displayName}</caption>
            <thead>
              <tr>
                <th scope="col" className={LIST_TH}>
                  Mô hình
                </th>
                <th scope="col" className={LIST_TH}>
                  Chức năng
                </th>
                <th scope="col" className={LIST_TH}>
                  Trạng thái
                </th>
                <th scope="col" className={LIST_TH}>
                  <span className="sr-only">Thao tác</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {models.map((model) => (
                <ModelRow
                  key={model.id}
                  model={model}
                  serving={serving(model)}
                  writable={writable}
                  onEdit={() => onEditModel(model)}
                  onDelete={() => onDeleteModel(model)}
                />
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

function ModelRow({
  model,
  serving,
  writable,
  onEdit,
  onDelete,
}: {
  model: AiModel;
  serving: boolean;
  writable: boolean;
  onEdit: () => void;
  onDelete: () => void;
}) {
  return (
    <TableRow onOpen={writable ? onEdit : undefined}>
      <td className={LIST_TD}>
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-semibold">{model.displayName}</span>
          {serving ? <StatusBadge label="Đang dùng chung" tone="info" /> : null}
        </div>
        <div className="text-caption text-fg-muted">
          {model.providerModelName}
          {model.modelKind === 'CHAT'
            ? ` · đọc tối đa ${model.contextWindow == null ? 'theo máy chủ' : `${formatMoney(model.contextWindow)} token`} · trả lời tối đa ${model.maxOutputTokens == null ? 'theo hệ thống' : `${formatMoney(model.maxOutputTokens)} token`}`
            : ''}
        </div>
      </td>
      <td data-label="Chức năng" className={`${LIST_TD} whitespace-nowrap`}>
        {model.modelKind === 'EMBEDDING' ? 'Tìm kiếm' : 'Trả lời'}
      </td>
      <td data-label="Trạng thái" className={LIST_TD}>
        <StatusBadge
          label={model.isEnabled ? 'Đang bật' : 'Đang tắt'}
          tone={model.isEnabled ? 'success' : 'neutral'}
        />
      </td>
      <td className={`${LIST_TD} py-1.5`}>
        <div className="flex items-center justify-end gap-1">
          <RowIconButton
            icon="edit"
            label={`Sửa mô hình ${model.displayName}`}
            disabled={!writable}
            onClick={onEdit}
          />
          <RowIconButton
            icon="trash"
            tone="danger"
            label={
              serving
                ? `${model.displayName} đang được sử dụng nên chưa thể xóa. Vui lòng chọn mô hình khác thay thế.`
                : `Xóa mô hình ${model.displayName}`
            }
            disabled={!writable || serving}
            onClick={onDelete}
          />
        </div>
      </td>
    </TableRow>
  );
}
