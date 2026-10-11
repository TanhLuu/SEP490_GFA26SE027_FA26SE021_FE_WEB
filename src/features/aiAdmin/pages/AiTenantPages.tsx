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
import { AiAdminNav } from '../components/AiAdminNav';
import { aiApi, aiError, type AiStatistics } from '../model/contracts';

/* -------------------------------------------------------------------------- */
/*                          Model Statistics Table Component                  */
/* -------------------------------------------------------------------------- */

function ModelStatistics({ data }: { data: AiStatistics }) {
  const models = data.models ?? [];

  return (
    <Panel
      title="Thống kê chi tiết theo Mô hình (Toàn bộ lịch sử)"
      description="Token theo model được ghi nhận ở kết quả cuối của mỗi lượt xử lý. Số yêu cầu tính theo lần thực thi, không tính số lần retry provider."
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
                <th className="py-3.5 px-4 text-center">Tổng Yêu cầu</th>
                <th className="py-3.5 px-4 text-center">Thành công</th>
                <th className="py-3.5 px-4 text-center">Thất bại</th>
                <th className="py-3.5 px-4 text-right">Token Đầu vào (Prompt)</th>
                <th className="py-3.5 px-4 text-right">Token Đầu ra (Completion)</th>
                <th className="py-3.5 px-4 text-right">Tổng Token Ghi nhận</th>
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
                        <span className="rounded bg-subtle px-1.5 py-0.5 text-primary">{r.modelCode}</span>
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
  const [tenantSearch, setTenantSearch] = useState('');

  const loader = useCallback(
    (signal: AbortSignal) => platformApi.adminTenants({ page, pageSize: 20 }, signal),
    [page],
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
  const filteredTenants = useMemo(() => {
    if (!tenantSearch.trim()) return tenantItems;
    const q = tenantSearch.trim().toLowerCase();
    return tenantItems.filter(
      (t) =>
        t.legalName.toLowerCase().includes(q) ||
        t.tenantCode.toLowerCase().includes(q) ||
        t.tenantId.toLowerCase().includes(q),
    );
  }, [tenantItems, tenantSearch]);

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-6">
      <PageHeader
        title="Thống kê Mô hình & Token AI"
        description="Theo dõi toàn diện lượng token tiêu thụ, số lượt yêu cầu và tình hình sử dụng AI theo từng hiệp hội."
        actions={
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
        }
      />

      <AiAdminNav />

      <Alert tone="info">
        <strong>Lưu ý:</strong> Danh mục mô hình và hạn mức token được gán thông qua các Gói dịch vụ (Subscription Plans).
        Trang này hiển thị dữ liệu tiêu thụ thực tế để giám sát và phân bổ ngân sách.
      </Alert>

      <ResourceStatus {...statistics} errorMessage={aiError} />

      {/* KPI Cards */}
      {stats ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl border border-border bg-surface p-5 shadow-xs">
            <div className="flex items-center justify-between text-fg-muted">
              <span className="text-caption font-medium">Tổng Token Đã Hạch Toán</span>
              <Icon name="compass" className="h-4 w-4 text-primary" />
            </div>
            <div className="mt-2 text-2xl font-bold font-mono text-fg">
              {formatMoney(stats.accountedTokensAllTime) ?? '0'}
            </div>
            <div className="mt-1 text-caption text-fg-muted">Toàn bộ lịch sử nền tảng</div>
          </div>

          <div className="rounded-xl border border-border bg-surface p-5 shadow-xs">
            <div className="flex items-center justify-between text-fg-muted">
              <span className="text-caption font-medium">Tổng Lượt Yêu Cầu</span>
              <Icon name="ai" className="h-4 w-4 text-blue-600" />
            </div>
            <div className="mt-2 text-2xl font-bold font-mono text-fg">
              {formatMoney(totalRequests) ?? '0'}
            </div>
            <div className="mt-1 text-caption text-fg-muted">Tính theo execution gọi AI</div>
          </div>

          <div className="rounded-xl border border-border bg-surface p-5 shadow-xs">
            <div className="flex items-center justify-between text-fg-muted">
              <span className="text-caption font-medium">Tỷ Lệ Thành Công</span>
              <Icon name="check" className="h-4 w-4 text-emerald-600" />
            </div>
            <div className="mt-2 text-2xl font-bold font-mono text-emerald-600">
              {overallSuccessRate}%
            </div>
            <div className="mt-1 text-caption text-fg-muted">
              {formatMoney(totalSucceeded)} lượt hoàn thành tốt
            </div>
          </div>

          <div className="rounded-xl border border-border bg-surface p-5 shadow-xs">
            <div className="flex items-center justify-between text-fg-muted">
              <span className="text-caption font-medium">Mô Hình Đang Sử Dụng</span>
              <Icon name="platform" className="h-4 w-4 text-purple-600" />
            </div>
            <div className="mt-2 text-2xl font-bold font-mono text-fg">
              {stats.models.length}
            </div>
            <div className="mt-1 text-caption text-fg-muted">Model có dữ liệu tiêu thụ</div>
          </div>
        </div>
      ) : null}

      {/* Model Statistics Panel */}
      {stats ? <ModelStatistics data={stats} /> : null}

      {/* Tenants Token Usage Panel */}
      <ResourceStatus {...tenants} errorMessage={aiError} />

      <Panel
        title="Quản lý Token theo Hiệp hội"
        description="Tra cứu chi tiết chính sách model và hạn mức token chu kỳ ngày/tháng của từng tổ chức."
        flush
        actions={
          <div className="w-64">
            <input
              type="text"
              name="searchTenant"
              placeholder="Tìm theo tên hiệp hội, mã…"
              value={tenantSearch}
              onChange={(e) => setTenantSearch(e.target.value)}
              className="h-9 w-full rounded-md border border-border bg-surface px-3 text-sm text-fg placeholder:text-fg-muted focus:border-primary focus:outline-none focus:ring-1 focus:ring-focus"
            />
          </div>
        }
      >
        {tenants.status === 'loading' && !tenants.data ? (
          <LoadingBlock label="Đang tải danh sách hiệp hội..." />
        ) : filteredTenants.length === 0 ? (
          <div className="p-6">
            <EmptyBlock
              icon="association"
              title={tenantSearch ? 'Không tìm thấy hiệp hội phù hợp' : 'Chưa có hiệp hội nào'}
              description={tenantSearch ? 'Thử tìm với tên hoặc mã khác.' : 'Chưa có dữ liệu hiệp hội.'}
            />
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-body">
                <thead>
                  <tr className="border-b border-border bg-subtle/50 text-caption font-semibold text-fg-muted uppercase tracking-wider">
                    <th className="py-3.5 px-4">Tên Hiệp hội</th>
                    <th className="py-3.5 px-4">Mã tổ chức</th>
                    <th className="py-3.5 px-4 text-center">Trạng thái</th>
                    <th className="py-3.5 px-4 text-right">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {filteredTenants.map((t) => (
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
    </div>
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

  const tenantName = data?.tenantInfo?.legalName ?? `Hiệp hội ${tenantId.slice(0, 8)}…`;

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-6">
      <div className="flex items-center gap-2">
        <Link
          to="/admin/ai/statistics"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-fg-secondary hover:text-primary transition-colors"
        >
          <Icon name="arrowLeft" className="h-4 w-4" />
          <span>Quay lại Thống kê AI</span>
        </Link>
      </div>

      <PageHeader
        title={`Thống kê AI: ${tenantName}`}
        description={`Chi tiết chính sách cấp phát model từ gói dịch vụ, hạn mức chu kỳ và lưu lượng sử dụng token của hiệp hội (Mã: ${data?.tenantInfo?.tenantCode ?? tenantId}).`}
        actions={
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
        }
      />

      <ResourceStatus {...resource} errorMessage={aiError} />

      {data ? (
        <>
          {/* Policy Information Panel */}
          <Panel title="Chính sách Mô hình được cấp từ Gói dịch vụ">
            <div className="space-y-4">
              <div>
                <span className="text-caption text-fg-muted font-medium">Danh sách Model được phép sử dụng:</span>
                <div className="mt-2 flex flex-wrap gap-2">
                  {data.policy.aiModels == null ? (
                    <Alert tone="warning">
                      Chưa có chính sách model được đồng bộ từ gói dịch vụ. Hiệp hội này chưa thể thực thi các tính năng AI.
                    </Alert>
                  ) : data.policy.aiModels.length === 0 ? (
                    <span className="text-body text-fg-secondary italic">
                      Gói dịch vụ hiện tại không cấp quyền sử dụng Model AI nào.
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
                  <span className="text-fg-muted">Mã phiên bản gói (Plan Version): </span>
                  <code className="font-mono text-fg font-medium">
                    {data.policy.sourcePlanVersionId ?? 'Không có'}
                  </code>
                </div>
                <div>
                  <span className="text-fg-muted">Hết hạn chính sách: </span>
                  <span className="text-fg font-medium">
                    {data.policy.effectiveUntil ? formatDateTime(data.policy.effectiveUntil) : 'Vô thời hạn / Theo gói'}
                  </span>
                </div>
              </div>
            </div>
          </Panel>

          {!data.usage.policyConfigured ? (
            <Alert tone="warning">
              Chưa có hạn mức token từ gói dịch vụ được đồng bộ; đây không phải quyền sử dụng không giới hạn.
            </Alert>
          ) : null}

          {/* Daily & Monthly Token Budgets Grid */}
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
                  title={isDaily ? 'Hạn mức Token Ngày (UTC)' : 'Hạn mức Token Tháng (UTC)'}
                  description={`Chu kỳ: ${formatDateTime(p.periodStart) ?? '—'} đến ${formatDateTime(p.periodEnd) ?? '—'}`}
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

          {/* Model Statistics for this Tenant */}
          <ModelStatistics data={data.usage} />
        </>
      ) : null}
    </div>
  );
}
