import { Link } from 'react-router';
import { Button, DetailList, EmptyBlock, Panel } from '@/shared/ui';
import { formatDateTime } from '@/shared/utils/formatDateTime';
import { formatMoney } from '@/shared/utils/formatMoney';
import type { AiModel, AiProvider } from '../model/contracts';
import { ConnectionCheck } from './ConnectionCheck';

/** Every AI provider with its model count; edit and delete stay with the workspace. */
export function AiProvidersTable({
  providers,
  models,
  writable,
  onEdit,
  onDelete,
}: {
  providers: readonly AiProvider[];
  models: readonly AiModel[];
  writable: boolean;
  onEdit: (provider: AiProvider) => void;
  onDelete: (provider: AiProvider) => void;
}) {
  return (
    <Panel title="Danh sách nhà cung cấp" flush>
      {providers.length === 0 ? (
        <EmptyBlock
          title="Chưa có nhà cung cấp AI"
          description="Thêm nhà cung cấp trước khi tạo mô hình."
        />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-body">
            <thead>
              <tr className="border-b border-border bg-subtle text-caption text-fg-muted">
                <th className="p-4">Nhà cung cấp</th>
                <th className="p-4">Địa chỉ API</th>
                <th className="p-4">Trạng thái</th>
                <th className="p-4">Mô hình</th>
                <th className="p-4">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {providers.map((provider) => (
                <tr key={provider.id}>
                  <td className="p-4">
                    <Link
                      to={`/admin/ai/providers/${encodeURIComponent(provider.code)}`}
                      className="text-left font-semibold text-primary underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                    >
                      {provider.displayName}
                    </Link>
                    <div className="text-caption text-fg-muted">{provider.code}</div>
                  </td>
                  <td className="whitespace-nowrap p-4">{provider.baseUrl}</td>
                  <td className="p-4">{provider.isEnabled ? 'Đang bật' : 'Đang tắt'}</td>
                  <td className="p-4">
                    {models.filter((model) => model.providerId === provider.id).length}
                  </td>
                  <td className="p-4">
                    <div className="flex flex-wrap items-start gap-2">
                      <ConnectionCheck kind="providers" code={provider.code} />
                      <Button
                        variant="outline"
                        disabled={!writable}
                        onClick={() => onEdit(provider)}
                      >
                        Sửa nhà cung cấp
                      </Button>
                      <Button
                        variant="danger"
                        disabled={!writable}
                        aria-label={`Xóa nhà cung cấp ${provider.displayName}`}
                        onClick={() => onDelete(provider)}
                      >
                        Xóa
                      </Button>
                    </div>
                  </td>
                </tr>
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
  onEditProvider,
  onDeleteProvider,
  onAddModel,
  onEditModel,
  onDeleteModel,
}: {
  provider: AiProvider | undefined;
  models: readonly AiModel[];
  writable: boolean;
  onEditProvider: () => void;
  onDeleteProvider: () => void;
  onAddModel: () => void;
  onEditModel: (model: AiModel) => void;
  onDeleteModel: (model: AiModel) => void;
}) {
  return (
    <>
      {provider ? (
        <Panel
          title="Thông tin nhà cung cấp"
          actions={
            <div className="flex flex-wrap items-start gap-2">
              <ConnectionCheck kind="providers" code={provider.code} />
              <Button variant="outline" disabled={!writable} onClick={onEditProvider}>
                Sửa nhà cung cấp
              </Button>
              <Button
                variant="danger"
                disabled={!writable}
                aria-label={`Xóa nhà cung cấp ${provider.displayName}`}
                onClick={onDeleteProvider}
              >
                Xóa nhà cung cấp
              </Button>
            </div>
          }
        >
          <DetailList
            items={[
              { label: 'Tên nhà cung cấp', value: provider.displayName },
              { label: 'Mã hệ thống', value: provider.code },
              { label: 'Địa chỉ API', value: provider.baseUrl, wide: true },
              { label: 'Trạng thái', value: provider.isEnabled ? 'Đang bật' : 'Đang tắt' },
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
          title={`Mô hình của ${provider.displayName}`}
          flush
          actions={
            <Button disabled={!writable} onClick={onAddModel}>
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
              <table className="w-full text-left text-body">
                <thead>
                  <tr className="border-b border-border bg-subtle text-caption text-fg-muted">
                    <th className="p-4">Mô hình</th>
                    <th className="p-4">Loại</th>
                    <th className="p-4">Giới hạn token</th>
                    <th className="p-4">Trạng thái</th>
                    <th className="p-4">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {models.map((model) => (
                    <tr key={model.id}>
                      <td className="p-4">
                        <div className="font-semibold">{model.displayName}</div>
                        <div className="text-caption text-fg-muted">
                          {model.code} · {model.providerModelName}
                        </div>
                      </td>
                      <td className="whitespace-nowrap p-4">{model.modelKind}</td>
                      <td className="p-4 text-caption">
                        {model.modelKind === 'EMBEDDING' ? (
                          <div>Không áp dụng</div>
                        ) : (
                          <>
                            <div>
                              Ngữ cảnh:{' '}
                              {model.contextWindow == null
                                ? 'Mặc định'
                                : formatMoney(model.contextWindow)}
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
                      <td className="p-4">{model.isEnabled ? 'Đang bật' : 'Đang tắt'}</td>
                      <td className="p-4">
                        <div className="flex flex-wrap items-start gap-2">
                          <ConnectionCheck
                            kind="models"
                            code={model.code}
                            providerCode={provider.code}
                          />
                          <Button
                            variant="outline"
                            disabled={!writable}
                            onClick={() => onEditModel(model)}
                          >
                            Sửa mô hình
                          </Button>
                          <Button
                            variant="danger"
                            disabled={!writable}
                            aria-label={`Xóa mô hình ${model.displayName}`}
                            onClick={() => onDeleteModel(model)}
                          >
                            Xóa
                          </Button>
                        </div>
                      </td>
                    </tr>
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
