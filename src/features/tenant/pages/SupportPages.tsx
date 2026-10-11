import { useTenantPermission } from '../model/useTenantPermission';
import { useCallback, useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router';
import {
  ActionFeedbackAlert,
  platformApi,
  platformErrorMessage,
  supportStatus,
  useResourceAction,
  type SupportRequestListItem,
} from '@/features/platform';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import {
  Button,
  ConfirmDialog,
  DataTable,
  DetailList,
  EmptyBlock,
  ErrorBlock,
  LoadingBlock,
  PageHeader,
  Pagination,
  Panel,
  StatusBadge,
  TextAreaField,
  TextField,
} from '@/shared/ui';
import { formatDateTime } from '@/shared/utils/formatDateTime';
import { WithTenant } from '../components/WorkspaceStates';
import { tenantPaths } from '../tenantPaths';

function SupportList({ tenantId }: { tenantId: string }) {
  const canCreate = useTenantPermission('TENANT_SUPPORT_CREATE');
  const [page, setPage] = useState(1);
  const loader = useCallback(
    (signal: AbortSignal) =>
      platformApi.tenantSupportRequests(tenantId, { page, pageSize: 10 }, signal),
    [tenantId, page],
  );
  const requests = useAsyncResource(loader);
  const action = useResourceAction(requests.reload);
  const [form, setForm] = useState({ category: '', subject: '', description: '' });
  const [errors, setErrors] = useState<Record<string, string | undefined>>({});

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canCreate) return;
    const next = {
      category: !form.category.trim()
        ? 'Vui lòng nhập phân loại.'
        : form.category.trim().length > 80
          ? 'Phân loại tối đa 80 ký tự.'
          : undefined,
      subject: !form.subject.trim()
        ? 'Vui lòng nhập tiêu đề.'
        : form.subject.trim().length > 200
          ? 'Tiêu đề tối đa 200 ký tự.'
          : undefined,
      description: form.description.trim() ? undefined : 'Vui lòng mô tả vấn đề.',
    };
    setErrors(next);
    if (Object.values(next).some(Boolean)) return;
    const result = await action.execute(
      (signal) =>
        platformApi.createSupportRequest(
          tenantId,
          {
            category: form.category.trim(),
            subject: form.subject.trim(),
            description: form.description.trim(),
          },
          signal,
        ),
      { success: 'Đã gửi yêu cầu hỗ trợ.' },
    );
    if (result) setForm({ category: '', subject: '', description: '' });
  }

  return (
    <>
      {canCreate ? (
        <Panel title="Gửi yêu cầu mới">
          <ActionFeedbackAlert feedback={action.feedback} />
          <form noValidate onSubmit={handleSubmit} className="flex flex-col gap-4">
            <div className="grid gap-4 md:grid-cols-2">
              <TextField
                label="Phân loại"
                name="category"
                required
                maxLength={80}
                value={form.category}
                onChange={(event) => setForm({ ...form, category: event.target.value })}
                error={errors.category}
                hint="Ví dụ: Thanh toán, Tài khoản, Kỹ thuật."
              />
              <TextField
                label="Tiêu đề"
                name="subject"
                required
                maxLength={200}
                value={form.subject}
                onChange={(event) => setForm({ ...form, subject: event.target.value })}
                error={errors.subject}
              />
            </div>
            <TextAreaField
              label="Mô tả"
              name="description"
              required
              rows={4}
              value={form.description}
              onChange={(event) => setForm({ ...form, description: event.target.value })}
              error={errors.description}
            />
            <div>
              <Button type="submit" loading={action.pending}>
                Gửi yêu cầu
              </Button>
            </div>
          </form>
        </Panel>
      ) : null}
      <Panel title="Yêu cầu đã gửi" flush>
        {requests.status === 'error' && !requests.data ? (
          <ErrorBlock
            error={requests.error}
            message={platformErrorMessage(requests.error)}
            onRetry={requests.reload}
          />
        ) : !requests.data ? (
          <LoadingBlock rows={2} />
        ) : requests.data.items.length === 0 ? (
          <EmptyBlock icon="help" title="Chưa có yêu cầu hỗ trợ nào" />
        ) : (
          <>
            <DataTable<SupportRequestListItem>
              caption="Yêu cầu hỗ trợ"
              rows={requests.data.items}
              rowKey={(row) => row.supportRequestId}
              columns={[
                {
                  header: 'Yêu cầu',
                  cell: (row) => (
                    <div>
                      <Link
                        to={tenantPaths.supportRequest(row.supportRequestId)}
                        className="font-semibold text-primary hover:underline"
                      >
                        {row.subject}
                      </Link>
                      <p className="text-caption text-fg-secondary">{row.category}</p>
                    </div>
                  ),
                },
                {
                  header: 'Gửi lúc',
                  hideOnMobile: true,
                  cell: (row) => formatDateTime(row.createdAt),
                },
                {
                  header: 'Trạng thái',
                  cell: (row) => <StatusBadge {...supportStatus(row.status)} />,
                },
              ]}
            />
            {requests.data.totalPages > 1 ? (
              <Pagination
                page={requests.data.page}
                totalPages={requests.data.totalPages}
                totalCount={requests.data.totalCount}
                onPageChange={setPage}
              />
            ) : null}
          </>
        )}
      </Panel>
    </>
  );
}

