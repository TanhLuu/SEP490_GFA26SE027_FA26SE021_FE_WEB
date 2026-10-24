import { Button, StatusBadge, Icon } from '@/shared/ui';
import { formatMoney, formatDate } from '@/shared/utils/formatMoney';
import { text, type Row } from '@/shared/types/records';
import { describeDiscount, type PackagePromotionOffer } from '../model/promotionContracts';
import type { AllowanceField } from '../model/packageAllowances';

export interface MembershipPackageCardProps {
  pkg: Row;
  definitions: AllowanceField[];
  writable: boolean;
  editable?: boolean;
  onEdit: (pkg: Row) => void;
  onToggleStatus: (pkg: Row, active: boolean) => void;
}

export function MembershipPackageCard({
  pkg,
  definitions,
  writable,
  editable = writable,
  onEdit,
  onToggleStatus,
}: MembershipPackageCardProps) {
  const active = pkg.status === 'ACTIVE';
  const name = text(pkg, 'name');
  const code = text(pkg, 'code');
  const description = pkg.description ? String(pkg.description) : null;
  const price = Number(pkg.price);
  const cycle = pkg.billingCycle === 'YEARLY' ? 'năm' : 'tháng';
  const cycleLabel = pkg.billingCycle === 'YEARLY' ? 'Theo năm' : 'Theo tháng';

  const promo = pkg.promotion as PackagePromotionOffer | null | undefined;
  const promoDiscount = promo ? (promo.newPurchaseDiscount ?? promo.renewalDiscount ?? null) : null;
  const promoPrice = promoDiscount && price > promoDiscount ? price - promoDiscount : null;

  return (
    <div
      className={`group flex flex-col justify-between rounded-2xl border bg-surface p-5 sm:p-6 shadow-card transition-all hover:shadow-lg ${
        active
          ? 'border-border hover:border-primary/40'
          : 'border-border/60 bg-surface/75 opacity-90'
      }`}
    >
      <div>
        {/* TOP META: STATUS & CODE */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <StatusBadge
              label={active ? 'Đang mở bán' : 'Tạm ngừng bán'}
              tone={active ? 'success' : 'neutral'}
            />
            {promo ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/10 px-2.5 py-0.5 text-caption font-semibold text-amber-700 dark:text-amber-400">
                <Icon name="sparkles" className="h-3.5 w-3.5 text-amber-600" />
                Ưu đãi
              </span>
            ) : null}
          </div>
          <span className="font-mono text-xs text-fg-muted bg-subtle px-2 py-0.5 rounded border border-border">
            {code}
          </span>
        </div>

        {/* PACKAGE TITLE & DESCRIPTION */}
        <div className="mt-4">
          <h3 className="text-h3 font-bold text-fg group-hover:text-primary transition-colors">
            {name}
          </h3>
          {description ? (
            <p className="mt-1.5 text-body text-fg-secondary line-clamp-2" title={description}>
              {description}
            </p>
          ) : (
            <p className="mt-1.5 text-caption text-fg-muted italic">Chưa có mô tả gói hội viên.</p>
          )}
        </div>

        {/* PRICING BLOCK */}
        <div className="mt-5 rounded-xl border border-border/80 bg-subtle/50 p-4">
          <div className="flex items-baseline justify-between gap-2">
            <div>
              {promoPrice !== null ? (
                <div>
                  <div className="text-body text-fg-muted line-through">{formatMoney(price)} đ</div>
                  <div className="flex items-baseline gap-1">
                    <span className="text-h2 font-extrabold text-primary">
                      {formatMoney(promoPrice)}
                    </span>
                    <span className="text-body font-medium text-fg-secondary">đ / {cycle}</span>
                  </div>
                </div>
              ) : (
                <div className="flex items-baseline gap-1">
                  <span className="text-h2 font-extrabold text-fg">{formatMoney(price)}</span>
                  <span className="text-body font-medium text-fg-secondary">đ / {cycle}</span>
                </div>
              )}
            </div>

            <span className="rounded-full bg-surface px-2.5 py-1 text-xs font-medium text-fg-secondary border border-border shadow-2xs">
              {cycleLabel}
            </span>
          </div>

          {/* PROMOTION HIGHLIGHT */}
          {promo ? (
            <div className="mt-3 border-t border-border/80 pt-2.5 text-caption text-fg-secondary">
              <div className="flex items-center gap-1 font-semibold text-fg">
                <span>{promo.name}</span>
                <span>·</span>
                <span className="text-success">
                  {describeDiscount(
                    promo.discountType,
                    promo.discountValue,
                    promo.maxDiscountAmount,
                  )}
                </span>
              </div>
              <div className="mt-0.5 text-fg-muted">
                Đến hết {formatDate(promo.endsAt)}
                {promo.remainingRedemptions !== null
                  ? ` · còn ${promo.remainingRedemptions} lượt`
                  : ''}
              </div>
            </div>
          ) : null}
        </div>

        <div className="mt-6">
          <h4 className="text-caption font-semibold text-fg-secondary">Quyền lợi & hạn mức</h4>
          <ul className="mt-3 space-y-2.5">
            {definitions.map((def) => {
              const limit = pkg[def.fieldName];
              return (
                <li
                  key={def.fieldName}
                  className="flex items-start justify-between gap-2 text-body"
                >
                  <span className="text-fg">{def.name}</span>
                  <span className="text-right text-caption font-semibold text-primary">
                    {limit === 0
                      ? 'Không có'
                      : limit == null
                        ? def.fieldName === 'aiQuestionsPerMonth'
                          ? 'Theo gói hiệp hội'
                          : 'Không giới hạn'
                        : `${Number(limit).toLocaleString('vi-VN')} ${def.unit}`}
                  </span>
                </li>
              );
            })}
          </ul>
        </div>
      </div>

      {/* FOOTER ACTIONS */}
      <div className="mt-6 border-t border-border/80 pt-4 flex flex-wrap items-center justify-between gap-2">
        <Button
          variant="outline"
          disabled={!editable}
          onClick={() => onEdit(pkg)}
          className="flex-1"
        >
          Sửa gói
        </Button>

        <Button
          variant={active ? 'ghost' : 'outline'}
          disabled={!writable}
          onClick={() => onToggleStatus(pkg, active)}
          className={
            active
              ? 'text-danger hover:bg-danger/10 hover:text-danger'
              : 'text-success hover:bg-success/10'
          }
        >
          {active ? 'Ngừng bán' : 'Mở bán lại'}
        </Button>
      </div>
    </div>
  );
}
