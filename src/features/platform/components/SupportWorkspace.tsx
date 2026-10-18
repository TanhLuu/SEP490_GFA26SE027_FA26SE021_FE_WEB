import { useCallback, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router';
import { EntityName } from '@/features/directory/components/DisplayNames';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import {
  Alert,
  SelectField,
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
import { platformApi } from '../api/platformApi';
import type { SupportRequestListItem } from '../model/contracts';
import { supportStatus } from '../model/labels';
import { platformErrorMessage } from '../model/platformErrors';
import { useResourceAction } from '../model/useResourceAction';
import { ActionFeedbackAlert } from './ActionFeedbackAlert';
import { SupportConversation } from './SupportConversation';

/** Who asks the platform: an association (AA channel) or a company (business owner channel). */
export type SupportOwner =
  { kind: 'tenant'; id: string } | { kind: 'company'; id: string } | { kind: 'inbox'; id: string };

const api = {
  list: (owner: SupportOwner, page: number, signal: AbortSignal) =>
    owner.kind === 'inbox'
      ? platformApi.associationSupportInbox(owner.id, { page, pageSize: 10 }, signal)
      : owner.kind === 'tenant'
        ? platformApi.tenantSupportRequests(owner.id, { page, pageSize: 10 }, signal)
        : platformApi.companySupportRequests(owner.id, { page, pageSize: 10 }, signal),
  get: (owner: SupportOwner, requestId: string, signal: AbortSignal) =>
    owner.kind === 'inbox'
      ? platformApi.associationSupportRequest(owner.id, requestId, signal)
      : owner.kind === 'tenant'
        ? platformApi.tenantSupportRequest(owner.id, requestId, signal)
        : platformApi.companySupportRequest(owner.id, requestId, signal),
  create: (
    owner: SupportOwner,
    body: {
      category: string;
      subject: string;
      description: string;
      recipientTenantId?: string | null;
    },
    signal: AbortSignal,
  ) =>
    owner.kind === 'tenant'
      ? platformApi.createSupportRequest(owner.id, body, signal)
      : platformApi.createCompanySupportRequest(owner.id, body, signal),
  cancel: (owner: SupportOwner, requestId: string, signal: AbortSignal) =>
    owner.kind === 'tenant'
      ? platformApi.cancelSupportRequest(owner.id, requestId, signal)
      : platformApi.cancelCompanySupportRequest(owner.id, requestId, signal),
};

export function SupportRequestList({
  owner,
  canCreate,
  requestPath,
}: {
  owner: SupportOwner;
  canCreate: boolean;
  requestPath: (requestId: string) => string;
}) {
  const navigate = useNavigate();
  const [page, setPage] = useState(1);
  const loader = useCallback((signal: AbortSignal) => api.list(owner, page, signal), [owner, page]);
  const requests = useAsyncResource(loader);
  const action = useResourceAction(requests.reload);
  const [recipient, setRecipient] = useState('');
  const recipientLoader = useCallback(
    (signal: AbortSignal) =>
      owner.kind === 'company'
        ? platformApi.companySupportRecipients(owner.id, signal)
        : Promise.resolve([]),
    [owner],
  );
  const recipients = useAsyncResource(recipientLoader);
  const recipientName = recipient
    ? recipients.data?.find((x) => x.tenantId === recipient)?.displayName
    : 'BizConnect — Quản trị nền tảng';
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
      description: !form.description.trim()
        ? 'Vui lòng mô tả vấn đề.'
        : form.description.trim().length > 8000
          ? 'Mô tả tối đa 8.000 ký tự.'
          : undefined,
    };
    setErrors(next);
    if (Object.values(next).some(Boolean)) return;
    const result = await action.execute(
      (signal) =>
        api.create(
          owner,
          {
            ...(owner.kind === 'company' ? { recipientTenantId: recipient || null } : {}),
            category: form.category.trim(),
            subject: form.subject.trim(),
            description: form.description.trim(),
          },
          signal,
        ),
      { success: 'Đã gửi yêu cầu hỗ trợ.' },
    );
    if (result) {
      setForm({ category: '', subject: '', description: '' });
      void navigate(requestPath(result.supportRequestId));
    }
  }

  return (
    <>
      {canCreate ? (
        <Panel title="Gửi yêu cầu mới">
          <ActionFeedbackAlert feedback={action.feedback} />
          <form noValidate onSubmit={handleSubmit} className="flex flex-col gap-4">
            {owner.kind === 'company' ? (
              <>
                <SelectField
                  label="Nơi nhận hỗ trợ"
                  value={recipient}
                  onChange={(e) => setRecipient(e.target.value)}
                  disabled={action.pending}
                  options={[
                    { value: '', label: 'BizConnect — Quản trị nền tảng' },
                    ...(recipients.data ?? []).map((x) => ({
                      value: x.tenantId,
                      label: x.displayName,
                    })),
                  ]}
                />
                {recipients.status === 'loading' ? (
                  <p className="text-caption text-fg-secondary">
                    Đang tải các hiệp hội có liên quan…
                  </p>
                ) : null}
                {recipients.status === 'error' ? (
                  <Alert tone="warning">
                    Chưa tải được danh sách hiệp hội. Bạn vẫn có thể gửi BizConnect.{' '}
                    <Button variant="ghost" onClick={recipients.reload}>
                      Thử lại danh sách
                    </Button>
                  </Alert>
                ) : null}
                <Alert>
                  Yêu cầu này sẽ được gửi tới:{' '}
                  <strong>{recipientName || 'Hiệp hội đã chọn'}</strong>.
                </Alert>
              </>
            ) : null}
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
      <Panel title={owner.kind === 'inbox' ? 'Yêu cầu từ doanh nghiệp' : 'Yêu cầu đã gửi'} flush>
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
                        to={requestPath(row.supportRequestId)}
                        className="font-semibold text-primary hover:underline"
                      >
                        {row.subject}
                      </Link>
                      <p className="text-caption text-fg-secondary">{row.category}</p>
                      {owner.kind === 'company' ? (
                        <p className="text-caption text-fg-secondary">
                          Nơi nhận:{' '}
                          {row.recipientTenantId ? row.recipientName || 'Hiệp hội' : 'BizConnect'}
                        </p>
                      ) : null}
                    </div>
                  ),
                },
                ...(owner.kind === 'inbox'
                  ? [
                      {
                        header: 'Doanh nghiệp gửi',
                        cell: (row: SupportRequestListItem) => (
                          <EntityName kind="company" id={row.requesterCompanyId} />
                        ),
                      },
                    ]
                  : []),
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

export function SupportRequestDetail({
  owner,
  requestId,
  canCancel,
  canReply,
  listPath,
}: {
  owner: SupportOwner;
  requestId: string;
  canCancel: boolean;
  canReply: boolean;
  listPath: string;
}) {
  const loader = useCallback(
    (signal: AbortSignal) => api.get(owner, requestId, signal),
    [owner, requestId],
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
    await action.execute((signal) => api.cancel(owner, requestId, signal), {
      success: 'Đã hủy yêu cầu.',
      onSuccess: (value) => request.setData(() => value),
      reloadOnSuccess: false,
    });
    setConfirming(false);
  }

  return (
    <>
      <PageHeader
        title={data.subject}
        meta={<StatusBadge {...supportStatus(data.status)} />}
        breadcrumbs={[{ label: 'Hỗ trợ', to: listPath }, { label: data.subject }]}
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
            ...(owner.kind === 'inbox'
              ? [
                  {
                    label: 'Doanh nghiệp gửi',
                    value: <EntityName kind="company" id={data.requesterCompanyId} />,
                  },
                ]
              : []),
            {
              label: 'Nơi nhận',
              value: data.recipientTenantId
                ? data.recipientName || 'Hiệp hội'
                : 'BizConnect — Quản trị nền tảng',
            },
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
      <SupportConversation
        key={requestId}
        data={data}
        tenantId={owner.kind === 'tenant' ? owner.id : undefined}
        companyId={owner.kind === 'company' ? owner.id : undefined}
        inboxTenantId={owner.kind === 'inbox' ? owner.id : undefined}
        canWrite={canReply}
        onChange={(value) =>
          request.setData((previous) => ({
            ...value,
            recipientName: value.recipientName ?? previous?.recipientName,
          }))
        }
        onRefresh={request.reload}
      />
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
