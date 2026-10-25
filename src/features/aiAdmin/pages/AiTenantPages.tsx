import { ManagementWorkspace, ManagementSection } from '@/shared/ui/ManagementWorkspace';
import { useCallback, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router';
import { platformApi } from '@/features/platform/api/platformApi';
import { tenantStatus } from '@/features/platform/model/labels';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import {
  Alert,
  Button,
  EmptyBlock,
  Icon,
  LoadingBlock,
  PageHeader,
  Pagination,
  Panel,
  StatusBadge,
} from '@/shared/ui';
import { ResourceStatus } from '@/shared/ui/ManagementControls';
import { formatDateTime } from '@/shared/utils/formatDateTime';
import { formatMoney } from '@/shared/utils/formatMoney';
import type { AppError } from '@/core/errors';
import { aiApi, aiError, type AiStatistics } from '../model/contracts';
import { TokenResetControl } from '../components/TokenResetControl';
import { UsagePolicyPanel } from '../components/UsagePolicyPanel';
import { CacheManagementPanel } from '../components/CacheManagementPanel';

/* -------------------------------------------------------------------------- */
/*                          Model Statistics Table Component                  */
/* -------------------------------------------------------------------------- */

function ModelStatistics({ data }: { data: AiStatistics }) {
  const models = data.models ?? [];

  return (
    <Panel
      title="Sử dụng theo mô hình"
      description="Số yêu cầu tính theo lượt xử lý. Token ghi nhận theo kết quả cuối của mỗi lượt."
      flush
    >
      {models.length === 0 ? (
        <div className="p-6">
          <EmptyBlock
            icon="ai"
            title="Chưa có dữ liệu sử dụng mô hình"
            description="Chưa có yêu cầu AI nào được xử lý thông qua hệ thống."
          />
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-body">
            <thead>
              <tr className="border-b border-border bg-subtle/50 text-caption font-semibold text-fg-muted uppercase tracking-wider">
                <th className="py-3.5 px-4">Mô hình AI</th>
                <th className="py-3.5 px-4 text-center">Số yêu cầu</th>
                <th className="py-3.5 px-4 text-center">Thành công</th>
                <th className="py-3.5 px-4 text-center">Thất bại</th>
                <th className="py-3.5 px-4 text-right">Token đầu vào</th>
                <th className="py-3.5 px-4 text-right">Token đầu ra</th>
                <th className="py-3.5 px-4 text-right">Tổng token ghi nhận</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {models.map((r) => {
                const successRate =
                  r.requests > 0 ? Math.round((r.succeeded / r.requests) * 100) : 100;
                return (
                  <tr
                    key={`${r.providerCode}/${r.modelCode}`}
                    className="hover:bg-subtle/40 transition-colors"
                  >
                    <td className="py-3.5 px-4 align-top">
                      <div className="font-semibold text-fg">{r.displayName}</div>
                      <div className="mt-1 flex items-center gap-1.5 font-mono text-caption text-fg-muted">
                        <span className="rounded bg-subtle px-1.5 py-0.5">{r.providerCode}</span>
                        <span>/</span>
                        <span className="rounded bg-subtle px-1.5 py-0.5 text-primary">
                          {r.modelCode}
                        </span>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 align-top text-center font-mono font-medium">
                      {formatMoney(r.requests) ?? '0'}
                    </td>
                    <td className="py-3.5 px-4 align-top text-center">
                      <span className="inline-flex items-center gap-1 font-mono font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-pill text-caption">
                        <Icon name="check" className="h-3 w-3" />
                        <span>{formatMoney(r.succeeded) ?? '0'}</span>
                        <span className="text-[10px] text-emerald-600">({successRate}%)</span>
                      </span>
                    </td>
                    <td className="py-3.5 px-4 align-top text-center">
                      {r.failed > 0 ? (
                        <span className="inline-flex items-center font-mono font-medium text-rose-700 bg-rose-50 border border-rose-200 px-2 py-0.5 rounded-pill text-caption">
                          {formatMoney(r.failed)}
                        </span>
                      ) : (
                        <span className="font-mono text-fg-muted text-caption">0</span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 align-top text-right font-mono text-fg-secondary">
                      {formatMoney(r.inputTokens) ?? '0'}
                    </td>
                    <td className="py-3.5 px-4 align-top text-right font-mono text-fg-secondary">
                      {formatMoney(r.outputTokens) ?? '0'}
                    </td>
                    <td className="py-3.5 px-4 align-top text-right font-mono font-semibold text-fg">
                      {formatMoney(r.totalTokens) ?? '0'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </Panel>
  );
}

/* -------------------------------------------------------------------------- */
/*                         Main AI Statistics Page                            */
/* -------------------------------------------------------------------------- */

export function AiStatisticsPage() {
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState('');

  const loader = useCallback(
    (signal: AbortSignal) =>
      platformApi.adminTenants({ page, pageSize: 20, status: status || undefined }, signal),
    [page, status],
  );
  const tenants = useAsyncResource(loader);
  const statistics = useAsyncResource(aiApi.statistics);

  const stats = statistics.data;

  // Aggregate metrics
  const totalRequests = useMemo(() => {
    return stats?.models.reduce((acc, m) => acc + m.requests, 0) ?? 0;
  }, [stats]);

  const totalSucceeded = useMemo(() => {
    return stats?.models.reduce((acc, m) => acc + m.succeeded, 0) ?? 0;
  }, [stats]);

  const overallSuccessRate = useMemo(() => {
    return totalRequests > 0 ? Math.round((totalSucceeded / totalRequests) * 100) : 100;
  }, [totalRequests, totalSucceeded]);

  const tenantItems = tenants.data?.items ?? [];

  return (
    <ManagementWorkspace
      category="Theo dõi sử dụng AI"
      icon="ai"
      header={
        <>
          <PageHeader
            title="Thống kê sử dụng AI"
            description="Theo dõi số yêu cầu, mô hình và token đã sử dụng."
            actions={
              <div className="flex flex-wrap items-start gap-2">
                <TokenResetControl
                  onReset={() => {
                    statistics.reload();
                    tenants.reload();
                  }}
                />
                <Button
                  variant="outline"
                  disabled={statistics.status === 'loading' || tenants.status === 'loading'}
                  onClick={() => {
                    statistics.reload();
                    tenants.reload();
                  }}
                >
                  <span className="flex items-center gap-1.5">
                    <Icon name="refresh" className="h-4 w-4" />
                    <span>Tải lại dữ liệu</span>
                  </span>
                </Button>
              </div>
            }
          />
        </>
      }
      feedback={
        <>
          <ResourceStatus {...statistics} errorMessage={aiError} />
          <ResourceStatus {...tenants} errorMessage={aiError} />
        </>
      }
      summary={
        <>
          {stats ? (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-xl border border-border bg-surface p-5 shadow-xs">
                <div className="flex items-center justify-between text-fg-muted">
                  <span className="text-caption font-medium">Token đã tính vào hạn mức</span>
                  <Icon name="compass" className="h-4 w-4 text-primary" />
                </div>
                <div className="mt-2 text-2xl font-bold font-mono text-fg">
                  {formatMoney(stats.accountedTokensAllTime) ?? '0'}
                </div>
                <div className="mt-1 text-caption text-fg-muted">Toàn bộ lịch sử nền tảng</div>
              </div>

              <div className="rounded-xl border border-border bg-surface p-5 shadow-xs">
                <div className="flex items-center justify-between text-fg-muted">
                  <span className="text-caption font-medium">Tổng số yêu cầu</span>
                  <Icon name="ai" className="h-4 w-4 text-blue-600" />
                </div>
                <div className="mt-2 text-2xl font-bold font-mono text-fg">
                  {formatMoney(totalRequests) ?? '0'}
                </div>
                <div className="mt-1 text-caption text-fg-muted">Tính theo lượt xử lý AI</div>
              </div>

              <div className="rounded-xl border border-border bg-surface p-5 shadow-xs">
                <div className="flex items-center justify-between text-fg-muted">
                  <span className="text-caption font-medium">Tỷ lệ thành công</span>
                  <Icon name="check" className="h-4 w-4 text-emerald-600" />
                </div>
                <div className="mt-2 text-2xl font-bold font-mono text-emerald-600">
                  {totalRequests > 0 ? `${overallSuccessRate}%` : '—'}
                </div>
                <div className="mt-1 text-caption text-fg-muted">
                  {formatMoney(totalSucceeded)} lượt thành công
                </div>
              </div>

              <div className="rounded-xl border border-border bg-surface p-5 shadow-xs">
                <div className="flex items-center justify-between text-fg-muted">
                  <span className="text-caption font-medium">Mô hình có lịch sử sử dụng</span>
                  <Icon name="platform" className="h-4 w-4 text-purple-600" />
                </div>
                <div className="mt-2 text-2xl font-bold font-mono text-fg">
                  {stats.models.length}
                </div>
                <div className="mt-1 text-caption text-fg-muted">Mô hình đã có yêu cầu xử lý</div>
              </div>
            </div>
          ) : null}
        </>
      }
      aside={
        <>
          <Alert tone="info">
            <strong>Lưu ý:</strong> Mô hình và hạn mức token của hiệp hội được cấp theo gói dịch vụ.
            Đặt lại token chỉ xóa số đã dùng trong kỳ được chọn; lịch sử tiêu thụ vẫn được giữ.
          </Alert>
        </>
      }
    >
      <UsagePolicyPanel />
      <CacheManagementPanel />
      {stats?.capabilities?.length ? (
        <Panel
          title="Hiệu quả theo chức năng"
          description="Cache và trả lời trực tiếp từ dữ liệu không gọi model. Thời gian là trung bình xử lý execution, chưa gồm mạng và tìm tài liệu."
        >
          <div className="overflow-x-auto">
            <table className="w-full text-left text-body">
              <thead>
                <tr>
                  {[
                    'Chức năng',
                    'Lượt',
                    'Dùng lại',
                    'Từ dữ liệu',
                    'Token vào / ra',
                    'Lỗi / bị cắt',
                    'Gọi model',
                    'Thời gian TB',
                  ].map((label) => (
                    <th key={label} className="p-3">
                      {label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {stats.capabilities.map((c) => (
                  <tr key={c.capability} className="border-t border-border">
                    <td className="p-3">
                      {{
                        'assistant.grounded': 'Trợ lý hiệp hội',
                        'recommendation.explanation': 'Giải thích đối tác',
                        'engagement.analysis': 'Giải thích hoạt động',
                        'embedding.generate': 'Tạo vector',
                      }[c.capability] ?? c.capability}
                    </td>
                    <td className="p-3">{c.requests}</td>
                    <td className="p-3">
                      {c.cacheHits} ({Math.round((c.cacheHits / Math.max(1, c.requests)) * 100)}%)
                    </td>
                    <td className="p-3">{c.evidenceAnswers}</td>
                    <td className="p-3">
                      {formatMoney(c.inputTokens)} / {formatMoney(c.outputTokens)}
                    </td>
                    <td className="p-3">
                      {c.failed} / {c.truncated}
                    </td>
                    <td className="p-3">{c.providerAttempts}</td>
                    <td className="p-3">{(c.averageLatencyMs / 1000).toFixed(2)} giây</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
      ) : null}
      {stats ? <ModelStatistics data={stats} /> : null}
      <Panel
        title="Sử dụng AI theo hiệp hội"
        description={
          <div className="sa-ai-list sa-list-scope-note">
            <p>
              Danh sách hiệp hội theo trạng thái. Mở từng hiệp hội để xem mô hình trong gói và hạn
              mức token.
            </p>
            <p className="sa-list-count mt-2">
              Trang {page}: {tenants.data ? tenantItems.length : '—'} hiệp hội · Tổng theo trạng
              thái: {tenants.data ? tenants.data.totalCount : '—'}
            </p>
            {status && (
              <span className="sa-list-filter-chip">Trạng thái: {tenantStatus(status).label}</span>
            )}
          </div>
        }
        flush
        actions={
          <label className="flex flex-col gap-1 text-xs font-semibold text-slate-700">
            Trạng thái hiệp hội
            <select
              value={status}
              onChange={(event) => {
                setStatus(event.target.value);
                setPage(1);
              }}
              className="min-h-10 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-sm text-slate-800 hover:border-slate-300 focus:border-blue-500 focus:outline-none focus:ring-4 focus:ring-blue-500/10 shadow-xs transition"
            >
              <option value="">Tất cả trạng thái</option>
              {['PENDING', 'PROVISIONING', 'ACTIVE', 'CLOSING', 'CLOSED'].map((value) => (
                <option key={value} value={value}>
                  {tenantStatus(value).label}
                </option>
              ))}
            </select>
          </label>
        }
      >
        {tenants.status === 'loading' && !tenants.data ? (
          <LoadingBlock label="Đang tải danh sách hiệp hội..." />
        ) : tenantItems.length === 0 ? (
          <div className="p-6">
            <EmptyBlock
              icon="association"
              title={status ? 'Không có hiệp hội ở trạng thái này' : 'Chưa có hiệp hội nào'}
              description={
                status ? 'Chọn trạng thái khác để xem hiệp hội.' : 'Chưa có dữ liệu hiệp hội.'
              }
            />
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-body">
                <caption className="sr-only">
                  Hiệp hội theo bộ lọc trạng thái, mở chi tiết để xem sử dụng AI
                </caption>
                <thead>
                  <tr className="border-b border-border bg-subtle/50 text-caption font-semibold text-fg-muted uppercase tracking-wider">
                    <th scope="col" className="py-3.5 px-4">
                      Tên hiệp hội
                    </th>
                    <th scope="col" className="py-3.5 px-4">
                      Mã hiệp hội
                    </th>
                    <th scope="col" className="py-3.5 px-4 text-center">
                      Trạng thái
                    </th>
                    <th scope="col" className="py-3.5 px-4 text-right">
                      Thao tác
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {tenantItems.map((t) => (
                    <tr key={t.tenantId} className="hover:bg-subtle/40 transition-colors">
                      <td className="py-3.5 px-4 align-middle">
                        <div className="font-semibold text-fg">{t.legalName}</div>
                      </td>
                      <td className="py-3.5 px-4 align-middle font-mono text-caption text-primary">
                        {t.tenantCode}
                      </td>
                      <td className="py-3.5 px-4 align-middle text-center">
                        <StatusBadge {...tenantStatus(t.status)} />
                      </td>
                      <td className="py-3.5 px-4 align-middle text-right">
                        <Link
                          to={`/admin/ai/statistics/${t.tenantId}`}
                          title={`Xem sử dụng AI của ${t.legalName}`}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface px-3 py-1.5 text-caption font-medium text-primary hover:bg-subtle hover:border-primary/50 transition-all shadow-xs"
                        >
                          <span>Xem chi tiết token</span>
                          <Icon name="arrowRight" className="h-3.5 w-3.5" />
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {tenants.data ? (
              <div className="border-t border-border p-4">
                <Pagination
                  page={page}
                  totalPages={Math.ceil(tenants.data.totalCount / 20) || 1}
                  totalCount={tenants.data.totalCount}
                  disabled={tenants.status === 'loading'}
                  onPageChange={setPage}
                />
              </div>
            ) : null}
          </>
        )}
      </Panel>
    </ManagementWorkspace>
  );
}

/* -------------------------------------------------------------------------- */
/*                       Tenant AI Statistics Page                            */
/* -------------------------------------------------------------------------- */

export function AiTenantStatisticsPage() {
  const { tenantId = '' } = useParams();

  const loader = useCallback(
    async (signal: AbortSignal) => {
      const [policy, usage, tenantInfo] = await Promise.all([
        aiApi.modelPolicy(tenantId, signal),
        aiApi.usage(tenantId, signal),
        platformApi.adminTenant(tenantId, signal).catch(() => null),
      ]);
      return { policy, usage, tenantInfo };
    },
    [tenantId],
  );

  const resource = useAsyncResource(loader);
  const data = resource.data;
  const [sync, setSync] = useState<
    { state: 'idle' } | { state: 'busy' } | { state: 'done' } | { state: 'failed'; message: string }
  >({ state: 'idle' });

  async function syncNow() {
    setSync({ state: 'busy' });
    try {
      const result = await aiApi.syncEntitlements(tenantId);
      setSync(
        result.failed
          ? { state: 'failed', message: 'Chưa đồng bộ được quyền dùng AI. Vui lòng thử lại.' }
          : { state: 'done' },
      );
      resource.reload();
    } catch (error) {
      setSync({ state: 'failed', message: aiError(error as AppError) });
    }
  }

  const tenantName = data?.tenantInfo?.legalName ?? `Hiệp hội ${tenantId.slice(0, 8)}…`;

  return (
    <ManagementWorkspace
      category="Chi tiết AI theo hiệp hội"
      icon="ai"
      back={
        <>
          <div className="flex items-center gap-2">
            <Link
              to="/admin/ai/statistics"
              className="inline-flex items-center gap-1.5 text-sm font-medium text-fg-secondary hover:text-primary transition-colors"
            >
              <Icon name="arrowLeft" className="h-4 w-4" />
              <span>Quay lại thống kê AI</span>
            </Link>
          </div>
        </>
      }
      header={
        <>
          <PageHeader
            title={`Thống kê AI: ${tenantName}`}
            description={`Chi tiết chính sách cấp phát model từ gói dịch vụ, hạn mức chu kỳ và lưu lượng sử dụng token của hiệp hội (Mã: ${data?.tenantInfo?.tenantCode ?? tenantId}).`}
            actions={
              <div className="flex flex-wrap gap-2">
                <Button disabled={sync.state === 'busy'} onClick={() => void syncNow()}>
                  {sync.state === 'busy' ? 'Đang đồng bộ…' : 'Đồng bộ quyền dùng AI'}
                </Button>
                <Button
                  variant="outline"
                  disabled={resource.status === 'loading'}
                  onClick={resource.reload}
                >
                  <span className="flex items-center gap-1.5">
                    <Icon name="refresh" className="h-4 w-4" />
                    <span>Tải lại</span>
                  </span>
                </Button>
              </div>
            }
          />
        </>
      }
      feedback={
        <>
          {sync.state === 'done' ? (
            <Alert tone="success">
              Đã đồng bộ quyền dùng AI theo gói hiện tại. Hệ thống cũng tự đồng bộ định kỳ.
            </Alert>
          ) : sync.state === 'failed' ? (
            <Alert tone="danger">{sync.message}</Alert>
          ) : null}
          <ResourceStatus {...resource} errorMessage={aiError} />
        </>
      }
    >
      {data ? (
        <div className="management-content">
          <ManagementSection title="Quyền sử dụng & hạn mức">
            <Panel title="Mô hình theo gói dịch vụ">
              <div className="space-y-4">
                <div>
                  <span className="text-caption text-fg-muted font-medium">
                    Mô hình được sử dụng:
                  </span>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {data.policy.aiModels == null ? (
                      <Alert tone="warning">
                        Chưa đồng bộ mô hình từ gói dịch vụ. Hiệp hội chưa thể sử dụng AI.
                      </Alert>
                    ) : data.policy.aiModels.length === 0 ? (
                      <span className="text-body text-fg-secondary italic">
                        Gói hiện tại không cấp mô hình AI.
                      </span>
                    ) : (
                      data.policy.aiModels.map((m) => (
                        <div
                          key={`${m.providerCode}/${m.modelCode}`}
                          className="inline-flex items-center gap-2 rounded-xl border border-primary/20 bg-primary/5 px-3 py-1.5 text-sm font-medium text-primary shadow-xs"
                        >
                          <Icon name="ai" className="h-4 w-4 text-primary" />
                          <span>
                            <strong>{m.providerCode}</strong> / {m.modelCode}
                          </span>
                        </div>
                      ))
                    )}
                  </div>
                </div>

                <div className="grid gap-4 pt-2 border-t border-border sm:grid-cols-2 text-caption">
                  <div>
                    <span className="text-fg-muted">Mã phiên bản gói: </span>
                    <code className="font-mono text-fg font-medium">
                      {data.policy.sourcePlanVersionId ?? 'Không có'}
                    </code>
                  </div>
                  <div>
                    <span className="text-fg-muted">Hiệu lực gói đến: </span>
                    <span className="text-fg font-medium">
                      {data.policy.effectiveUntil
                        ? formatDateTime(data.policy.effectiveUntil)
                        : 'Vô thời hạn / Theo gói'}
                    </span>
                  </div>
                </div>
              </div>
            </Panel>
            {data.policy.effectiveLimits ? (
              <Panel
                title="Giới hạn đầu ra áp dụng"
                description="Đã lấy mức thấp nhất giữa chính sách hệ thống, gói và model. Câu hỏi thực tế còn chịu ngân sách ngày/tháng và độ dài đã chọn."
              >
                <p className="mb-3 text-caption text-fg-muted">
                  Chính sách hệ thống: phiên bản {data.policy.effectiveLimits.policyVersion} · Giới
                  hạn từ gói:{' '}
                  {data.policy.effectiveLimits.packageMaxOutputTokens ?? 'Không đặt riêng'}
                </p>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-body">
                    <thead>
                      <tr>
                        {[
                          'Model',
                          'Giới hạn model',
                          'Chat',
                          'Tóm tắt',
                          'Ghép đối tác',
                          'Hoạt động',
                        ].map((label) => (
                          <th className="p-3" key={label}>
                            {label}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {data.policy.effectiveLimits.models.map((model) => (
                        <tr
                          className="border-t border-border"
                          key={`${model.providerCode}/${model.modelCode}`}
                        >
                          <td className="p-3">
                            {model.providerCode} / {model.modelCode}
                            <span className="block text-caption text-fg-muted">
                              {model.inputEstimation === 'MODEL_TOKENIZER_WITH_FRAMING_ESTIMATE'
                                ? 'Đếm nội dung bằng tokenizer của model; ước lượng phần khung chat'
                                : 'Ước lượng đầu vào theo UTF-8'}
                            </span>
                          </td>
                          <td className="p-3">{model.modelMaxOutputTokens ?? 'Không đặt riêng'}</td>
                          {[model.chat, model.summary, model.matching, model.engagement].map(
                            (value, index) => (
                              <td key={index} className="p-3">
                                {value}
                              </td>
                            ),
                          )}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Panel>
            ) : null}
            {!data.usage.policyConfigured ? (
              <Alert tone="warning">
                Chưa có hạn mức token từ gói dịch vụ được đồng bộ; đây không phải quyền sử dụng
                không giới hạn.
              </Alert>
            ) : null}
            <div className="grid gap-6 md:grid-cols-2">
              {(['daily', 'monthly'] as const).map((kind) => {
                const p = data.usage[kind];
                const isDaily = kind === 'daily';
                const budgetVal = p.budget ?? 0;
                const usedVal = p.usedTokens ?? 0;
                const percent =
                  !p.unlimited && budgetVal > 0
                    ? Math.min(100, Math.round((usedVal / budgetVal) * 100))
                    : 0;

                return (
                  <Panel
                    key={kind}
                    title={isDaily ? 'Token trong ngày (UTC)' : 'Token trong tháng (UTC)'}
                    description={`Chu kỳ: ${formatDateTime(p.periodStart) ?? '—'} đến ${formatDateTime(p.periodEnd) ?? '—'}`}
                    actions={
                      <TokenResetControl
                        key={`${tenantId}:${kind}`}
                        tenantId={tenantId}
                        tenantName={tenantName}
                        kind={isDaily ? 'DAILY' : 'MONTHLY'}
                        onReset={resource.reload}
                      />
                    }
                  >
                    <div className="space-y-4">
                      {/* Visual Meter */}
                      <div>
                        <div className="flex items-center justify-between text-sm font-medium">
                          <span className="text-fg-secondary">Tiêu thụ trong chu kỳ:</span>
                          <span className="font-mono text-fg font-bold">
                            {p.unlimited ? (
                              <span className="text-emerald-600 font-sans">Không giới hạn</span>
                            ) : (
                              `${percent}%`
                            )}
                          </span>
                        </div>
                        {!p.unlimited ? (
                          <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-subtle">
                            <div
                              className={`h-full rounded-full transition-all duration-300 ${
                                percent >= 90
                                  ? 'bg-rose-500'
                                  : percent >= 75
                                    ? 'bg-amber-500'
                                    : 'bg-primary'
                              }`}
                              style={{ width: `${percent}%` }}
                            />
                          </div>
                        ) : null}
                      </div>

                      {/* Stats List */}
                      <div className="grid grid-cols-2 gap-3 pt-2 text-caption">
                        <div className="rounded-lg bg-subtle/50 p-2.5">
                          <div className="text-fg-muted">Đã sử dụng</div>
                          <div className="mt-1 font-mono text-base font-bold text-fg">
                            {formatMoney(p.usedTokens) ?? '0'}
                          </div>
                        </div>
                        <div className="rounded-lg bg-subtle/50 p-2.5">
                          <div className="text-fg-muted">Hạn mức gói</div>
                          <div className="mt-1 font-mono text-base font-bold text-fg">
                            {!data.usage.policyConfigured
                              ? 'Chưa đồng bộ'
                              : p.unlimited
                                ? 'Vô hạn'
                                : (formatMoney(p.budget) ?? '—')}
                          </div>
                        </div>
                        <div className="rounded-lg bg-subtle/50 p-2.5">
                          <div className="text-fg-muted">Còn lại khả dụng</div>
                          <div className="mt-1 font-mono text-base font-bold text-emerald-600">
                            {!data.usage.policyConfigured
                              ? 'Chưa đồng bộ'
                              : p.unlimited
                                ? 'Vô hạn'
                                : (formatMoney(p.remainingTokens) ?? '—')}
                          </div>
                        </div>
                        <div className="rounded-lg bg-subtle/50 p-2.5">
                          <div className="text-fg-muted">Đang giữ chỗ</div>
                          <div className="mt-1 font-mono text-base font-bold text-amber-600">
                            {formatMoney(p.reservedTokens) ?? '0'}
                          </div>
                        </div>
                      </div>
                    </div>
                  </Panel>
                );
              })}
            </div>
          </ManagementSection>
          <ManagementSection title="Lưu lượng theo mô hình">
            <ModelStatistics data={data.usage} />
          </ManagementSection>
          <CacheManagementPanel key={tenantId} tenantId={tenantId} />
        </div>
      ) : null}
    </ManagementWorkspace>
  );
}
