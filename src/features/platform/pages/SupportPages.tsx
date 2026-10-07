import { useCallback, useState } from 'react';
import { Link, useParams } from 'react-router';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import {
  Alert,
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
  SelectField,
  StatusBadge,
  TextAreaField,
  TextField,
} from '@/shared/ui';
import { formatDateTime } from '@/shared/utils/formatDateTime';
import { platformApi } from '../api/platformApi';
import { ActionFeedbackAlert } from '../components/ActionFeedbackAlert';
import {
  SUPPORT_ACCESS_SCOPES,
  type SupportAccessGrant,
  type SupportRequestListItem,
} from '../model/contracts';
import { supportStatus } from '../model/labels';
import { platformErrorMessage } from '../model/platformErrors';
import { useResourceAction } from '../model/useResourceAction';
import { platformPaths } from '../platformPaths';

const PAGE_SIZE = 20;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const SCOPE_LABELS: Record<string, string> = {
  TENANT_PROFILE_READ: 'Xem hồ sơ hiệp hội',
  TENANT_SETTINGS_READ: 'Xem cấu hình hiệp hội',
  TENANT_SUPPORT_DIAGNOSTICS: 'Chẩn đoán hỗ trợ',
};

/** `/admin/support-requests`: support requests from every tenant. */
export function SupportQueuePage() {
  const [page, setPage] = useState(1);
  const loader = useCallback(
    (signal: AbortSignal) =>
      platformApi.adminSupportRequests({ page, pageSize: PAGE_SIZE }, signal),
    [page],
  );
  const requests = useAsyncResource(loader);

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-6">
      <PageHeader
        title="Yêu cầu hỗ trợ"
        description="Yêu cầu hỗ trợ do các hiệp hội gửi tới Quản trị nền tảng."
      />
      <Panel title="Danh sách yêu cầu" flush>
        {requests.status === 'error' && !requests.data ? (
          <ErrorBlock
            error={requests.error}
            message={platformErrorMessage(requests.error)}
            onRetry={requests.reload}
          />
        ) : !requests.data ? (
          <LoadingBlock />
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
                        to={platformPaths.supportRequest(row.supportRequestId)}
                        className="font-semibold text-primary hover:underline"
                      >
                        {row.subject}
                      </Link>
                      <p className="text-caption text-fg-secondary">{row.category}</p>
                    </div>
                  ),
                },
                {
                  header: 'Hiệp hội',
                  hideOnMobile: true,
                  cell: (row) => (
                    <Link
                      to={platformPaths.tenant(row.tenantId)}
                      className="text-primary hover:underline"
                    >
                      Xem hiệp hội
                    </Link>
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
            <Pagination
              page={requests.data.page}
              totalPages={requests.data.totalPages}
              totalCount={requests.data.totalCount}
              disabled={requests.status === 'loading'}
              onPageChange={setPage}
            />
          </>
        )}
      </Panel>
    </div>
  );
}

type Transition = 'start' | 'resolve' | 'close';

const TRANSITIONS: Record<Transition, { label: string; success: string }> = {
  start: { label: 'Bắt đầu xử lý', success: 'Đã chuyển yêu cầu sang đang xử lý.' },
  resolve: { label: 'Đánh dấu đã giải quyết', success: 'Đã đánh dấu yêu cầu đã giải quyết.' },
  close: { label: 'Đóng yêu cầu', success: 'Đã đóng yêu cầu.' },
};

function transitionsFor(status: string): Transition[] {
  if (status === 'OPEN') return ['start', 'resolve'];
  if (status === 'IN_PROGRESS') return ['resolve'];
  if (status === 'RESOLVED') return ['close'];
  return [];
}

