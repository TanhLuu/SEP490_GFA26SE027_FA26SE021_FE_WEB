import { useState } from 'react';
import { Link } from 'react-router';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import {
  Button,
  DataTable,
  EmptyBlock,
  ErrorBlock,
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
  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6">
      <PageHeader
        title="Gói dịch vụ"
        description="Quản lý giá, chu kỳ, tính năng và hạn mức trong từng gói."
        actions={
          <Button onClick={() => setEditing({ plan: null })} disabled={!catalog.data}>
            Thêm gói
          </Button>
        }
      />
      <Panel>
        <div className="space-y-3 p-5">
          <h2 className="text-title font-semibold">Chức năng cơ bản trong mọi gói</h2>
          <p className="text-body text-fg-secondary">
            Thông tin hiệp hội; nhân sự và phân quyền; tìm kiếm/mời doanh nghiệp; xét duyệt và quản
            lý hội viên; đơn vị/nhóm hội viên; tin tức/thông báo; quản lý đăng ký gói và thanh toán.
          </p>
          <p className="text-caption text-fg-muted">
            Đây là quyền lợi cơ bản khi gói còn hiệu lực, vẫn áp dụng quyền người dùng và hạn mức
            hội viên. Khi chưa đăng ký, hiệp hội sử dụng luồng chọn gói/thanh toán để kích hoạt;
            chưa được mở toàn bộ workspace.
          </p>
        </div>
      </Panel>
      <ActionFeedbackAlert feedback={action.feedback} />
      {catalog.status === 'error' ? (
        <ErrorBlock error={catalog.error} onRetry={catalog.reload} />
      ) : null}
      <Panel flush>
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
            title="Chưa có gói dịch vụ"
            description="Thêm gói và cấu hình đầy đủ quyền lợi trong một lần lưu."
          />
        ) : (
          <DataTable<AdminPlan>
            caption="Gói dịch vụ nền tảng"
            rows={plans.data}
            rowKey={(row) => row.planId}
            columns={[
              {
                header: 'Gói',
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
                  row.configuration
                    ? `${formatMoney(row.configuration.priceAmount)} / ${billingPeriodLabel(row.configuration.billingPeriod).toLowerCase()}`
                    : 'Chưa cấu hình',
              },
              {
                header: 'Quyền lợi',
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
                header: 'Thao tác',
                align: 'right',
                cell: (row) => (
                  <Button
                    variant="ghost"
                    disabled={!catalog.data}
                    onClick={() => setEditing({ plan: row })}
                  >
                    Sửa
                  </Button>
                ),
              },
            ]}
          />
        )}
      </Panel>
      {editing && catalog.data ? (
        <PlanEditorDialog
          plan={editing.plan}
          catalog={catalog.data}
          busy={action.pending}
          onSave={save}
          onCancel={() => setEditing(null)}
        />
      ) : null}
    </div>
  );
}
