import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router';
import { useAuth } from '@/core/auth';
import { tenantPaths } from '@/features/tenant';
import { useTenantPermission } from '@/features/tenant/model/useTenantPermission';
import { TermSummary } from '../components/TermSummary';
import { normalizeError } from '@/core/errors';
import { useTenantId } from '@/features/tenant';
import {
  ActionFeedbackAlert,
  billingPeriodLabel,
  platformApi,
  platformErrorMessage,
  subscriptionOperationLabel,
  subscriptionStatus,
  useResourceAction,
  type PlatformPlanListItem,
  type QuotaChangeWarning,
  type Subscription,
} from '@/features/platform';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import {
  Alert,
  Button,
  ConfirmDialog,
  DataTable,
  ErrorBlock,
  LoadingBlock,
  PageHeader,
  Pagination,
  Panel,
  SelectField,
  StatusBadge,
  TextAreaField,
} from '@/shared/ui';
import { formatDate, formatMoney } from '@/shared/utils/formatMoney';
import { TermPayment } from '../components/TermPayment';

type Dialog = { kind: 'renew' | 'change-plan' } | { kind: 'cancel'; term: Subscription } | null;

function versionOptions(
  plans: readonly PlatformPlanListItem[],
  filter: (planId: string, versionId: string) => boolean,
) {
  return plans.flatMap((plan) =>
    plan.versions
      .filter((version) => filter(plan.planId, version.planVersionId))
      .map((version) => ({
        value: version.planVersionId,
        label: `${plan.name} · v${version.versionNo} · ${formatMoney(version.priceAmount) ?? ''} / ${billingPeriodLabel(version.billingPeriod).toLowerCase()}`,
      })),
  );
}