function toIso(local: string): string | null {
  if (!local) return null;
  const date = new Date(local);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

/** `/admin/support-requests/:id`: status transitions and support access grants (metadata). */
export function SupportDetailPage() {
  const { id = '' } = useParams();
  const loader = useCallback(
    (signal: AbortSignal) => platformApi.adminSupportRequest(id, signal),
    [id],
  );
  const request = useAsyncResource(loader);
  const action = useResourceAction(request.reload);
  const [granting, setGranting] = useState(false);
  const [grant, setGrant] = useState({ accountId: '', scopeCode: '', reason: '', expiresAt: '' });
  const [grantErrors, setGrantErrors] = useState<Record<string, string | undefined>>({});
  const [revoking, setRevoking] = useState<SupportAccessGrant | null>(null);

  const data = request.data;

  async function transition(next: Transition) {
    await action.execute((signal) => platformApi.supportTransition(id, next, signal), {
      success: TRANSITIONS[next].success,
      onSuccess: (value) => request.setData(() => value),
      reloadOnSuccess: false,
    });
  }

  async function createGrant() {
    const expiresAt = toIso(grant.expiresAt);
    const errors = {
      accountId: UUID.test(grant.accountId.trim()) ? undefined : 'Nhập mã tài khoản (UUID) hợp lệ.',
      scopeCode: grant.scopeCode ? undefined : 'Chọn phạm vi.',
      reason: grant.reason.trim() ? undefined : 'Vui lòng nhập lý do.',
      expiresAt:
        expiresAt && Date.parse(expiresAt) > Date.now()
          ? undefined
          : 'Chọn thời điểm hết hạn trong tương lai.',
    };
    setGrantErrors(errors);
    if (Object.values(errors).some(Boolean) || !expiresAt) return;
    const result = await action.execute(
      (signal) =>
        platformApi.grantSupportAccess(
          id,
          {
            grantedToAccountId: grant.accountId.trim(),
            scopeCode: grant.scopeCode,
            reason: grant.reason.trim(),
            expiresAt,
          },
          signal,
        ),
      { success: 'Đã ghi nhận quyền truy cập hỗ trợ.' },
    );
    if (result !== undefined) {
      setGranting(false);
      setGrant({ accountId: '', scopeCode: '', reason: '', expiresAt: '' });
    }
  }

  async function revoke() {
    if (!revoking) return;
    await action.execute(
      (signal) => platformApi.revokeSupportAccess(id, revoking.grantId, signal),
      {
        success: 'Đã thu hồi quyền truy cập hỗ trợ.',
      },
    );
    setRevoking(null);
  }

  if (request.status === 'error' && !data) {
    return (
      <div className="mx-auto w-full max-w-5xl">
        <Panel flush>
          <ErrorBlock
            error={request.error}
            message={platformErrorMessage(request.error, { notFound: 'Không tìm thấy yêu cầu.' })}
            onRetry={request.reload}
          />
        </Panel>
      </div>
    );
  }
  if (!data) {
    return (
      <div className="mx-auto w-full max-w-5xl">
        <Panel flush>
          <LoadingBlock />
        </Panel>
      </div>
    );
  }

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-6">
      <PageHeader
        title={data.subject}
        meta={<StatusBadge {...supportStatus(data.status)} />}
        breadcrumbs={[
          { label: 'Yêu cầu hỗ trợ', to: platformPaths.support },
          { label: data.subject },
        ]}
        actions={transitionsFor(data.status).map((item) => (
          <Button key={item} loading={action.pending} onClick={() => void transition(item)}>
            {TRANSITIONS[item].label}
          </Button>
        ))}
      />
      <ActionFeedbackAlert feedback={action.feedback} />
      <Panel title="Nội dung">
        <DetailList
          items={[
            { label: 'Phân loại', value: data.category },
            {
              label: 'Hiệp hội',
              value: (
                <Link
                  to={platformPaths.tenant(data.tenantId)}
                  className="text-primary hover:underline"
                >
                  Xem hiệp hội
                </Link>
              ),
            },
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
      <Panel
        title="Quyền truy cập hỗ trợ"
        description="Bản ghi phê duyệt truy cập phục vụ hỗ trợ. Hiện chưa có màn hình nào dùng bản ghi này để mở dữ liệu nội bộ của hiệp hội."
        actions={
          <Button variant="outline" onClick={() => setGranting(true)}>
            Cấp quyền
          </Button>
        }
        flush
      >
        {data.accessGrants.length === 0 ? (
          <p className="px-5 py-4 text-body text-fg-secondary">Chưa cấp quyền truy cập nào.</p>
        ) : (
          <DataTable<SupportAccessGrant>
            caption="Quyền truy cập hỗ trợ"
            rows={data.accessGrants}
            rowKey={(row) => row.grantId}
            columns={[
              {
                header: 'Phạm vi',
                cell: (row) => (
                  <div>
                    <p className="font-medium">{SCOPE_LABELS[row.scopeCode] ?? row.scopeCode}</p>
                    <p className="break-all font-mono text-caption text-fg-muted">
                      {row.grantedToAccountId}
                    </p>
                  </div>
                ),
              },
              { header: 'Lý do', hideOnMobile: true, cell: (row) => row.reason },
              {
                header: 'Hiệu lực',
                cell: (row) =>
                  row.revokedAt ? (
                    <StatusBadge label="Đã thu hồi" tone="neutral" />
                  ) : Date.parse(row.expiresAt) <= Date.now() ? (
                    <StatusBadge label="Hết hạn" tone="neutral" />
                  ) : (
                    <span className="text-caption">Đến {formatDateTime(row.expiresAt)}</span>
                  ),
              },
              {
                header: 'Thao tác',
                align: 'right',
                cell: (row) =>
                  !row.revokedAt && Date.parse(row.expiresAt) > Date.now() ? (
                    <Button variant="ghost" onClick={() => setRevoking(row)}>
                      Thu hồi
                    </Button>
                  ) : null,
              },
            ]}
          />
        )}
      </Panel>
      {granting ? (
        <ConfirmDialog
          open
          title="Cấp quyền truy cập hỗ trợ"
          confirmLabel="Cấp quyền"
          confirmVariant="primary"
          busy={action.pending}
          onCancel={() => setGranting(false)}
          onConfirm={() => void createGrant()}
        >
          <Alert tone="info">Hãy chỉ cấp phạm vi tối thiểu cần thiết và thời hạn ngắn.</Alert>
          <TextField
            label="Mã tài khoản được cấp (UUID)"
            name="grantAccount"
            required
            value={grant.accountId}
            onChange={(event) => setGrant({ ...grant, accountId: event.target.value })}
            error={grantErrors.accountId}
          />
          <SelectField
            label="Phạm vi"
            name="grantScope"
            required
            placeholder="Chọn…"
            options={SUPPORT_ACCESS_SCOPES.map((value) => ({
              value,
              label: SCOPE_LABELS[value] ?? value,
            }))}
            value={grant.scopeCode}
            onChange={(event) => setGrant({ ...grant, scopeCode: event.target.value })}
            error={grantErrors.scopeCode}
          />
          <TextField
            label="Hết hạn lúc"
            name="grantExpires"
            type="datetime-local"
            required
            value={grant.expiresAt}
            onChange={(event) => setGrant({ ...grant, expiresAt: event.target.value })}
            error={grantErrors.expiresAt}
          />
          <TextAreaField
            label="Lý do"
            name="grantReason"
            required
            rows={3}
            value={grant.reason}
            onChange={(event) => setGrant({ ...grant, reason: event.target.value })}
            error={grantErrors.reason}
          />
        </ConfirmDialog>
      ) : null}
      <ConfirmDialog
        open={revoking !== null}
        title="Thu hồi quyền truy cập hỗ trợ?"
        description={
          revoking
            ? `Phạm vi “${SCOPE_LABELS[revoking.scopeCode] ?? revoking.scopeCode}” sẽ hết hiệu lực ngay.`
            : undefined
        }
        confirmLabel="Thu hồi"
        busy={action.pending}
        onCancel={() => setRevoking(null)}
        onConfirm={() => void revoke()}
      />
    </div>
  );
}
