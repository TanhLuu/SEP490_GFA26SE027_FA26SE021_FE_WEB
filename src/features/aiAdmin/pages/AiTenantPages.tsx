import { useCallback, useState } from 'react';
import { Link, useParams } from 'react-router';
import { apiRequest } from '@/core/api';
import { normalizeError } from '@/core/errors';
import { platformApi } from '@/features/platform/api/platformApi';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import { useSubmitAction } from '@/shared/hooks/useSubmitAction';
import { useManagedResource } from '@/shared/hooks/useManagedResource';
import { Alert } from '@/shared/ui';
import {
  Panel,
  Facts,
  DataForm,
  Pagination,
  ResourceStatus,
  type FormField,
} from '@/shared/ui/ManagementControls';
import { AI_ADMIN, aiApi, aiError, budgetFields, bodyWithEnabled } from '../model/contracts';

export function AiTenantsPage() {
  const [page, setPage] = useState(1);
  const loader = useCallback(
    (signal: AbortSignal) => platformApi.adminTenants({ page, pageSize: 20 }, signal),
    [page],
  );
  const resource = useAsyncResource(loader);
  return (
    <div className="space-y-5">
      <h1 className="text-h1 font-bold">AI theo hiệp hội</h1>
      <Alert>
        Đây là cấu hình vận hành riêng từng hiệp hội, không phải hạn mức trong gói dịch vụ. Quyền
        AI_ACCESS và subscription còn hiệu lực vẫn được kiểm tra độc lập.
      </Alert>
      <ResourceStatus {...resource} errorMessage={aiError} />
      <Panel title="Chọn hiệp hội">
        {resource.data?.items.length === 0 ? <p>Chưa có hiệp hội để cấu hình AI.</p> : null}
        {resource.data?.items.map((t) => (
          <div
            key={t.tenantId}
            className="flex flex-wrap justify-between gap-3 border-b border-border py-3"
          >
            <span>
              {t.legalName} · {t.status}
            </span>
            <Link className="text-action-primary" to={`/admin/ai/tenants/${t.tenantId}`}>
              Cấu hình và token sử dụng
            </Link>
          </div>
        ))}
        {resource.data ? (
          <Pagination page={page} size={20} total={resource.data.totalCount} onPage={setPage} />
        ) : null}
      </Panel>
    </div>
  );
}

export function AiTenantPage() {
  const { tenantId = '' } = useParams();
  const providers = useManagedResource(aiApi.providers);
  const models = useManagedResource(aiApi.models);
  const loader = useCallback(
    async (signal: AbortSignal) => {
      let configuration;
      try {
        configuration = await aiApi.configuration(tenantId, signal);
      } catch (error) {
        const e = normalizeError(error);
        if (e.status === 404 && e.code === 'AI_ADMIN_TENANT_CONFIGURATION_NOT_FOUND')
          return { configuration: null, usage: null };
        throw error;
      }
      const usage = await aiApi.usage(tenantId, signal);
      return { configuration, usage };
    },
    [tenantId],
  );
  const resource = useAsyncResource(loader);
  const [error, setError] = useState<ReturnType<typeof normalizeError> | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const save = useSubmitAction((signal, body: unknown) =>
    apiRequest(`${AI_ADMIN}/tenants/${encodeURIComponent(tenantId)}/configuration`, {
      authenticated: true,
      replayOnUnauthorized: false,
      method: 'PUT',
      body,
      signal,
    }),
  );
  const config = resource.data?.configuration;
  const usage = resource.data?.usage;
  const modelOptions = Object.fromEntries(
    (models.data ?? []).map((m) => [
      `${m.providerId}/${m.code}`,
      `${providers.data?.find((p) => p.id === m.providerId)?.displayName ?? 'Provider'} · ${m.displayName} · ${m.modelKind}${m.isEnabled ? '' : ' (tắt)'}`,
    ]),
  );
  const fields: FormField[] = [
    {
      key: 'selectedModel',
      label: 'Provider / Model mặc định',
      required: true,
      options: modelOptions,
    },
    ...budgetFields,
  ];
  const selectedProvider = providers.data?.find((p) => p.code === config?.defaultProviderCode);
  return (
    <div key={tenantId} className="space-y-5">
      <h1 className="text-h1 font-bold">Cấu hình AI của hiệp hội</h1>
      <Link className="text-action-primary" to="/admin/ai/tenants">
        Quay lại danh sách hiệp hội
      </Link>
      <ResourceStatus {...resource} mutationError={error} notice={notice} errorMessage={aiError} />
      {providers.error ? <ResourceStatus {...providers} errorMessage={aiError} /> : null}
      {models.error ? <ResourceStatus {...models} errorMessage={aiError} /> : null}
      <Alert>
        Cấu hình này không tự cấp quyền AI. Giới hạn ngân sách tính input + output theo ngày/tháng
        UTC; thay đổi hạn mức không reset usage hoặc reservation đã có.
      </Alert>
      {resource.status === 'success' &&
      providers.status === 'success' &&
      models.status === 'success' ? (
        <Panel title={config ? 'Cấu hình đã lưu' : 'Chưa cấu hình AI'}>
          {!models.data?.length ? (
            <p>Thêm provider và model trước khi cấu hình hiệp hội.</p>
          ) : (
            <DataForm
              key={config?.updatedAt ?? `new-${tenantId}`}
              fields={fields}
              initial={{
                ...config,
                selectedModel:
                  selectedProvider && config?.defaultModelCode
                    ? `${selectedProvider.id}/${config.defaultModelCode}`
                    : '',
                isEnabled: String(config?.isEnabled ?? false),
              }}
              busy={save.pending}
              onSave={async (values) => {
                const { selectedModel, ...body } = values;
                const model = models.data?.find(
                  (m) => `${m.providerId}/${m.code}` === selectedModel,
                );
                const provider = providers.data?.find((p) => p.id === model?.providerId);
                if (!model || !provider) return false;
                setError(null);
                setNotice(null);
                const result = await save.run({
                  ...bodyWithEnabled(body),
                  defaultProviderCode: provider.code,
                  defaultModelCode: model.code,
                });
                if (result.status === 'success') {
                  setNotice('Đã lưu cấu hình AI.');
                  resource.reload();
                  return true;
                }
                if (result.status === 'error') setError(normalizeError(result.error));
                return false;
              }}
            />
          )}
        </Panel>
      ) : null}
      {usage ? (
        <>
          {(['daily', 'monthly'] as const).map((kind) => {
            const p = usage[kind];
            return (
              <Panel
                key={kind}
                title={
                  kind === 'daily' ? 'Token ngày hiện tại (UTC)' : 'Token tháng hiện tại (UTC)'
                }
              >
                <Facts
                  values={{
                    'Ngân sách': p.unlimited ? 'Không giới hạn' : p.budget,
                    'Đã sử dụng': p.usedTokens,
                    'Đang giữ chỗ': p.reservedTokens,
                    'Còn lại': p.unlimited ? 'Không giới hạn' : p.remainingTokens,
                    'Bắt đầu chu kỳ': p.periodStart,
                    'Kết thúc chu kỳ': p.periodEnd,
                    'Reset tại': p.resetAt,
                  }}
                />
              </Panel>
            );
          })}
        </>
      ) : null}
    </div>
  );
}
