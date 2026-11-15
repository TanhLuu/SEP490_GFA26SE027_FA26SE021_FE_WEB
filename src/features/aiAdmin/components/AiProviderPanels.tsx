import type { MouseEvent } from 'react';
import { Link, useNavigate } from 'react-router';
import { Button, DetailList, EmptyBlock, Icon, Panel, StatusBadge } from '@/shared/ui';
import { LIST_TD, LIST_TH, RowIconButton } from '@/shared/ui/ListToolbar';
import { formatDateTime } from '@/shared/utils/formatDateTime';
import { formatMoney } from '@/shared/utils/formatMoney';
import type { AiModel, AiProvider } from '../model/contracts';
import { ConnectionCheck } from './ConnectionCheck';

/** A click anywhere on a row opens it, except on the row's own links and buttons. */
function rowClick(open: () => void) {
  return (event: MouseEvent<HTMLTableRowElement>) => {
    if (!(event.target as HTMLElement).closest('a, button')) open();
  };
}

/** Every AI provider with its model count; edit and delete stay with the workspace. */
export function AiProvidersTable({
  providers,
  models,
  writable,
  onEdit,
  onDelete,
  onAdd,
}: {
  providers: readonly AiProvider[];
  models: readonly AiModel[];
  writable: boolean;
  onEdit: (provider: AiProvider) => void;
  onDelete: (provider: AiProvider) => void;
  onAdd: () => void;
}) {
  return (
    <Panel
      title="Danh sách nhà cung cấp"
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
          description="Thêm nhà cung cấp trước khi tạo mô hình."
        />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] border-collapse text-left">
            <caption className="sr-only">Nhà cung cấp AI</caption>
            <thead>
              <tr>
                <th scope="col" className={LIST_TH}>
                  Nhà cung cấp
                </th>
                <th scope="col" className={LIST_TH}>
                  Địa chỉ API
                </th>
                <th scope="col" className={LIST_TH}>
                  Trạng thái
                </th>
                <th scope="col" className={`${LIST_TH} text-right`}>
                  Mô hình
                </th>
                <th scope="col" className={LIST_TH}>
                  <span className="sr-only">Thao tác</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {providers.map((provider) => (
                <ProviderRow
                  key={provider.id}
                  provider={provider}
                  modelCount={models.filter((model) => model.providerId === provider.id).length}
                  writable={writable}
                  onEdit={onEdit}
                  onDelete={onDelete}
                />
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Panel>
  );
}

/** One provider's connection facts and its models; `provider` undefined means it was not found. */
export function AiProviderDetail({
  provider,
  models,
  writable,
  onAddModel,
  onEditModel,
  onDeleteModel,
}: {
  provider: AiProvider | undefined;
  models: readonly AiModel[];
  writable: boolean;
  onAddModel: () => void;
  onEditModel: (model: AiModel) => void;
  onDeleteModel: (model: AiModel) => void;
}) {
  // The provider's own actions and status are in the page header.
  return (
    <>
      {provider ? (
        <Panel title="Thông tin kết nối">
          <DetailList
            items={[
              { label: 'Tên nhà cung cấp', value: provider.displayName },
              { label: 'Mã hệ thống', value: <span className="font-mono">{provider.code}</span> },
              {
                label: 'Địa chỉ API',
                value: <span className="font-mono">{provider.baseUrl}</span>,
                wide: true,
              },
              { label: 'Ngày tạo', value: formatDateTime(provider.createdAt) },
              { label: 'Cập nhật lần cuối', value: formatDateTime(provider.updatedAt) },
            ]}
          />
        </Panel>
      ) : (
        <EmptyBlock
          title="Không tìm thấy nhà cung cấp"
          description="Nhà cung cấp không tồn tại hoặc đã được xóa. Hãy quay lại danh sách."
        />
      )}
      {provider ? (
        <Panel
          title={`Mô hình (${models.length})`}
          description={`Các mô hình đã cấu hình tại ${provider.displayName}.`}
          flush
          actions={
            <Button disabled={!writable} onClick={onAddModel}>
              <Icon name="plus" className="h-4 w-4" />
              Thêm mô hình
            </Button>
          }
        >
          {models.length === 0 ? (
            <EmptyBlock
              title="Nhà cung cấp chưa có mô hình"
              description="Thêm mô hình đã có tại provider này."
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] border-collapse text-left">
                <caption className="sr-only">Mô hình của {provider.displayName}</caption>
                <thead>
                  <tr>
                    <th scope="col" className={LIST_TH}>
                      Mô hình
                    </th>
                    <th scope="col" className={LIST_TH}>
                      Loại
                    </th>
                    <th scope="col" className={LIST_TH}>
                      Giới hạn token
                    </th>
                    <th scope="col" className={LIST_TH}>
                      Trạng thái
                    </th>
                    <th scope="col" className={`${LIST_TH} text-right`}>
                      Thao tác
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {models.map((model) => (
                    <ModelRow
                      key={model.id}
                      model={model}
                      providerCode={provider.code}
                      writable={writable}
                      onEdit={onEditModel}
                      onDelete={onDeleteModel}
                    />
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Panel>
      ) : null}
    </>
  );
}

function ProviderRow({
  provider,
  modelCount,
  writable,
  onEdit,
  onDelete,
}: {
  provider: AiProvider;
  modelCount: number;
  writable: boolean;
  onEdit: (provider: AiProvider) => void;
  onDelete: (provider: AiProvider) => void;
}) {
  const navigate = useNavigate();
  const detail = `/admin/ai/providers/${encodeURIComponent(provider.code)}`;
  return (
    <tr className="cursor-pointer hover:bg-subtle/60" onClick={rowClick(() => navigate(detail))}>
      <td className={LIST_TD}>
        <Link
          to={detail}
          className="text-left font-semibold text-primary underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
        >
          {provider.displayName}
        </Link>
        <div className="text-caption text-fg-muted">{provider.code}</div>
      </td>
      <td className={`${LIST_TD} font-mono text-xs whitespace-nowrap text-fg-secondary`}>
        {provider.baseUrl}
      </td>
      <td className={LIST_TD}>
        <StatusBadge
          label={provider.isEnabled ? 'Đang bật' : 'Đang tắt'}
          tone={provider.isEnabled ? 'success' : 'neutral'}
        />
      </td>
      <td className={`${LIST_TD} text-right tabular-nums`}>{modelCount}</td>
      <td className={`${LIST_TD} py-1.5`}>
        <div className="flex items-center justify-end gap-1">
          <ConnectionCheck kind="providers" code={provider.code} />
          <RowIconButton
            icon="edit"
            label={`Sửa nhà cung cấp ${provider.displayName}`}
            disabled={!writable}
            onClick={() => onEdit(provider)}
          />
          <RowIconButton
            icon="trash"
            tone="danger"
            label={`Xóa nhà cung cấp ${provider.displayName}`}
            disabled={!writable}
            onClick={() => onDelete(provider)}
          />
        </div>
      </td>
    </tr>
  );
}

function ModelRow({
  model,
  providerCode,
  writable,
  onEdit,
  onDelete,
}: {
  model: AiModel;
  providerCode: string;
  writable: boolean;
  onEdit: (model: AiModel) => void;
  onDelete: (model: AiModel) => void;
}) {
  return (
    <tr className="hover:bg-subtle/60">
      <td className={LIST_TD}>
        <div className="font-semibold">{model.displayName}</div>
        <div className="text-caption text-fg-muted">
          {model.code} · {model.providerModelName}
        </div>
      </td>
      <td className={`${LIST_TD} whitespace-nowrap`}>{model.modelKind}</td>
      <td className={`${LIST_TD} text-xs text-fg-secondary`}>
        {model.modelKind === 'EMBEDDING' ? (
          <div>Không áp dụng</div>
        ) : (
          <>
            <div>
              Ngữ cảnh:{' '}
              {model.contextWindow == null ? 'Mặc định' : formatMoney(model.contextWindow)}
            </div>
            <div>
              Đầu ra:{' '}
              {model.maxOutputTokens == null
                ? 'Theo mô hình và gói'
                : formatMoney(model.maxOutputTokens)}
            </div>
          </>
        )}
      </td>
      <td className={LIST_TD}>
        <StatusBadge
          label={model.isEnabled ? 'Đang bật' : 'Đang tắt'}
          tone={model.isEnabled ? 'success' : 'neutral'}
        />
      </td>
      <td className={`${LIST_TD} py-1.5`}>
        <div className="flex items-center justify-end gap-1">
          <ConnectionCheck kind="models" code={model.code} providerCode={providerCode} compact />
          <RowIconButton
            icon="edit"
            label={`Sửa mô hình ${model.displayName}`}
            disabled={!writable}
            onClick={() => onEdit(model)}
          />
          <RowIconButton
            icon="trash"
            tone="danger"
            label={`Xóa mô hình ${model.displayName}`}
            disabled={!writable}
            onClick={() => onDelete(model)}
          />
        </div>
      </td>
    </tr>
  );
}
