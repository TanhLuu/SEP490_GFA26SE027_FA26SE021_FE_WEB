import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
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
} from '@/shared/ui';
import { formatDate, formatMoney } from '@/shared/utils/formatMoney';
import { TermPayment } from '../components/TermPayment';
import { SubscriptionRenewalDialog } from '../components/SubscriptionRenewalDialog';

type Dialog =
  | { kind: 'renew' | 'change-plan' }
  | { kind: 'cancel' | 'activate-now'; term: Subscription }
  | null;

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

function pendingHeading(term: Subscription): string {
  if (term.operation === 'RENEW') {
    return term.paymentVerified
      ? `Gia hạn đã thanh toán — áp dụng từ ${formatDate(term.startsAt)}`
      : 'Gia hạn gói hiện tại — chờ thanh toán';
  }
  if (term.operation === 'CHANGE_PLAN' && term.activatesImmediatelyOnPayment) {
    return term.paymentVerified ? 'Đổi gói ngay — đang cập nhật' : 'Đổi gói ngay — chờ thanh toán';
  }
  return term.paymentVerified
    ? 'Gói đã thanh toán — chờ áp dụng'
    : 'Yêu cầu mua gói — chờ thanh toán';
}

function SubscriptionWorkspace({
  tenantId,
  usageContent,
}: {
  tenantId: string;
  usageContent?: ReactNode;
}) {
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
  const [activationSyncUntil, setActivationSyncUntil] = useState(0);
  const paymentSettled = useCallback(() => {
    setActivationSyncUntil(Date.now() + 60_000);
    reloadAll();
  }, [reloadAll]);
  const action = useResourceAction(reloadAll);
  const [dialog, setDialog] = useState<Dialog>(null);
  const [target, setTarget] = useState('');
  const [fieldError, setFieldError] = useState<string | undefined>();
  const [warnings, setWarnings] = useState<QuotaChangeWarning[]>([]);

  const pendingTerm = history.data?.find((term) => term.status === 'PENDING_PAYMENT') ?? null;
  const syncActivation =
    pendingTerm?.activatesImmediatelyOnPayment === true && now < activationSyncUntil;
  useEffect(() => {
    if (!syncActivation) return;
    const timer = window.setInterval(reloadAll, 5000);
    return () => window.clearInterval(timer);
  }, [syncActivation, reloadAll]);
  const reference =
    (noCurrent ? null : current.data) ??
    history.data
      ?.filter(
        (term) =>
          term.paymentVerified &&
          term.status !== 'PENDING_PAYMENT' &&
          Date.parse(term.cancelledAt ?? term.endsAt) <= now,
      )
      .sort(
        (a, b) =>
          Date.parse(b.cancelledAt ?? b.endsAt) - Date.parse(a.cancelledAt ?? a.endsAt) ||
          Date.parse(b.startsAt) - Date.parse(a.startsAt),
      )[0] ??
    null;
  const historyReady = history.status === 'success';
  const currentEffective =
    current.status === 'success' &&
    current.data.tenantOperational &&
    current.data.status === 'ACTIVE' &&
    Date.parse(current.data.startsAt) <= now &&
    now < Date.parse(current.data.endsAt);
  const canCreate =
    canManage && historyReady && !pendingTerm && (current.status === 'success' || noCurrent);
  const canApplyPaidRenewal =
    canManage &&
    historyReady &&
    currentEffective &&
    pendingTerm?.operation === 'RENEW' &&
    pendingTerm.paymentVerified;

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
    setFieldError(undefined);
    setDialog(next);
  }

  async function confirm() {
    if (!dialog || !canManage) return;
    if (dialog.kind === 'activate-now') {
      const subscriptionId = dialog.term.subscriptionId;
      await action.execute(
        (signal) => platformApi.activateSubscriptionNow(tenantId, subscriptionId, signal),
        {
          success: 'Đã kích hoạt gói mới. Gói cũ đã kết thúc; khoản đã thanh toán được giữ nguyên.',
        },
      );
      setDialog(null);
      return;
    }
    if (dialog.kind === 'cancel') {
      const term = dialog.term;
      const latest =
        history.data?.find((item) => item.subscriptionId === term.subscriptionId) ?? term;
      if (latest.status !== 'PENDING_PAYMENT' || latest.paymentVerified) {
        setDialog(null);
        return;
      }
      await action.execute(
        (signal) => platformApi.cancelSubscription(tenantId, term.subscriptionId, signal),
        {
          success: 'Đã hủy yêu cầu mua gói chưa thanh toán.',
          errors: {
            conflict:
              'Chỉ hủy được yêu cầu chưa thanh toán. Dữ liệu đã được tải lại để kiểm tra trạng thái mới nhất.',
          },
        },
      );
      setDialog(null);
      return;
    }
    if (dialog.kind !== 'change-plan') return;
    if (!target) {
      setFieldError('Chọn phiên bản gói.');
      return;
    }
    if (!canCreate || !currentEffective) return;
    await action.execute(
      (signal) => platformApi.changeSubscription(tenantId, target, signal, true),
      {
        success:
          'Đã tạo yêu cầu đổi gói. Gói cũ vẫn hoạt động cho đến khi thanh toán gói mới được xác nhận.',
        onSuccess: (value) => setWarnings(value.warnings),
        errors: {
          conflict:
            'Không thể tạo kỳ mới: đã có kỳ đang chờ xử lý, hiệp hội chưa hoạt động hoặc phiên bản gói không hợp lệ. Dữ liệu đã được tải lại.',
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
        title="Gói đang sử dụng"
        actions={
          <>
            {canManage ? (
              <>
                <Button
                  variant="outline"
                  disabled={!canCreate || reference === null}
                  onClick={() => open({ kind: 'renew' })}
                >
                  Gia hạn gói hiện tại
                </Button>
                <Button
                  variant="outline"
                  disabled={(!canCreate || !currentEffective) && !canApplyPaidRenewal}
                  onClick={() =>
                    canApplyPaidRenewal && pendingTerm
                      ? open({ kind: 'activate-now', term: pendingTerm })
                      : open({ kind: 'change-plan' })
                  }
                >
                  Đổi gói ngay
                </Button>
              </>
            ) : null}
          </>
        }
      >
        {noCurrent ? (
          <Alert tone="warning" title="Không có kỳ đăng ký đang hiệu lực">
            {pendingTerm?.paymentVerified
              ? 'Thanh toán đã được xác nhận. Kỳ đăng ký đang chờ hệ thống kích hoạt theo thời gian đã đăng ký.'
              : 'Không gian làm việc của hiệp hội tạm khóa. Gia hạn hoặc thanh toán kỳ đang chờ để khôi phục.'}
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
        <div className="grid gap-3 sm:grid-cols-2">
          <p className="rounded-lg border border-border p-3 text-caption text-fg-secondary">
            <strong className="text-fg">Gia hạn gói hiện tại:</strong> mua thêm kỳ sử dụng nối tiếp.
            Gói và hạn mức của kỳ gia hạn chỉ áp dụng khi kỳ đó bắt đầu.
          </p>
          <p className="rounded-lg border border-border p-3 text-caption text-fg-secondary">
            <strong className="text-fg">Đổi gói ngay:</strong> gói và hạn mức mới tự động áp dụng
            ngay sau xác nhận thanh toán. Thời gian còn lại của gói cũ kết thúc, không hoàn tiền
            hoặc quy đổi.
          </p>
        </div>
        <p className="text-caption text-fg-muted">
          Gói không tự động gia hạn hoặc thu tiền. Kỳ gia hạn giữ ngày bắt đầu và kết thúc đã đăng
          ký. Thanh toán trễ không dời thời hạn sử dụng; kỳ chưa thanh toán sẽ được hủy sau 14 ngày
          khi hệ thống xác nhận chưa thu tiền.
        </p>
        {pendingTerm ? (
          <p className="text-caption text-fg-muted">
            {pendingTerm.activatesImmediatelyOnPayment
              ? pendingTerm.paymentVerified
                ? 'Thanh toán đổi gói đã được xác nhận. Hệ thống đang cập nhật gói và hạn mức mới; không cần bấm kích hoạt thêm.'
                : 'Đây là yêu cầu đổi gói ngay. Gói và hạn mức mới tự động áp dụng sau xác nhận thanh toán; trước đó bạn vẫn dùng gói hiện tại.'
              : pendingTerm.paymentVerified
                ? pendingTerm.operation === 'RENEW'
                  ? `Đã gia hạn đến ${formatDate(pendingTerm.endsAt)}. Gói và hạn mức của kỳ mới áp dụng từ ${formatDate(pendingTerm.startsAt)}; trước ngày đó vẫn dùng hạn mức hiện tại. Muốn dùng kỳ đã thanh toán ngay, chọn “Áp dụng gói đã thanh toán ngay” và xác nhận kết thúc sớm gói hiện tại. Không thu thêm tiền. Chưa tạo thêm kỳ gia hạn trong lúc chờ.`
                  : `Kỳ kế tiếp đã được thanh toán, bắt đầu từ ${formatDate(pendingTerm.startsAt)}. Chưa thể tạo thêm kỳ đăng ký trong lúc chờ hiệu lực.`
                : 'Đang có một kỳ chờ thanh toán; hãy thanh toán hoặc hủy kỳ đó trước khi tạo thay đổi khác.'}
          </p>
        ) : null}
      </Panel>

      {pendingTerm ? (
        <Panel
          title={pendingHeading(pendingTerm)}
          actions={
            canManage &&
            pendingTerm.paymentVerified &&
            (pendingTerm.operation === 'CHANGE_PLAN' || pendingTerm.operation === 'RENEW') &&
            !pendingTerm.activatesImmediatelyOnPayment ? (
              <Button onClick={() => open({ kind: 'activate-now', term: pendingTerm })}>
                Áp dụng gói đã thanh toán ngay
              </Button>
            ) : canManage && !pendingTerm.paymentVerified ? (
              <Button variant="outline" onClick={() => open({ kind: 'cancel', term: pendingTerm })}>
                Hủy yêu cầu
              </Button>
            ) : pendingTerm.paymentVerified && pendingTerm.activatesImmediatelyOnPayment ? (
              <Button variant="outline" onClick={paymentSettled}>
                Cập nhật trạng thái
              </Button>
            ) : null
          }
        >
          <TermSummary term={pendingTerm} />
          {canPay ? (
            <TermPayment
              key={pendingTerm.subscriptionId}
              tenantId={tenantId}
              subscriptionId={pendingTerm.subscriptionId}
              onSettled={paymentSettled}
            />
          ) : (
            <Alert>Quản trị hiệp hội thực hiện thanh toán kỳ đăng ký này.</Alert>
          )}
        </Panel>
      ) : null}

      <div key={`${current.data?.subscriptionId ?? 'none'}:${current.data?.updatedAt ?? ''}`}>
        {usageContent}
      </div>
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
                  cell: (row) => (
                    <StatusBadge
                      {...subscriptionStatus(row.status, row.paymentVerified, row.operation)}
                    />
                  ),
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

      {dialog?.kind === 'renew' ? (
        <SubscriptionRenewalDialog
          tenantId={tenantId}
          onCancel={() => setDialog(null)}
          onChangePlan={currentEffective ? () => open({ kind: 'change-plan' }) : undefined}
          onPurchased={(value) => {
            setWarnings(value.warnings);
            action.setFeedback({
              tone: 'success',
              message: 'Đã tạo kỳ gia hạn gói đang sử dụng, chờ xác nhận thanh toán.',
            });
            reloadAll();
            setDialog(null);
          }}
        />
      ) : null}
      <ConfirmDialog
        open={dialog?.kind === 'change-plan'}
        title="Đổi gói ngay sau thanh toán"
        description="Khi thanh toán thành công, gói hiện tại sẽ kết thúc ngay. Thời gian sử dụng còn lại không được hoàn tiền hoặc chuyển sang gói mới. Gói mới bắt đầu một chu kỳ đầy đủ khi hệ thống xác nhận thanh toán; thanh toán chưa thành công thì gói cũ vẫn hoạt động."
        confirmLabel="Xác nhận đổi gói ngay"
        confirmVariant="primary"
        busy={action.pending}
        onCancel={() => setDialog(null)}
        onConfirm={() => void confirm()}
      >
        {changeOptions.length === 0 ? (
          <Alert tone="info">Không có phiên bản gói phù hợp đang hiệu lực.</Alert>
        ) : (
          <SelectField
            label="Gói muốn chuyển sang"
            name="targetPlanVersion"
            required
            placeholder="Chọn…"
            options={changeOptions}
            value={target}
            onChange={(event) => setTarget(event.target.value)}
            error={fieldError}
          />
        )}
      </ConfirmDialog>
      <ConfirmDialog
        open={dialog?.kind === 'activate-now'}
        title="Áp dụng gói đã thanh toán ngay?"
        description="Bạn sẽ dùng đúng phiên bản gói đã thanh toán, không mua một gói khác. Gói hiện tại sẽ kết thúc ngay sau khi xác nhận. Thời gian sử dụng còn lại không được hoàn tiền hoặc chuyển sang gói mới. Gói và hạn mức của kỳ đã thanh toán áp dụng từ bây giờ, bắt đầu một chu kỳ đầy đủ; giữ nguyên hóa đơn và không thu thêm tiền."
        confirmLabel="Xác nhận áp dụng ngay"
        busy={action.pending}
        onCancel={() => setDialog(null)}
        onConfirm={() => void confirm()}
      />
      <ConfirmDialog
        open={dialog?.kind === 'cancel'}
        title="Hủy yêu cầu chưa thanh toán?"
        description="Yêu cầu mua gói chưa thanh toán sẽ bị hủy. Gói hiện tại tiếp tục theo thời hạn đã mua."
        confirmLabel="Xác nhận hủy"
        busy={action.pending}
        onCancel={() => setDialog(null)}
        onConfirm={() => void confirm()}
      />
    </>
  );
}

/** `/association/subscription`: Platform subscription terms of the tenant and their payment. */
export function SubscriptionPage({
  embedded = false,
  usageContent,
}: { embedded?: boolean; usageContent?: ReactNode } = {}) {
  const tenantId = useTenantId();
  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-6">
      {!embedded ? (
        <PageHeader
          title="Gói dịch vụ & thanh toán"
          description="Gia hạn để dùng tiếp sau khi hết kỳ; đổi gói để áp dụng gói và hạn mức mới ngay sau thanh toán."
        />
      ) : (
        <h2 className="text-h3 font-semibold text-fg">Gói nền tảng đang sử dụng</h2>
      )}
      {tenantId ? (
        <SubscriptionWorkspace tenantId={tenantId} usageContent={usageContent} />
      ) : (
        <Alert tone="warning">Không xác định được hiệp hội. Vui lòng đăng nhập lại.</Alert>
      )}
    </div>
  );
}
