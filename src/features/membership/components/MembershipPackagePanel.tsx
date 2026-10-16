import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { useWorkflowResource as useResource } from '../model/useWorkflowResource';
import { ownerPath } from '../model/membershipContracts';
import { row, rows, text, type Row } from '@/shared/types/records';
import { Alert, Button } from '@/shared/ui';
import { RecordPanel, RecordFacts, ResourceFeedback } from '@/shared/ui/RecordView';
import { PackageBenefitPreview } from './MembershipBenefitUsage';
import { PackagePromotionNote, PurchaseDiscountNote } from './PackagePromotionNote';
import { benefitApi, type BenefitDefinition, type BenefitLimit } from '../model/benefitContracts';

export function MembershipPackagePanel({
  companyId,
  membership,
  onChanged,
}: {
  companyId: string;
  membership: Row;
  onChanged: () => void;
}) {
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
  const [viewTime, setViewTime] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setViewTime(Date.now()), 30_000);
    return () => clearInterval(timer);
  }, []);
  const terms = rows(purchases.data ?? []);
  const pending = terms.find((item) => row(item.subscription).status === 'PENDING');
  const canBuy = ['PENDING_FEE', 'ACTIVE', 'EXPIRED'].includes(text(membership, 'status'));
  const paidTermOpen =
    membership.status === 'ACTIVE' &&
    typeof membership.endsAt === 'string' &&
    Date.parse(membership.endsAt) > viewTime;
  async function buy(packageVersionId: string) {
    const payload = request ?? { packageVersionId, clientRequestId: crypto.randomUUID() };
    setRequest(payload);
    const outcome = await purchases.mutate(base, payload);
    if (outcome.status === 'success') {
      setRequest(undefined);
      setResult(text(row(outcome.value), 'invoiceProvisioningStatus'));
      onChanged();
    }
  }
  return (
    <RecordPanel title="Gói hội viên">
      <p>
        Chọn gói sau khi hồ sơ được duyệt. Gia hạn tạo kỳ mới; kỳ đã thanh toán giữ nguyên quyền
        lợi.
      </p>
      <ResourceFeedback {...offers} />
      <ResourceFeedback {...purchases} />
      {result && result !== 'PROVISIONED' ? (
        <Alert tone="warning">Chưa tạo được hóa đơn. Dùng nút thử lại tại yêu cầu đã tạo.</Alert>
      ) : null}
      {!offers.loading && rows(offers.data?.packages ?? []).length === 0 ? (
        <Alert>Hiệp hội chưa mở bán gói hội viên.</Alert>
      ) : null}
      {canBuy && !pending
        ? rows(offers.data?.packages ?? []).map((offer) => (
            <div key={text(offer, 'packageId')} className="my-4 border-t border-border pt-4">
              <h3 className="font-semibold">{text(offer, 'name')}</h3>
              <RecordFacts
                value={offer}
                fields={{
                  description: 'Mô tả',
                  price: 'Giá mỗi kỳ',
                  billingCycle: 'Chu kỳ',
                }}
              />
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
                  !purchases.writable ||
                  !offers.writable ||
                  (paidTermOpen && membership.packageId !== offer.packageId) ||
                  (!!request && request.packageVersionId !== offer.currentVersionId)
                }
                onClick={() => void buy(text(offer, 'currentVersionId'))}
              >
                {paidTermOpen && membership.packageId !== offer.packageId
                  ? 'Đổi gói sau khi hết kỳ hiện tại'
                  : paidTermOpen
                    ? 'Gia hạn gói'
                    : 'Chọn gói và tạo hóa đơn'}
              </Button>
            </div>
          ))
        : null}
      {terms.map((item) => {
        const term = row(item.subscription);
        const offer = row(item.packageVersion);
        return (
          <div key={text(term, 'subscriptionId')} className="my-4 border-t border-border pt-4">
            <h3 className="font-semibold">
              {text(offer, 'name')} · Phiên bản {text(offer, 'version')}
            </h3>
            <RecordFacts
              value={offer}
              fields={{ description: 'Mô tả', price: 'Giá đã chọn', billingCycle: 'Chu kỳ' }}
            />
            <PurchaseDiscountNote term={term} price={Number(offer.price)} />
            <RecordFacts
              value={term}
              fields={{
                status: 'Thanh toán',
                startsAt: 'Bắt đầu kỳ',
                endsAt: 'Hết hạn kỳ',
                dueAt: 'Hạn thanh toán',
              }}
            />
            <PackageBenefitPreview
              limits={(offer.benefitLimits ?? []) as BenefitLimit[]}
              definitions={definitions.data ?? []}
            />
            {term.status === 'PENDING' && term.billingInvoiceId ? (
              <Link className="text-primary underline" to={`/business/payments/membership/${id}`}>
                Thanh toán gói
              </Link>
            ) : null}
            {term.status === 'PENDING' && !term.billingInvoiceId ? (
              <Button
                disabled={!purchases.writable}
                onClick={async () => {
                  const outcome = await purchases.mutate(
                    `${base}/${term.subscriptionId}/billing-invoice/retry`,
                    {},
                  );
                  if (outcome.status === 'success') {
                    setResult(text(row(outcome.value), 'invoiceProvisioningStatus'));
                    onChanged();
                  }
                }}
              >
                Thử tạo lại hóa đơn
              </Button>
            ) : null}
          </div>
        );
      })}
    </RecordPanel>
  );
}
