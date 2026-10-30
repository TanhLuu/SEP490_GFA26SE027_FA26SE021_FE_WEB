import { PendingPackagePurchase } from './PendingPackagePurchase';
import { usePaymentAutoRefresh } from '@/features/payment/model/usePaymentAutoRefresh';
import { useEffect, useRef, useState } from 'react';
import { useAuth } from '@/core/auth';
import {
  createdMembershipCheckout,
  membershipCheckout,
  membershipCheckoutError,
} from '@/features/payment/model/membershipCheckout';
import { Link } from 'react-router';
import { useWorkflowResource as useResource } from '../model/useWorkflowResource';
import { ownerPath } from '../model/membershipContracts';
import { row, rows, text, type Row } from '@/shared/types/records';
import { Alert, Button, ConfirmDialog, FormDialog, Icon } from '@/shared/ui';
import { formatMoney, formatDate } from '@/shared/utils/formatMoney';
import { useCompanyStanding } from '@/features/company/model/useCompanyStanding';
import { RecordPanel, ResourceFeedback } from '@/shared/ui/RecordView';
import { PackageAllowancePreview } from './MembershipAllowanceUsage';
import { PackagePromotionNote } from './PackagePromotionNote';
import { packagePayableAmount } from '../model/packagePrice';
import { allowanceApi, type AllowanceField } from '../model/allowanceContracts';
import { MembershipRenewalDialog } from './MembershipRenewalDialog';
import { normalizeError } from '@/core/errors';
import { MembershipSectionHeading } from './MembershipSectionHeading';

