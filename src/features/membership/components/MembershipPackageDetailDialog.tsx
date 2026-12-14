import { text, type Row } from '@/shared/types/records';
import { Button, DetailList, FormDialog } from '@/shared/ui';
import { formatDate, formatMoney } from '@/shared/utils/formatMoney';
import type { AllowanceField } from '../model/allowanceContracts';
import { describeDiscount, type PackagePromotionOffer } from '../model/promotionContracts';

function PromotionFacts({ promotion }: { promotion: PackagePromotionOffer }) {
  return (
    <DetailList
      items={[
        { label: 'Tên chương trình', value: promotion.name },
        {
          label: 'Mức ưu đãi',
          value: describeDiscount(
            promotion.discountType,
            promotion.discountValue,
            promotion.maxDiscountAmount,
          ),
        },
        {
          label: 'Áp dụng cho mua mới',
          value: promotion.newPurchaseDiscount === null ? 'Không' : 'Có',
        },
        {
          label: 'Áp dụng khi gia hạn',
          value: promotion.renewalDiscount === null ? 'Không' : 'Có',
        },
        { label: 'Kết thúc', value: formatDate(promotion.endsAt) ?? '—' },
        {
          label: 'Lượt còn lại',
          value:
            promotion.remainingRedemptions === null
              ? 'Không giới hạn'
              : promotion.remainingRedemptions,
        },
      ]}
    />
  );
}

/** Price, allowances and the running promotion of one membership package (read only). */
export function MembershipPackageDetailDialog({
  pkg,
  fields,
  canEdit,
  onClose,
  onEdit,
}: {
  pkg: Row;
  fields: readonly AllowanceField[];
  canEdit: boolean;
  onClose: () => void;
  onEdit: () => void;
}) {
  return (
    <FormDialog
      open
      size="xl"
      title={`Chi tiết gói: ${text(pkg, 'name')}`}
      description="Thông tin giá, quyền lợi và chương trình ưu đãi đang áp dụng cho gói."
      onClose={onClose}
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>
            Đóng
          </Button>
          <Button disabled={!canEdit} onClick={onEdit}>
            Sửa gói
          </Button>
        </div>
      }
    >
      <div className="space-y-6">
        <DetailList
          items={[
            { label: 'Tên gói', value: text(pkg, 'name') },
            { label: 'Mã gói', value: text(pkg, 'code') },
            {
              label: 'Trạng thái',
              value: pkg.status === 'ACTIVE' ? 'Đang mở bán' : 'Tạm ngừng bán',
            },
            {
              label: 'Giá / chu kỳ',
              value: `${formatMoney(Number(pkg.price)) ?? '—'} đ / ${pkg.billingCycle === 'YEARLY' ? 'năm' : 'tháng'}`,
            },
            {
              label: 'Mô tả',
              value: text(pkg, 'description') || 'Chưa có mô tả',
              wide: true,
            },
          ]}
        />

        <section className="space-y-3">
          <h3 className="text-title text-fg">Hạn mức sử dụng</h3>
          <div className="grid gap-3 sm:grid-cols-2">
            {fields.map((field) => {
              const value = pkg[field.fieldName];
              const limit =
                value === 0
                  ? 'Không cho dùng'
                  : value == null
                    ? field.fieldName === 'aiQuestionsPerMonth'
                      ? 'Theo hạn mức gói hiệp hội'
                      : 'Không giới hạn'
                    : `${value} ${field.unit}`;
              // The association's platform plan caps every package: show what a member really gets.
              const effective = pkg.effectiveAiQuestionsPerMonth;
              const capped =
                field.fieldName === 'aiQuestionsPerMonth' &&
                typeof effective === 'number' &&
                effective !== value;
              return (
                <div key={field.fieldName} className="rounded-lg border border-border p-3">
                  <p className="text-caption text-fg-muted">{field.name}</p>
                  <p className="mt-1 text-body font-medium text-fg">
                    {capped ? `${effective} ${field.unit}` : limit}
                  </p>
                  {capped ? (
                    <p className="mt-1 text-caption text-fg-muted">
                      {value == null ? 'Gói không đặt riêng' : `Gói đặt ${value} ${field.unit}`};
                      hội viên nhận theo hạn mức gói nền tảng của hiệp hội.
                    </p>
                  ) : null}
                </div>
              );
            })}
          </div>
        </section>

        {pkg.promotion ? (
          <section className="space-y-2">
            <h3 className="text-title text-fg">Khuyến mãi đang áp dụng</h3>
            <PromotionFacts promotion={pkg.promotion as PackagePromotionOffer} />
          </section>
        ) : null}
      </div>
    </FormDialog>
  );
}
