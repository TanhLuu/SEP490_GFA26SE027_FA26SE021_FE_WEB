import { PendingPackagePurchase } from './PendingPackagePurchase';
import { usePaymentAutoRefresh } from '@/features/payment/model/usePaymentAutoRefresh';
import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { useWorkflowResource as useResource } from '../model/useWorkflowResource';
import { ownerPath } from '../model/membershipContracts';
import { row, rows, text, type Row } from '@/shared/types/records';
import { Alert, Button, FormDialog } from '@/shared/ui';
import { formatMoney, formatDate } from '@/shared/utils/formatMoney';
import { useCompanyStanding } from '@/features/company/model/useCompanyStanding';
import { RecordPanel, ResourceFeedback } from '@/shared/ui/RecordView';
import { PackageBenefitPreview } from './MembershipBenefitUsage';
import { PackagePromotionNote } from './PackagePromotionNote';
import { benefitApi, type BenefitDefinition, type BenefitLimit } from '../model/benefitContracts';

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
  const id = text(membership, 'membershipId');
  const base = `${ownerPath(companyId)}/memberships/${id}/package-subscriptions`;
  const offers = useResource<Row>(
    `${ownerPath(companyId)}/associations/${membership.tenantId}/membership-options`,
  );
  const purchases = useResource<Row[]>(base);
  const definitions = useResource<BenefitDefinition[]>(
    benefitApi + '/membership-benefit-definitions',
  );
  const [request, setRequest] = useState<{ packageVersionId: string; clientRequestId: string }>();
  const [result, setResult] = useState<string>();
  const [choosing, setChoosing] = useState(false);
  const [viewTime, setViewTime] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setViewTime(Date.now()), 30_000);
    return () => clearInterval(timer);
  }, []);
  const terms = rows(purchases.data ?? []);
  const pending = terms.find((item) => row(item.subscription).status === 'PENDING');
  const scheduled = terms.find((item) => {
    const term = row(item.subscription);
    return term.status === 'PAID' && Date.parse(text(term, 'startsAt')) > viewTime;
  });
  const canBuy =
    !suspended && ['PENDING_FEE', 'ACTIVE', 'EXPIRED'].includes(text(membership, 'status'));
  const paidTermOpen =
    membership.status === 'ACTIVE' &&
    typeof membership.endsAt === 'string' &&
    Date.parse(membership.endsAt) > viewTime;
  async function buy(packageVersionId: string) {
    if (!canBuy || pending || scheduled) return;
    const payload = request ?? { packageVersionId, clientRequestId: crypto.randomUUID() };
    setRequest(payload);
    const outcome = await purchases.mutate(base, payload);
    if (outcome.status === 'success') {
      setRequest(undefined);
      setResult(text(row(outcome.value), 'invoiceProvisioningStatus'));
      setChoosing(false);
      onChanged();
    }
  }
  usePaymentAutoRefresh(
    () => {
      purchases.reload();
      onChanged();
    },
    { enabled: !pending, busy: purchases.loading || purchases.busy || choosing },
  );
  const refresh = () => {
    purchases.reload();
    onChanged();
  };
  const available = rows(offers.data?.packages ?? []);
  const choices = (
    <>
      {paidTermOpen ? (
        <Alert>
          Gói tiếp theo bắt đầu khi kỳ đang dùng kết thúc. Thanh toán trước, không hoàn tiền hoặc
          quy đổi thời gian còn lại.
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
            {offer.description ? (
              <p className="text-body text-fg-secondary">{text(offer, 'description')}</p>
            ) : null}
            <PackageBenefitPreview
              limits={(offer.benefitLimits ?? []) as BenefitLimit[]}
              definitions={definitions.data ?? []}
            />
            <PackagePromotionNote
              pkg={offer}
              renewal={membership.packageId === offer.packageId && Boolean(membership.endsAt)}
            />
            <Button
              disabled={
                !canBuy ||
                !!scheduled ||
                !purchases.writable ||
                !offers.writable ||
                (!!request && request.packageVersionId !== offer.currentVersionId)
              }
              onClick={() => void buy(text(offer, 'currentVersionId'))}
            >
              {paidTermOpen ? 'Đặt gói cho kỳ tiếp theo' : 'Chọn gói và tạo hóa đơn'}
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
        pending
          ? 'Yêu cầu mua hoặc gia hạn'
          : checkout
            ? 'Chọn gói hội viên'
            : 'Mua hoặc gia hạn gói'
      }
    >
      <ResourceFeedback {...purchases} />
      {scheduled ? (
        <Alert tone="success">
          Đã thanh toán gói {text(row(scheduled.packageVersion), 'name')}. Gói bắt đầu từ{' '}
          {formatDate(text(row(scheduled.subscription), 'startsAt'))}. Quyền lợi hiện tại được giữ
          đến thời điểm đó; không cần mua thêm kỳ mới.
        </Alert>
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
          <p className="text-fg-secondary">
            {paidTermOpen
              ? `Bạn có thể trả trước để gia hạn hoặc chọn gói khác cho kỳ tiếp theo. Gói hiện tại giữ nguyên đến khi kỳ mới bắt đầu; không hoàn tiền hoặc quy đổi thời gian còn lại.`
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
                <Button
                  disabled={purchases.loading || purchases.busy || !!scheduled}
                  onClick={() => setChoosing(true)}
                >
                  {paidTermOpen ? 'Chọn gói cho kỳ tiếp theo' : 'Chọn gói hội viên'}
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
        open={choosing && !pending && !scheduled}
        title={paidTermOpen ? 'Chọn gói cho kỳ tiếp theo' : 'Chọn gói hội viên'}
        description={
          paidTermOpen
            ? 'Xem giá, ưu đãi và quyền lợi của gói cho kỳ tiếp theo.'
            : 'Xem gói và ưu đãi trước khi tạo hóa đơn.'
        }
        busy={purchases.busy}
        onClose={() => setChoosing(false)}
        size="xl"
      >
        <ResourceFeedback {...offers} />
        <ResourceFeedback {...purchases} />
        {choices}
      </FormDialog>
    </RecordPanel>
  );
}
