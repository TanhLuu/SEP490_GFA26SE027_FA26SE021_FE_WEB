import { ManagementWorkspace } from '@/shared/ui/ManagementWorkspace';
import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import {
  Button,
  DataTable,
  EmptyBlock,
  ErrorBlock,
  Icon,
  LoadingBlock,
  PageHeader,
  Panel,
  StatusBadge,
} from '@/shared/ui';
import { formatMoney } from '@/shared/utils/formatMoney';
import { platformApi } from '../api/platformApi';
import { ActionFeedbackAlert } from '../components/ActionFeedbackAlert';
import { PlanEditorDialog } from '../components/PlanEditorDialog';
import type { AdminPlan, PlanRequest } from '../model/contracts';
import { billingPeriodLabel } from '../model/labels';
import { platformErrorMessage } from '../model/platformErrors';
import { useResourceAction } from '../model/useResourceAction';
import { platformPaths } from '../platformPaths';

const loadPlans = (signal: AbortSignal) => platformApi.adminPlans(undefined, signal);

export function PlansPage() {
  const plans = useAsyncResource(loadPlans);
  const catalog = useAsyncResource(platformApi.catalogCapabilities);
  const action = useResourceAction(plans.reload);
  const [editing, setEditing] = useState<{ plan: AdminPlan | null } | null>(null);
  const [viewMode, setViewMode] = useState<'cards' | 'table'>('cards');

  async function save(body: PlanRequest) {
    const result = await action.execute(
      (signal) =>
        editing?.plan
          ? platformApi.updatePlan(editing.plan.planId, body, signal)
          : platformApi.createPlan(body, signal),
      {
        success: 'Đã lưu gói dịch vụ.',
        errors: {
          conflict:
            'Cấu hình đã thay đổi hoặc ngày áp dụng không hợp lệ. Hãy đóng form, tải lại gói và kiểm tra trước khi lưu.',
        },
      },
    );
    if (result !== undefined) setEditing(null);
  }

  const stats = useMemo(() => {
    const list = plans.data ?? [];
    return {
      total: list.length,
      active: list.filter((p) => p.status === 'ACTIVE').length,
      inactive: list.filter((p) => p.status !== 'ACTIVE').length,
    };
  }, [plans.data]);

  return (
    <ManagementWorkspace
      category="Gói & quyền lợi"
      icon="sparkles"
      header={
        <>
          <PageHeader
            title="Gói dịch vụ nền tảng"
            description="Quản lý biểu phí, chu kỳ thanh toán, danh mục tính năng và hạn mức cho các gói hiệp hội."
            breadcrumbs={[{ label: 'Gói dịch vụ' }]}
            actions={
              <Button
                variant="primary"
                onClick={() => setEditing({ plan: null })}
                disabled={!catalog.data}
              >
                <span className="flex items-center gap-1.5 font-medium">
                  <Icon name="platform" className="h-4 w-4" />
                  <span>Thêm gói mới</span>
                </span>
              </Button>
            }
          />
        </>
      }
      feedback={
        <>
          <ActionFeedbackAlert feedback={action.feedback} />
          {catalog.status === 'error' ? (
            <ErrorBlock error={catalog.error} onRetry={catalog.reload} />
          ) : null}
        </>
      }
      summary={
        <>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
            <div className="rounded-xl border border-border bg-surface p-4 shadow-xs">
              <p className="text-xs font-medium text-fg-secondary">Tổng số gói</p>
              <p className="mt-1 text-2xl font-bold text-fg">{plans.data ? stats.total : '—'}</p>
              <p className="mt-1 text-xs text-fg-muted">Đã cấu hình trên hệ thống</p>
            </div>
            <div className="rounded-xl border border-border bg-surface p-4 shadow-xs">
              <p className="text-xs font-medium text-emerald-600">Đang mở bán</p>
              <p className="mt-1 text-2xl font-bold text-emerald-600">
                {plans.data ? stats.active : '—'}
              </p>
              <p className="mt-1 text-xs text-fg-muted">Hiệp hội có thể đăng ký</p>
            </div>
            <div className="col-span-2 sm:col-span-1 rounded-xl border border-border bg-surface p-4 shadow-xs">
              <p className="text-xs font-medium text-fg-secondary">Ngừng bán</p>
              <p className="mt-1 text-2xl font-bold text-fg-muted">
                {plans.data ? stats.inactive : '—'}
              </p>
              <p className="mt-1 text-xs text-fg-muted">Chỉ duy trì kỳ đã mua</p>
            </div>
          </div>
        </>
      }
      toolbar={
        <>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-title font-semibold text-fg">Danh sách gói dịch vụ</h2>
            <div
              role="group"
              aria-label="Cách hiển thị gói dịch vụ"
              className="inline-flex rounded-xl border border-border bg-subtle p-1"
            >
              <button
                type="button"
                onClick={() => setViewMode('cards')}
                aria-pressed={viewMode === 'cards'}
                className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  viewMode === 'cards'
                    ? 'bg-surface text-primary shadow-xs'
                    : 'text-fg-secondary hover:text-fg'
                }`}
              >
                <Icon name="layout" className="h-3.5 w-3.5" />
                <span>Dạng thẻ</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('table')}
                aria-pressed={viewMode === 'table'}
                className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  viewMode === 'table'
                    ? 'bg-surface text-primary shadow-xs'
                    : 'text-fg-secondary hover:text-fg'
                }`}
              >
                <Icon name="platform" className="h-3.5 w-3.5" />
                <span>Dạng bảng</span>
              </button>
            </div>
          </div>
        </>
      }
      aside={
        <>
          <details className="group rounded-2xl border border-border/80 bg-gradient-to-r from-primary/5 via-surface to-surface p-4 shadow-xs transition-colors">
            <summary className="flex cursor-pointer items-center justify-between select-none">
              <div className="flex items-center gap-3">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <Icon name="shield" className="h-4.5 w-4.5" />
                </div>
                <div>
                  <h2 className="text-sm font-bold text-fg">
                    Chức năng cơ bản luôn bao gồm trong mọi gói
                  </h2>
                  <p className="text-xs text-fg-muted">
                    Thông tin hiệp hội, quản trị nhân sự, hội viên, tin tức và thanh toán.
                  </p>
                </div>
              </div>
              <span className="flex items-center gap-1 text-xs font-semibold text-primary">
                <span className="group-open:hidden">Xem chi tiết</span>
                <span className="hidden group-open:inline">Thu gọn</span>
                <span className="text-[10px] transition-transform group-open:rotate-180">▼</span>
              </span>
            </summary>
            <div className="mt-3 pt-3 border-t border-border/60 text-xs text-fg-secondary leading-relaxed space-y-2">
              <p>
                Bao gồm: Thông tin hiệp hội; nhân sự và phân quyền quản trị; tìm kiếm và mời doanh
                nghiệp; xét duyệt và quản lý hội viên; phân loại nhóm/đơn vị; đăng bài tin tức &
                thông báo; quản lý hóa đơn gói và thanh toán.
              </p>
              <p className="text-fg-muted">
                Quyền lợi cơ bản được kích hoạt ngay khi hiệp hội thanh toán kỳ đầu. Nếu chưa đăng
                ký gói, hiệp hội chỉ sử dụng luồng chọn gói để kích hoạt.
              </p>
            </div>
          </details>
        </>
      }
      dialogs={
        <>
          {editing && catalog.data ? (
            <PlanEditorDialog
              plan={editing.plan}
              catalog={catalog.data}
              busy={action.pending}
              onSave={save}
              onCancel={() => setEditing(null)}
            />
          ) : null}
        </>
      }
      toolbarLabel="Danh sách gói"
    >
      {!plans.data ? (
        plans.status === 'error' ? (
          <ErrorBlock
            error={plans.error}
            message={platformErrorMessage(plans.error)}
            onRetry={plans.reload}
          />
        ) : (
          <LoadingBlock />
        )
      ) : !plans.data.length ? (
        <EmptyBlock
          title="Chưa có gói dịch vụ nào"
          description="Bắt đầu tạo gói dịch vụ nền tảng và thiết lập đầy đủ tính năng trong một lần lưu."
          action={
            <Button
              variant="primary"
              onClick={() => setEditing({ plan: null })}
              disabled={!catalog.data}
            >
              Thêm gói đầu tiên
            </Button>
          }
        />
      ) : viewMode === 'cards' ? (
        /* Pricing Cards Grid */
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {plans.data.map((row) => {
            const isActive = row.status === 'ACTIVE';
            const price = row.configuration?.priceAmount ?? 0;
            const period = row.configuration?.billingPeriod
              ? billingPeriodLabel(row.configuration.billingPeriod).toLowerCase()
              : '';

            const coreFeatures = catalog.data?.features.filter((f) => f.isCore) ?? [];
            const addOnFeatures =
              row.configuration?.features.filter(
                (f) => !catalog.data?.features.find((c) => c.code === f.code)?.isCore,
              ) ?? [];

            return (
              <div
                key={row.planId}
                className={`relative flex flex-col justify-between rounded-2xl border bg-surface p-6 shadow-card transition-shadow duration-200 hover:shadow-card-hover ${
                  isActive ? 'border-primary/40 ring-1 ring-primary/10' : 'border-border'
                }`}
              >
                <div className="space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="text-xl font-bold text-fg">{row.name}</h3>
                      {row.description ? (
                        <p className="mt-1 text-xs text-fg-secondary line-clamp-2">
                          {row.description}
                        </p>
                      ) : null}
                    </div>
                    <StatusBadge
                      label={isActive ? 'Đang bán' : 'Ngừng bán'}
                      tone={isActive ? 'success' : 'neutral'}
                    />
                  </div>

                  {/* Price Block */}
                  <div className="rounded-xl bg-subtle/60 p-4 border border-border/50">
                    {row.configuration ? (
                      <div className="flex items-baseline gap-1">
                        <span className="text-2xl sm:text-3xl font-extrabold text-fg tracking-tight">
                          {formatMoney(price)}
                        </span>
                        <span className="text-xs text-fg-secondary font-medium">/ {period}</span>
                      </div>
                    ) : (
                      <p className="text-sm font-medium text-amber-600">Chưa có cấu hình giá</p>
                    )}
                  </div>

                  {/* Included Features List */}
                  <div className="space-y-2 pt-1">
                    <p className="text-xs font-semibold uppercase tracking-wider text-fg-muted">
                      Quyền lợi & Tính năng
                    </p>
                    <ul className="space-y-2 text-xs sm:text-sm text-fg-secondary">
                      {coreFeatures.map((f) => (
                        <li key={f.code} className="flex items-start gap-2">
                          <span className="mt-0.5 text-emerald-600 font-bold">✓</span>
                          <span className="font-medium text-fg">{f.name}</span>
                        </li>
                      ))}
                      {addOnFeatures.map((f) => {
                        const name =
                          catalog.data?.features.find((c) => c.code === f.code)?.name ?? f.name;
                        return (
                          <li key={f.code} className="flex items-start gap-2">
                            <span className="mt-0.5 text-emerald-600 font-bold">✓</span>
                            <span>{name}</span>
                          </li>
                        );
                      })}
                      {!coreFeatures.length && !addOnFeatures.length && (
                        <li className="text-xs text-fg-muted italic">
                          Chưa chọn tính năng mở rộng
                        </li>
                      )}
                    </ul>
                  </div>
                </div>

                {/* Card Actions Footer */}
                <div className="mt-6 pt-4 border-t border-border flex items-center justify-between gap-3">
                  <Link
                    to={platformPaths.plan(row.planId)}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-fg-secondary hover:text-primary transition-colors"
                  >
                    <span>Lịch sử phiên bản</span>
                    <Icon name="arrowRight" className="h-3.5 w-3.5" />
                  </Link>

                  <Button
                    variant="outline"
                    disabled={!catalog.data}
                    onClick={() => setEditing({ plan: row })}
                  >
                    Sửa cấu hình
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        /* Table View */
        <Panel flush>
          <DataTable<AdminPlan>
            caption="Gói dịch vụ nền tảng"
            rows={plans.data}
            rowKey={(row) => row.planId}
            columns={[
              {
                header: 'Tên gói',
                cell: (row) => (
                  <Link
                    to={platformPaths.plan(row.planId)}
                    className="font-semibold text-primary hover:underline"
                  >
                    {row.name}
                  </Link>
                ),
              },
              {
                header: 'Giá / chu kỳ',
                cell: (row) =>
                  row.configuration ? (
                    <span className="font-semibold text-fg">
                      {formatMoney(row.configuration.priceAmount)} /{' '}
                      {billingPeriodLabel(row.configuration.billingPeriod).toLowerCase()}
                    </span>
                  ) : (
                    <span className="text-fg-muted italic">Chưa cấu hình</span>
                  ),
              },
              {
                header: 'Quyền lợi & Tính năng',
                cell: (row) =>
                  (row.configuration
                    ? [
                        ...(catalog.data?.features.filter((f) => f.isCore).map((f) => f.name) ??
                          []),
                        ...row.configuration.features
                          .filter(
                            (f) => !catalog.data?.features.find((c) => c.code === f.code)?.isCore,
                          )
                          .map(
                            (f) =>
                              catalog.data?.features.find((c) => c.code === f.code)?.name ?? f.name,
                          ),
                      ]
                    : []
                  ).join(', ') || 'Chưa cấu hình',
              },
              {
                header: 'Trạng thái',
                cell: (row) => (
                  <StatusBadge
                    label={row.status === 'ACTIVE' ? 'Đang bán' : 'Ngừng bán'}
                    tone={row.status === 'ACTIVE' ? 'success' : 'neutral'}
                  />
                ),
              },
              {
                header: '',
                align: 'right',
                cell: (row) => (
                  <div className="flex items-center justify-end gap-2">
                    <Link
                      to={platformPaths.plan(row.planId)}
                      className="text-xs font-medium text-fg-secondary hover:text-primary transition"
                    >
                      Chi tiết
                    </Link>
                    <Button
                      variant="ghost"
                      disabled={!catalog.data}
                      onClick={() => setEditing({ plan: row })}
                    >
                      Sửa
                    </Button>
                  </div>
                ),
              },
            ]}
          />
        </Panel>
      )}
    </ManagementWorkspace>
  );
}
