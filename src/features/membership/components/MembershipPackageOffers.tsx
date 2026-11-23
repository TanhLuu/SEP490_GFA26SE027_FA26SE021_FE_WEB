import { text, type Row } from '@/shared/types/records';
import { Alert, Button } from '@/shared/ui';
import { formatMoney } from '@/shared/utils/formatMoney';
import type { AllowanceField } from '../model/allowanceContracts';
import { PackageAllowancePreview } from './MembershipAllowanceUsage';
import { PackagePromotionNote } from './PackagePromotionNote';

/** Packages the business can buy (or change to), each with price, allowances and promotion. */
export function MembershipPackageOffers({
  available,
  fields,
  mode,
  paidTermOpen,
  loading,
  canChoose,
  onChoose,
}: {
  available: readonly Row[];
  fields: AllowanceField[];
  mode: 'purchase' | 'change' | 'renew';
  paidTermOpen: boolean;
  loading: boolean;
  canChoose: (offer: Row) => boolean;
  onChoose: (offer: Row) => void;
}) {
  return (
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
              <PackageAllowancePreview pkg={offer} fields={fields} />
            </details>
            <PackagePromotionNote pkg={offer} renewal={false} />
            <Button disabled={!canChoose(offer)} onClick={() => onChoose(offer)}>
              {mode === 'change' ? 'Đổi sang gói này' : 'Chọn gói này'}
            </Button>
          </div>
        ))}
        {!loading && available.length === 0 ? (
          <Alert>Chưa có gói phù hợp để đăng ký. Vui lòng liên hệ hiệp hội.</Alert>
        ) : null}
      </div>
    </>
  );
}
