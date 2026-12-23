import { ManagementWorkspace } from '@/shared/ui/ManagementWorkspace';
import { useMemo, useState } from 'react';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import {
  Button,
  ConfirmDialog,
  DataTable,
  EmptyBlock,
  ErrorBlock,
  Icon,
  LoadingBlock,
  PageHeader,
  FormDialog,
  DetailList,
} from '@/shared/ui';
import { formatDateTime } from '@/shared/utils/formatDateTime';
import { formatVnd } from '@/shared/utils/formatMoney';
import { ListPanel, ListToolbar, RowIconButton, StatusSwitch } from '@/shared/ui/ListToolbar';
import {
  platformApi,
  ActionFeedbackAlert,
  billingPeriodLabel,
  platformErrorMessage,
  useResourceAction,
} from '@/features/platform';
import { PlanEditorDialog } from '../components/PlanEditorDialog';
import type { AdminPlan, PlanRequest } from '@/features/platform';

const loadPlans = (signal: AbortSignal) => platformApi.adminPlans(undefined, signal);

export function PlansPage() {
  const plans = useAsyncResource(loadPlans);
  const catalog = useAsyncResource(platformApi.catalogCapabilities);
  const action = useResourceAction(plans.reload);
  const [editing, setEditing] = useState<{ plan: AdminPlan | null } | null>(null);
  const [stopping, setStopping] = useState<AdminPlan | null>(null);
  const [viewing, setViewing] = useState<AdminPlan | null>(null);

  function openEditor(plan: AdminPlan | null) {
    action.setFeedback(null);
    setEditing({ plan });
  }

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
            'Gói vừa được thay đổi ở nơi khác hoặc còn cấu hình hẹn ngày chưa tới. Đóng form, mở lại gói và kiểm tra trước khi lưu.',
        },
      },
    );
    if (result !== undefined) setEditing(null);
  }

  async function toggleSale(plan: AdminPlan) {
    await action.execute(
      (signal) =>
        platformApi.updatePlan(
          plan.planId,
          {
            name: plan.name,
            description: plan.description,
            status: plan.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE',
          },
          signal,
        ),
      {
        success: plan.status === 'ACTIVE' ? 'Đã ngừng bán gói.' : 'Đã mở bán lại gói.',
        errors: {
          conflict: 'Gói đã thay đổi. Hãy tải lại danh sách rồi thử lại.',
        },
      },
    );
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
      className="sa-plan-list"
      category="Gói & quyền lợi"
      icon="sparkles"
      header={
        <PageHeader
          title="Gói nền tảng"
          description="Biểu phí, chu kỳ thanh toán, tính năng và hạn mức của các gói hiệp hội."
        />
      }
      feedback={
        <>
          {editing ? null : <ActionFeedbackAlert feedback={action.feedback} />}
          {catalog.status === 'error' ? (
            <ErrorBlock error={catalog.error} onRetry={catalog.reload} />
          ) : null}
        </>
      }
      summary={
        <details className="group rounded-[14px] border border-border bg-surface px-4 py-3">
          <summary className="flex cursor-pointer list-none items-center gap-3 select-none [&::-webkit-details-marker]:hidden">
            <Icon name="shield" className="h-4 w-4 shrink-0 text-primary" />
            <span className="min-w-0 flex-1 text-sm">
              <strong className="font-semibold text-fg">Mọi gói đều có chức năng cơ bản:</strong>{' '}
              <span className="text-fg-secondary">
                thông tin hiệp hội, nhân sự, hội viên, kết nối B2B, tin tức và thanh toán.
              </span>
            </span>
            <Icon
              name="chevron"
              className="h-4 w-4 shrink-0 text-fg-secondary transition-transform group-open:rotate-180"
            />
          </summary>
          <div className="mt-3 space-y-2 border-t border-border pt-3 text-[13px] leading-relaxed text-fg-secondary">
            <p>
              Bao gồm: Thông tin hiệp hội; nhân sự và phân quyền quản trị; tìm kiếm và mời doanh
              nghiệp; xét duyệt và quản lý hội viên; kết nối B2B giữa các hội viên; phân loại
              nhóm/đơn vị; đăng bài tin tức & thông báo; quản lý hóa đơn gói và thanh toán.
            </p>
            <p className="text-fg-muted">
              Quyền lợi cơ bản được kích hoạt ngay khi hiệp hội thanh toán kỳ đầu. Nếu chưa đăng ký
              gói, hiệp hội chỉ sử dụng luồng chọn gói để kích hoạt.
            </p>
          </div>
        </details>
      }
      dialogs={
        <>
          {editing && catalog.data ? (
            <PlanEditorDialog
              plan={editing.plan}
              catalog={catalog.data}
              busy={action.pending}
              feedback={<ActionFeedbackAlert feedback={action.feedback} />}
              onSave={save}
              onCancel={() => {
                action.setFeedback(null);
                setEditing(null);
              }}
            />
          ) : null}
          <ConfirmDialog
            open={stopping !== null}
            title={`Ngừng bán gói ${stopping?.name ?? ''}?`}
            description="Hiệp hội mới sẽ không chọn được gói này. Hiệp hội đang dùng vẫn giữ quyền lợi đến hết kỳ đã mua, nhưng không gia hạn được mà phải chọn gói khác. Bạn có thể mở bán lại bất cứ lúc nào."
            confirmLabel="Ngừng bán"
            busy={action.pending}
            onCancel={() => setStopping(null)}
            onConfirm={() => {
              if (stopping) void toggleSale(stopping).then(() => setStopping(null));
            }}
          />
          {viewing ? (
            <FormDialog
              open
              size="xl"
              title={`Chi tiết gói: ${viewing.name}`}
              description="Thông tin và quyền lợi hiện tại của gói dịch vụ."
              onClose={() => setViewing(null)}
              footer={
                <div className="flex justify-end">
                  <Button variant="outline" onClick={() => setViewing(null)}>
                    Đóng
                  </Button>
                </div>
              }
            >
              <div className="space-y-6">
                <DetailList
                  items={[
                    { label: 'Tên gói', value: viewing.name },
                    {
                      label: 'Trạng thái',
                      value: viewing.status === 'ACTIVE' ? 'Đang bán' : 'Ngừng bán',
                    },
                    { label: 'Mô tả', value: viewing.description || 'Chưa có mô tả', wide: true },
                    {
                      label: 'Giá / chu kỳ',
                      value: viewing.configuration
                        ? `${formatVnd(viewing.configuration.priceAmount)} / ${billingPeriodLabel(viewing.configuration.billingPeriod).toLowerCase()}`
                        : 'Chưa cấu hình',
                    },
                    {
                      label: 'Cấu hình áp dụng',
                      value: viewing.configuration
                        ? `Từ ${formatDateTime(viewing.configuration.effectiveFrom)}${
                            viewing.configuration.effectiveTo
                              ? ` đến ${formatDateTime(viewing.configuration.effectiveTo)}`
                              : ''
                          }`
                        : '—',
                    },
                  ]}
                />
                <section className="space-y-2">
                  <h3 className="text-title text-fg">Tính năng & quyền lợi</h3>
                  {viewing.configuration ? (
                    <ul className="grid gap-2 sm:grid-cols-2">
                      {viewing.configuration.features.map((feature) => (
                        <li key={feature.code} className="rounded-lg border border-border p-3">
                          <p className="font-semibold text-fg">{feature.name}</p>
                          {viewing.configuration?.quotas
                            .filter(
                              (quota) =>
                                quota.code &&
                                catalog.data?.quotas.some(
                                  (item) =>
                                    item.code === quota.code && item.featureCode === feature.code,
                                ),
                            )
                            .map((quota) => (
                              <p key={quota.code} className="mt-1 text-body text-fg-secondary">
                                {quota.name}: {quota.limitValue} {quota.unit}
                              </p>
                            ))}
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-body text-fg-muted">Gói chưa có cấu hình quyền lợi.</p>
                  )}
                </section>
              </div>
            </FormDialog>
          ) : null}
        </>
      }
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
            <Button variant="primary" onClick={() => openEditor(null)} disabled={!catalog.data}>
              Thêm gói đầu tiên
            </Button>
          }
        />
      ) : (
        <ListPanel label="Danh sách gói dịch vụ">
          <ListToolbar>
            <p className="text-[13.5px] text-fg-secondary">
              <strong className="font-semibold text-fg">{stats.total} gói</strong> · {stats.active}{' '}
              đang bán · {stats.inactive} ngừng bán
            </p>
            <div className="ml-auto">
              <Button variant="primary" onClick={() => openEditor(null)} disabled={!catalog.data}>
                <Icon name="plus" className="h-4 w-4" />
                Thêm gói
              </Button>
            </div>
          </ListToolbar>
          <DataTable<AdminPlan>
            caption="Gói dịch vụ nền tảng"
            rows={plans.data}
            rowKey={(row) => row.planId}
            onRowClick={(row) => setViewing(row)}
            columns={[
              {
                header: 'Tên gói',
                cell: (row) => <span className="font-semibold text-fg">{row.name}</span>,
              },
              {
                header: 'Giá / chu kỳ',
                cell: (row) =>
                  row.configuration ? (
                    <span className="font-semibold whitespace-nowrap text-fg tabular-nums">
                      {formatVnd(row.configuration.priceAmount)} /{' '}
                      {billingPeriodLabel(row.configuration.billingPeriod).toLowerCase()}
                    </span>
                  ) : (
                    <span className="text-fg-muted italic">Chưa cấu hình</span>
                  ),
              },
              {
                header: 'Quyền lợi & tính năng',
                hideOnMobile: true,
                cell: (row) => (
                  <p className="line-clamp-2 max-w-md text-[13px] text-fg-secondary">
                    {(row.configuration
                      ? [
                          ...(catalog.data?.features.filter((f) => f.isCore).map((f) => f.name) ??
                            []),
                          ...row.configuration.features
                            .filter(
                              (f) => !catalog.data?.features.find((c) => c.code === f.code)?.isCore,
                            )
                            .map(
                              (f) =>
                                catalog.data?.features.find((c) => c.code === f.code)?.name ??
                                f.name,
                            ),
                        ]
                      : []
                    ).join(', ') || 'Chưa cấu hình'}
                  </p>
                ),
              },
              {
                header: 'Đang bán',
                cell: (row) => (
                  <StatusSwitch
                    checked={row.status === 'ACTIVE'}
                    label={`Đang bán: ${row.name}`}
                    disabled={action.pending}
                    onChange={() =>
                      row.status === 'ACTIVE' ? setStopping(row) : void toggleSale(row)
                    }
                  />
                ),
              },
              {
                header: 'Thao tác',
                align: 'right',
                cell: (row) => (
                  <div className="flex items-center justify-end gap-1 whitespace-nowrap">
                    <RowIconButton
                      icon="document"
                      label={`Xem chi tiết gói ${row.name}`}
                      onClick={() => setViewing(row)}
                    />
                    <RowIconButton
                      icon="edit"
                      label={`Sửa gói ${row.name}`}
                      disabled={!catalog.data}
                      onClick={() => openEditor(row)}
                    />
                  </div>
                ),
              },
            ]}
          />
        </ListPanel>
      )}
    </ManagementWorkspace>
  );
}