function SubscriptionWorkspace({ tenantId }: { tenantId: string }) {
  const canManage = useTenantPermission('TENANT_SUBSCRIPTION_MANAGE');
  const { accessContext } = useAuth();
  const canPay = accessContext.status === 'resolved' && accessContext.role === 'ASSOCIATION_ADMIN';
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);
  const [page, setPage] = useState(1);
  const loadCurrent = useCallback(
    (signal: AbortSignal) => platformApi.currentSubscription(tenantId, signal),
    [tenantId],
  );
  const loadTerms = useCallback(
    (signal: AbortSignal) => platformApi.subscriptions(tenantId, { page, pageSize: 10 }, signal),
    [tenantId, page],
  );
  const current = useAsyncResource(loadCurrent);
  const terms = useAsyncResource(loadTerms);
  const plans = useAsyncResource(platformApi.listPlans);
  const noCurrent = current.status === 'error' && normalizeError(current.error).status === 404;
  const loadHistory = useCallback(
    (signal: AbortSignal) => platformApi.subscriptionHistory(tenantId, signal),
    [tenantId],
  );
  const history = useAsyncResource(loadHistory);
  const reloadHistory = history.reload;
  const reloadCurrent = current.reload;
  const reloadTerms = terms.reload;
  const reloadAll = useCallback(() => {
    reloadCurrent();
    reloadTerms();
    reloadHistory();
  }, [reloadCurrent, reloadTerms, reloadHistory]);
  const action = useResourceAction(reloadAll);
  const [dialog, setDialog] = useState<Dialog>(null);
  const [target, setTarget] = useState('');
  const [reason, setReason] = useState('');
  const [fieldError, setFieldError] = useState<string | undefined>();
  const [warnings, setWarnings] = useState<QuotaChangeWarning[]>([]);

  const pendingTerm = history.data?.find((term) => term.status === 'PENDING_PAYMENT') ?? null;
  const reference =
    (noCurrent ? null : current.data) ??
    history.data
      ?.filter((term) => term.status !== 'PENDING_PAYMENT' && Date.parse(term.endsAt) <= now)
      .sort((a, b) => Date.parse(b.endsAt) - Date.parse(a.endsAt))[0] ??
    null;
  const historyReady = history.status === 'success';
  const currentEffective =
    current.status === 'success' &&
    current.data.tenantOperational &&
    current.data.status === 'ACTIVE' &&
    Date.parse(current.data.startsAt) <= now &&
    now < Date.parse(current.data.endsAt);
  const canCreate =
    canManage &&
    historyReady &&
    !pendingTerm &&
    (current.status === 'success' || noCurrent) &&
    !(currentEffective && current.data?.cancelAtPeriodEnd);

  const renewOptions = useMemo(
    () =>
      reference && plans.data
        ? versionOptions(plans.data, (planId) => planId === reference.planVersion.planId)
        : [],
    [reference, plans.data],
  );
  const changeOptions = useMemo(
    () =>
      plans.data
        ? versionOptions(
            plans.data,
            (_planId, versionId) => versionId !== reference?.planVersion.planVersionId,
          )
        : [],
    [reference, plans.data],
  );

  function open(next: Dialog) {
    setTarget('');
    setReason('');
    setFieldError(undefined);
    setDialog(next);
  }

  async function confirm() {
    if (!dialog || !canManage) return;
    if (dialog.kind === 'cancel') {
      if (!reason.trim()) {
        setFieldError('Vui lòng nhập lý do.');
        return;
      }
      if (reason.trim().length > 2000) {
        setFieldError('Lý do tối đa 2000 ký tự.');
        return;
      }
      const term = dialog.term;
      await action.execute(
        (signal) =>
          platformApi.cancelSubscription(tenantId, term.subscriptionId, reason.trim(), signal),
        {
          success:
            term.status === 'PENDING_PAYMENT'
              ? 'Đã hủy kỳ đăng ký đang chờ thanh toán.'
              : 'Kỳ đăng ký sẽ kết thúc khi hết hạn.',
          errors: {
            conflict:
              'Không thể hủy ở trạng thái hiện tại (ví dụ cần hủy kỳ chờ thanh toán trước khi hủy kỳ hiện tại). Dữ liệu đã được tải lại.',
          },
        },
      );
      setDialog(null);
      return;
    }
    if (!target) {
      setFieldError('Chọn phiên bản gói.');
      return;
    }
    const kind = dialog.kind;
    if (!canCreate || (kind === 'change-plan' && !currentEffective)) return;
    await action.execute(
      (signal) => platformApi.changeSubscription(tenantId, kind, target, signal),
      {
        success:
          kind === 'renew'
            ? 'Đã tạo kỳ gia hạn chờ thanh toán.'
            : 'Đã tạo kỳ đổi gói chờ thanh toán.',
        onSuccess: (value) => setWarnings(value.warnings),
        errors: {
          conflict:
            'Không thể tạo kỳ mới: đã có kỳ chờ thanh toán, kỳ hiện tại đang chờ hủy, hiệp hội chưa hoạt động hoặc phiên bản gói không hợp lệ. Dữ liệu đã được tải lại.',
        },
      },
    );
    setDialog(null);
  }

  return (
    <>
      <ActionFeedbackAlert feedback={action.feedback} />
      {warnings.length > 0 ? (
        <Alert tone="warning" title="Lưu ý hạn mức của kỳ mới">
          <ul className="list-disc pl-5">
            {warnings.map((warning) => (
              <li key={warning.quotaId}>
                Mức đang dùng {warning.usageValue.toLocaleString('vi-VN')} vượt giới hạn mới{' '}
                {warning.targetLimit.toLocaleString('vi-VN')}.
              </li>
            ))}
          </ul>
        </Alert>
      ) : null}

      <Panel
        title="Kỳ đăng ký hiện tại"
        actions={
          <>
            {canManage ? (
              <>
                <Button
                  variant="outline"
                  disabled={!canCreate || reference === null}
                  onClick={() => open({ kind: 'renew' })}
                >
                  Gia hạn
                </Button>
                <Button
                  variant="outline"
                  disabled={!canCreate || !currentEffective}
                  onClick={() => open({ kind: 'change-plan' })}
                >
                  Đổi gói
                </Button>
              </>
            ) : null}
            {canManage && currentEffective && current.data && !current.data.cancelAtPeriodEnd ? (
              <Button
                variant="danger"
                disabled={!historyReady || pendingTerm !== null}
                onClick={() => open({ kind: 'cancel', term: current.data as Subscription })}
              >
                Hủy khi hết kỳ
              </Button>
            ) : null}
          </>
        }
      >
        {noCurrent ? (
          <Alert tone="warning" title="Không có kỳ đăng ký đang hiệu lực">
            Không gian làm việc của hiệp hội tạm khóa. Gia hạn hoặc thanh toán kỳ đang chờ để khôi
            phục.
          </Alert>
        ) : current.status === 'error' && !current.data ? (
          <ErrorBlock
            error={current.error}
            message={platformErrorMessage(current.error)}
            onRetry={current.reload}
          />
        ) : !current.data ? (
          <LoadingBlock rows={1} />
        ) : (
          <TermSummary term={current.data} />
        )}
        {history.status === 'error' ? (
          <ErrorBlock
            error={history.error}
            message={platformErrorMessage(history.error)}
            onRetry={history.reload}
          />
        ) : null}
        {pendingTerm ? (
          <p className="text-caption text-fg-muted">
            Đang có một kỳ chờ thanh toán; hãy thanh toán hoặc hủy kỳ đó trước khi tạo thay đổi
            khác.
          </p>
        ) : null}
      </Panel>

      {pendingTerm ? (
        <Panel
          title={`Kỳ chờ thanh toán: ${subscriptionOperationLabel(pendingTerm.operation).toLowerCase()}`}
          actions={
            canManage ? (
              <Button variant="outline" onClick={() => open({ kind: 'cancel', term: pendingTerm })}>
                Hủy kỳ này
              </Button>
            ) : null
          }
        >
          <TermSummary term={pendingTerm} />
          {canPay ? (
            <TermPayment
              tenantId={tenantId}
              subscriptionId={pendingTerm.subscriptionId}
              onSettled={reloadAll}
            />
          ) : (
            <Alert>Quản trị hiệp hội thực hiện thanh toán kỳ đăng ký này.</Alert>
          )}
        </Panel>
      ) : null}

      <Panel title="Lịch sử kỳ đăng ký" flush>
        {terms.status === 'error' && !terms.data ? (
          <ErrorBlock
            error={terms.error}
            message={platformErrorMessage(terms.error)}
            onRetry={terms.reload}
          />
        ) : !terms.data ? (
          <LoadingBlock rows={2} />
        ) : terms.data.items.length === 0 ? (
          <p className="px-5 py-4 text-body text-fg-secondary">Chưa có kỳ đăng ký.</p>
        ) : (
          <>
            <DataTable<Subscription>
              caption="Lịch sử kỳ đăng ký"
              rows={terms.data.items}
              rowKey={(row) => row.subscriptionId}
              columns={[
                {
                  header: 'Kỳ',
                  cell: (row) => (
                    <div>
                      <p className="font-medium">
                        <Link
                          className="text-primary hover:underline"
                          to={tenantPaths.subscriptionDetail(row.subscriptionId)}
                        >
                          {formatDate(row.startsAt)} – {formatDate(row.endsAt)}
                        </Link>
                      </p>
                      <p className="text-caption text-fg-secondary">
                        {subscriptionOperationLabel(row.operation)} · v{row.planVersion.versionNo}
                      </p>
                    </div>
                  ),
                },
                {
                  header: 'Giá',
                  hideOnMobile: true,
                  cell: (row) => formatMoney(row.planVersion.priceAmount),
                },
                {
                  header: 'Trạng thái',
                  cell: (row) => <StatusBadge {...subscriptionStatus(row.status)} />,
                },
              ]}
            />
            {terms.data.totalPages > 1 ? (
              <Pagination
                page={terms.data.page}
                totalPages={terms.data.totalPages}
                totalCount={terms.data.totalCount}
                onPageChange={setPage}
              />
            ) : null}
          </>
        )}
      </Panel>

      <ConfirmDialog
        open={dialog?.kind === 'renew' || dialog?.kind === 'change-plan'}
        title={dialog?.kind === 'renew' ? 'Gia hạn gói dịch vụ' : 'Đổi gói dịch vụ'}
        description={
          dialog?.kind === 'renew'
            ? 'Kỳ mới dùng phiên bản của cùng gói và bắt đầu khi kỳ hiện tại kết thúc; nếu đã hết hạn, kỳ mới bắt đầu tại thời điểm đăng ký. Quyền lợi chỉ có hiệu lực sau khi thanh toán được xác nhận.'
            : 'Kỳ mới theo phiên bản gói đã chọn và bắt đầu khi kỳ hiện tại kết thúc. Quyền lợi chỉ có hiệu lực sau khi thanh toán được xác nhận.'
        }
        confirmLabel={dialog?.kind === 'renew' ? 'Tạo kỳ gia hạn' : 'Tạo kỳ đổi gói'}
        confirmVariant="primary"
        busy={action.pending}
        onCancel={() => setDialog(null)}
        onConfirm={() => void confirm()}
      >
        {(dialog?.kind === 'renew' ? renewOptions : changeOptions).length === 0 ? (
          <Alert tone="info">Không có phiên bản gói phù hợp đang hiệu lực.</Alert>
        ) : (
          <SelectField
            label="Phiên bản gói"
            name="targetPlanVersion"
            required
            placeholder="Chọn…"
            options={dialog?.kind === 'renew' ? renewOptions : changeOptions}
            value={target}
            onChange={(event) => setTarget(event.target.value)}
            error={fieldError}
          />
        )}
      </ConfirmDialog>
      <ConfirmDialog
        open={dialog?.kind === 'cancel'}
        title={
          dialog?.kind === 'cancel' && dialog.term.status === 'PENDING_PAYMENT'
            ? 'Hủy kỳ chờ thanh toán?'
            : 'Hủy gói khi hết kỳ?'
        }
        description={
          dialog?.kind === 'cancel' && dialog.term.status === 'PENDING_PAYMENT'
            ? 'Kỳ chưa thanh toán sẽ bị hủy ngay.'
            : 'Kỳ hiện tại vẫn dùng được đến khi hết hạn và sẽ không gia hạn tự động.'
        }
        confirmLabel="Xác nhận hủy"
        busy={action.pending}
        onCancel={() => setDialog(null)}
        onConfirm={() => void confirm()}
      >
        <TextAreaField
          label="Lý do"
          name="cancelReason"
          required
          rows={3}
          maxLength={2000}
          value={reason}
          onChange={(event) => setReason(event.target.value)}
          error={fieldError}
        />
      </ConfirmDialog>
    </>
  );
}

/** `/association/subscription`: Platform subscription terms of the tenant and their payment. */
export function SubscriptionPage() {
  const tenantId = useTenantId();
  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-6">
      <PageHeader
        title="Gói dịch vụ & thanh toán"
        description="Kỳ đăng ký gói nền tảng của hiệp hội. Mỗi thay đổi tạo một kỳ mới chờ thanh toán."
      />
      {tenantId ? (
        <SubscriptionWorkspace tenantId={tenantId} />
      ) : (
        <Alert tone="warning">Không xác định được hiệp hội. Vui lòng đăng nhập lại.</Alert>
      )}
    </div>
  );
}