export function MembershipPackagePanel({
  companyId,
  membership,
  onChanged,
  checkout = false,
}: {
  companyId: string;
  membership: Row;
  onChanged: () => void;
  checkout?: boolean;
}) {
  const { suspended } = useCompanyStanding();
  const { account } = useAuth();
  const acting = useRef(false);
  const [opening, setOpening] = useState(false);
  const [checkoutFailure, setCheckoutFailure] = useState<string>();
  const id = text(membership, 'membershipId');
  const base = `${ownerPath(companyId)}/memberships/${id}/package-subscriptions`;
  const offers = useResource<Row>(
    `${ownerPath(companyId)}/associations/${membership.tenantId}/membership-options`,
  );
  const purchases = useResource<Row[]>(base);
  const fields = useResource<AllowanceField[]>(allowanceApi + '/membership-allowance-fields');
  const [request, setRequest] = useState<{
    packageVersionId: string;
    clientRequestId: string;
    mode: string;
    expectedSubscriptionId?: string;
  }>();
  const [result, setResult] = useState<string>();
  const [warnings, setWarnings] = useState<Row[]>([]);
  const [choosing, setChoosing] = useState(false);
  const [mode, setMode] = useState<'purchase' | 'change' | 'renew'>('purchase');
  const [selected, setSelected] = useState<Row>();
  const [applying, setApplying] = useState(false);
  const [viewTime, setViewTime] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setViewTime(Date.now()), 30_000);
    return () => clearInterval(timer);
  }, []);
  const terms = rows(purchases.data ?? []);
  const unresolvedRequest =
    request &&
    !terms.some((item) => row(item.subscription).clientRequestId === request.clientRequestId)
      ? request
      : undefined;
  const pending = terms.find((item) => row(item.subscription).status === 'PENDING');
  const future = terms
    .filter((item) => {
      const term = row(item.subscription);
      return (
        term.status === 'PAID' && !term.replacedAt && Date.parse(text(term, 'startsAt')) > viewTime
      );
    })
    .sort(
      (a, b) =>
        Date.parse(text(row(a.subscription), 'startsAt')) -
        Date.parse(text(row(b.subscription), 'startsAt')),
    );
  const scheduled = future[0];
  const current = terms.find((item) => {
    const term = row(item.subscription);
    return (
      term.status === 'PAID' &&
      !term.replacedAt &&
      Date.parse(text(term, 'startsAt')) <= viewTime &&
      Date.parse(text(term, 'endsAt')) > viewTime
    );
  });
  const canBuy =
    !suspended && ['PENDING_FEE', 'ACTIVE', 'EXPIRED'].includes(text(membership, 'status'));
  const paidTermOpen = membership.status === 'ACTIVE' && !!current;
  async function buy(
    packageVersionId: string,
    expectedSubscriptionId?: string,
    expectedAmount?: number,
  ) {
    if (acting.current || !canBuy || pending || scheduled) return;
    if (
      unresolvedRequest &&
      (unresolvedRequest.packageVersionId !== packageVersionId || unresolvedRequest.mode !== mode)
    )
      return;
    const payload = unresolvedRequest ?? {
      packageVersionId,
      clientRequestId: crypto.randomUUID(),
      mode,
      expectedSubscriptionId,
    };
    setRequest(payload);
    const endpoint =
      mode === 'change' ? `${base}/change-plan` : mode === 'renew' ? `${base}/renew` : base;
    const body =
      mode === 'renew'
        ? {
            expectedPackageVersionId: payload.packageVersionId,
            expectedSubscriptionId: payload.expectedSubscriptionId,
            clientRequestId: payload.clientRequestId,
          }
        : {
            packageVersionId: payload.packageVersionId,
            clientRequestId: payload.clientRequestId,
            ...(mode === 'change' ? { acceptRemainingTimeLoss: true } : {}),
          };
    acting.current = true;
    setOpening(true);
    setCheckoutFailure(undefined);
    try {
      const outcome = await purchases.mutate(endpoint, body);
      if (outcome.status === 'success') {
        setRequest(undefined);
        setResult(text(row(outcome.value), 'invoiceProvisioningStatus'));
        setWarnings(rows(row(outcome.value).warnings ?? []));
        setChoosing(false);
        setSelected(undefined);
        const checkoutRequest = createdMembershipCheckout(outcome.value, expectedAmount);
        if (checkoutRequest) {
          try {
            const url = await membershipCheckout(account?.id ?? '', companyId, id, checkoutRequest);
            if (url) {
              window.location.assign(url);
              return;
            }
          } catch (error) {
            setCheckoutFailure(membershipCheckoutError(error));
          }
        }
        onChanged();
      } else if (outcome.status === 'error') {
        const failure = normalizeError(outcome.error);
        if (failure.status && failure.status >= 400 && failure.status < 500) {
          setRequest(undefined);
          setSelected(undefined);
          setChoosing(false);
        }
      }
    } finally {
      acting.current = false;
      setOpening(false);
    }
  }
  usePaymentAutoRefresh(
    () => {
      purchases.reload();
      onChanged();
    },
    { enabled: !pending, busy: purchases.loading || purchases.busy || choosing || opening },
  );
  const refresh = () => {
    purchases.reload();
    onChanged();
  };
  async function activate() {
    if (!scheduled || !paidTermOpen || !canBuy || pending) return;
    const outcome = await purchases.mutate(
      `${base}/${text(row(scheduled.subscription), 'subscriptionId')}/activate-now`,
      { acceptRemainingTimeLoss: true },
    );
    if (outcome.status === 'success') {
      setApplying(false);
      onChanged();
    }
  }
  const available = rows(offers.data?.packages ?? []).filter(
    (offer) =>
      mode !== 'change' || offer.currentVersionId !== row(current?.subscription).packageVersionId,
  );
  const choices = (
    <>
      {paidTermOpen ? (
        <Alert>
          Đổi gói áp dụng ngay sau xác nhận thanh toán. Gói cũ kết thúc sớm; thời gian còn lại không
          hoàn tiền hoặc quy đổi.
        </Alert>
      ) : null}
      <div className="grid gap-4 md:grid-cols-2">
        {available.map((offer) => (
          <div
            key={text(offer, 'packageId')}
            className="flex flex-col gap-4 rounded-xl border border-border bg-surface p-5"
          >
            <h3 className="font-semibold">{text(offer, 'name')}</h3>
            <p className="text-h2 font-bold text-primary">
              {formatMoney(Number(offer.price))} đ{' '}
              <span className="text-body font-normal text-fg-secondary">
                / {offer.billingCycle === 'YEARLY' ? 'năm' : 'tháng'}
              </span>
            </p>
            <details>
              <summary className="cursor-pointer">Xem quyền lợi</summary>
              <PackageAllowancePreview pkg={offer} fields={fields.data ?? []} />
            </details>
            <PackagePromotionNote pkg={offer} renewal={false} />
            <Button
              disabled={
                opening ||
                !canBuy ||
                !!scheduled ||
                !purchases.writable ||
                !offers.writable ||
                (!!unresolvedRequest &&
                  unresolvedRequest.packageVersionId !== offer.currentVersionId)
              }
              onClick={() => setSelected(offer)}
            >
              {mode === 'change' ? 'Đổi sang gói này' : 'Chọn gói này'}
            </Button>
          </div>
        ))}
        {!offers.loading && available.length === 0 ? (
          <Alert>Chưa có gói phù hợp để đăng ký. Vui lòng liên hệ hiệp hội.</Alert>
        ) : null}
      </div>
    </>
  );
  return (
    <RecordPanel
      title={
        <MembershipSectionHeading icon="sparkles">
          {pending
            ? 'Yêu cầu mua hoặc gia hạn'
            : checkout
              ? 'Chọn gói hội viên'
              : 'Mua hoặc gia hạn gói'}
        </MembershipSectionHeading>
      }
    >
      <ResourceFeedback {...purchases} />
      {opening ? <Alert>Đang chuẩn bị và mở PayOS…</Alert> : null}
      {checkoutFailure ? (
        <Alert tone="warning">
          {checkoutFailure}{' '}
          <Link className="underline" to={`/business/payments/membership/${id}`}>
            Xem khoản thanh toán
          </Link>
        </Alert>
      ) : null}
      {unresolvedRequest && !purchases.busy ? (
        <Alert tone="warning">
          Kết quả yêu cầu trước chưa được xác minh. Tải lại hoặc tiếp tục đúng yêu cầu đó để tránh
          tạo trùng.
          <Button
            onClick={() => {
              setMode(unresolvedRequest.mode as 'purchase' | 'renew' | 'change');
              setChoosing(true);
            }}
          >
            Tiếp tục yêu cầu
          </Button>
        </Alert>
      ) : null}
      {warnings.length > 0 ? (
        <Alert tone="warning">
          {warnings
            .map((w) => `${text(w, 'name')}: đã dùng ${w.used}, hạn mức gói mới ${w.targetLimit}`)
            .join('; ')}
          . Lượt đã dùng được giữ nguyên khi đổi gói.
        </Alert>
      ) : null}
      <p className="mb-4 text-caption text-fg-secondary">Yêu cầu mới có hạn thanh toán 1 ngày.</p>
      {current ? (
        <p className="mb-4">
          Kỳ đang dùng: {formatDate(text(row(current.subscription), 'startsAt'))} –{' '}
          {formatDate(text(row(current.subscription), 'endsAt'))}
        </p>
      ) : null}
      {scheduled ? (
        <Alert tone="success">
          Đã thanh toán gói {text(row(scheduled.packageVersion), 'name')}. Gói bắt đầu từ{' '}
          {formatDate(text(row(scheduled.subscription), 'startsAt'))}. Quyền lợi hiện tại được giữ
          đến thời điểm đó; không cần mua thêm kỳ mới.
        </Alert>
      ) : null}
      {future.slice(1).map((item) => (
        <Alert key={text(row(item.subscription), 'subscriptionId')} tone="success">
          Kỳ trả trước tiếp theo: {text(row(item.packageVersion), 'name')} ·{' '}
          {formatDate(text(row(item.subscription), 'startsAt'))} –{' '}
          {formatDate(text(row(item.subscription), 'endsAt'))}
        </Alert>
      ))}
      {scheduled && paidTermOpen ? (
        <Button
          disabled={!canBuy || !purchases.writable || !!pending}
          onClick={() => setApplying(true)}
        >
          Áp dụng gói đã thanh toán ngay
        </Button>
      ) : null}
      {pending ? (
        <PendingPackagePurchase
          key={text(row(pending.subscription), 'subscriptionId')}
          companyId={companyId}
          membershipId={id}
          item={pending}
          writable={purchases.writable}
          canPay={canBuy}
          onChanged={refresh}
        />
      ) : (
        <>
          <p className="biz-renewal-note text-fg-secondary">
            {paidTermOpen
              ? `Gia hạn để dùng tiếp sau khi hết kỳ; đổi gói để áp dụng gói và hạn mức mới ngay sau thanh toán.`
              : 'Chọn gói phù hợp, xem ưu đãi rồi xác nhận tạo yêu cầu thanh toán.'}
          </p>
          {canBuy ? (
            checkout ? (
              <div className="mt-4">
                <ResourceFeedback {...offers} />
                {choices}
              </div>
            ) : (
              <div className="mt-4">
                {membership.packageId ? (
                  <Button
                    disabled={
                      purchases.loading || purchases.busy || !!scheduled || !!unresolvedRequest
                    }
                    onClick={() => {
                      setMode('renew');
                      setChoosing(true);
                    }}
                  >
                    Gia hạn gói đang sử dụng
                  </Button>
                ) : null}
                <Button
                  className="biz-renewal-button"
                  disabled={
                    purchases.loading || purchases.busy || !!scheduled || !!unresolvedRequest
                  }
                  onClick={() => {
                    setMode(paidTermOpen ? 'change' : 'purchase');
                    setChoosing(true);
                  }}
                >
                  <Icon name="refresh" className="h-4 w-4" />
                  {paidTermOpen ? 'Đổi gói ngay' : 'Chọn gói hội viên'}
                  <Icon name="arrowRight" className="h-4 w-4" />
                </Button>
              </div>
            )
          ) : (
            <Alert>
              {suspended
                ? 'Doanh nghiệp đang bị đình chỉ nên chưa thể mua gói.'
                : 'Trạng thái hội viên chưa cho phép mua gói. Vui lòng liên hệ hiệp hội.'}
            </Alert>
          )}
        </>
      )}
      {pending && result && result !== 'PROVISIONED' ? (
        <Alert tone="warning">Chưa tạo được hóa đơn. Dùng nút thử lại tại yêu cầu đã tạo.</Alert>
      ) : null}
      {!checkout ? (
        <p className="mt-4 text-caption text-fg-secondary">
          Đơn đã hủy và các lần thanh toán trước nằm trong{' '}
          <Link className="text-primary underline" to="/business/payments">
            Lịch sử giao dịch
          </Link>
          .
        </p>
      ) : null}
      <FormDialog
        open={choosing && mode !== 'renew' && !pending && !scheduled && !selected}
        title={paidTermOpen ? 'Chọn gói thay thế' : 'Chọn gói hội viên'}
        description={
          paidTermOpen
            ? 'Xem giá, ưu đãi và quyền lợi của gói thay thế.'
            : 'Xem gói và ưu đãi trước khi tạo hóa đơn.'
        }
        busy={purchases.busy || opening}
        onClose={() => {
          setChoosing(false);
        }}
        size="xl"
      >
        <ResourceFeedback {...offers} />
        <ResourceFeedback {...purchases} />
        {choices}
      </FormDialog>
      {choosing && mode === 'renew' ? (
        <MembershipRenewalDialog
          base={base}
          busy={purchases.busy || opening}
          packages={rows(offers.data?.packages ?? [])}
          fields={fields.data ?? []}
          onClose={() => {
            setChoosing(false);
          }}
          onConfirm={(quote) =>
            void buy(
              text(row(quote.renewalConfiguration), 'packageVersionId'),
              text(quote, 'subscriptionId'),
              packagePayableAmount(
                rows(offers.data?.packages ?? []).find(
                  (offer) =>
                    offer.currentVersionId === row(quote.renewalConfiguration).packageVersionId,
                ) ?? row(quote.renewalConfiguration),
                true,
              ),
            )
          }
        />
      ) : null}
      <ConfirmDialog
        open={!!selected}
        title={mode === 'change' ? 'Đổi gói ngay sau thanh toán?' : 'Xác nhận mua gói'}
        confirmLabel="Xác nhận và thanh toán"
        busy={purchases.busy || opening}
        description={
          mode === 'change'
            ? 'Khi thanh toán được xác nhận, gói cũ kết thúc ngay; thời gian còn lại không hoàn tiền hoặc quy đổi. Gói mới bắt đầu một chu kỳ đầy đủ từ lúc đó. Trước khi thanh toán thành công, gói cũ vẫn hoạt động.'
            : 'Tạo hóa đơn có hạn thanh toán 1 ngày. Gói chỉ có hiệu lực sau khi thanh toán được xác nhận.'
        }
        onCancel={() => {
          setSelected(undefined);
        }}
        onConfirm={() =>
          selected &&
          void buy(
            text(selected, 'currentVersionId'),
            undefined,
            packagePayableAmount(selected, false),
          )
        }
      >
        {selected ? (
          <>
            <p className="font-semibold">
              {text(selected, 'name')} · {formatMoney(Number(selected.price))} đ /{' '}
              {selected.billingCycle === 'YEARLY' ? 'năm' : 'tháng'}
            </p>
            <PackagePromotionNote pkg={selected} renewal={false} />
            <p className="font-semibold">
              Cần thanh toán: {formatMoney(packagePayableAmount(selected, false))} đ
            </p>
          </>
        ) : null}
        <ResourceFeedback {...purchases} />
      </ConfirmDialog>
      <ConfirmDialog
        open={applying}
        title="Áp dụng gói đã thanh toán ngay?"
        confirmLabel="Xác nhận áp dụng ngay"
        busy={purchases.busy}
        description="Gói cũ kết thúc ngay, thời gian còn lại không hoàn tiền hoặc quy đổi. Kỳ đã trả tiền bắt đầu một chu kỳ đầy đủ từ bây giờ; giữ nguyên hóa đơn, không thu thêm tiền. Các kỳ trả trước phía sau được xếp nối tiếp, giữ đủ thời lượng."
        onCancel={() => setApplying(false)}
        onConfirm={() => void activate()}
      >
        <ResourceFeedback {...purchases} />
      </ConfirmDialog>
    </RecordPanel>
  );
}