/** `/association/support`: the tenant's support requests to Platform administration. */
export function TenantSupportPage() {
  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-6">
      <PageHeader
        title="Hỗ trợ"
        description="Gửi yêu cầu hỗ trợ tới Quản trị nền tảng BizConnect."
      />
      <WithTenant>{(tenantId) => <SupportList tenantId={tenantId} />}</WithTenant>
    </div>
  );
}

function SupportDetail({ tenantId, requestId }: { tenantId: string; requestId: string }) {
  const canCancel = useTenantPermission('TENANT_SUPPORT_CANCEL');
  const loader = useCallback(
    (signal: AbortSignal) => platformApi.tenantSupportRequest(tenantId, requestId, signal),
    [tenantId, requestId],
  );
  const request = useAsyncResource(loader);
  const action = useResourceAction(request.reload);
  const [confirming, setConfirming] = useState(false);

  if (request.status === 'error' && !request.data) {
    return (
      <Panel flush>
        <ErrorBlock
          error={request.error}
          message={platformErrorMessage(request.error, { notFound: 'Không tìm thấy yêu cầu.' })}
          onRetry={request.reload}
        />
      </Panel>
    );
  }
  if (!request.data) return <LoadingBlock />;
  const data = request.data;

  async function cancel() {
    if (!canCancel) return;
    await action.execute(
      (signal) => platformApi.cancelSupportRequest(tenantId, requestId, signal),
      {
        success: 'Đã hủy yêu cầu.',
        onSuccess: (value) => request.setData(() => value),
        reloadOnSuccess: false,
      },
    );
    setConfirming(false);
  }

  return (
    <>
      <PageHeader
        title={data.subject}
        meta={<StatusBadge {...supportStatus(data.status)} />}
        breadcrumbs={[{ label: 'Hỗ trợ', to: tenantPaths.support }, { label: data.subject }]}
        actions={
          canCancel && data.status === 'OPEN' ? (
            <Button variant="outline" onClick={() => setConfirming(true)}>
              Hủy yêu cầu
            </Button>
          ) : null
        }
      />
      <ActionFeedbackAlert feedback={action.feedback} />
      <Panel title="Nội dung">
        <DetailList
          items={[
            { label: 'Phân loại', value: data.category },
            { label: 'Gửi lúc', value: formatDateTime(data.createdAt) },
            { label: 'Giải quyết lúc', value: formatDateTime(data.resolvedAt) },
            {
              label: 'Mô tả',
              value: <span className="whitespace-pre-line">{data.description}</span>,
              wide: true,
            },
          ]}
        />
      </Panel>
      <ConfirmDialog
        open={confirming}
        title="Hủy yêu cầu hỗ trợ?"
        description={`Yêu cầu “${data.subject}” sẽ bị hủy và không được xử lý tiếp.`}
        confirmLabel="Hủy yêu cầu"
        cancelLabel="Giữ lại"
        busy={action.pending}
        onCancel={() => setConfirming(false)}
        onConfirm={() => void cancel()}
      />
    </>
  );
}

/** `/association/support/:requestId`. */
export function TenantSupportDetailPage() {
  const { requestId = '' } = useParams();
  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-6">
      <WithTenant>
        {(tenantId) => <SupportDetail tenantId={tenantId} requestId={requestId} />}
      </WithTenant>
    </div>
  );
}
