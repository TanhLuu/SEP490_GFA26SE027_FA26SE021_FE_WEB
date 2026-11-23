import { Button, StatusBadge, type StatusTone } from '@/shared/ui';
import { formatMoney } from '@/shared/utils/formatMoney';
import type { SupplyPlanView, TradeCondition } from '../model/contracts';
import { recommendationCardId } from '../model/supplyPlan';

const TIME: Record<TradeCondition['status'], { label: string; tone: StatusTone }> = {
  MET: { label: 'Kịp thời gian', tone: 'success' },
  NOT_MET: { label: 'Không kịp', tone: 'warning' },
  UNKNOWN: { label: 'Chưa rõ thời gian', tone: 'neutral' },
};
const AMOUNT: Record<TradeCondition['status'], { label: string; tone: StatusTone }> = {
  MET: { label: 'Trong ngân sách', tone: 'success' },
  NOT_MET: { label: 'Vượt ngân sách', tone: 'warning' },
  UNKNOWN: { label: 'Chưa so được với ngân sách', tone: 'neutral' },
};

const number = (value: number) => value.toLocaleString('vi-VN', { maximumFractionDigits: 3 });
const money = (value: number | null | undefined) =>
  value == null ? '—' : `${formatMoney(value)} đ`;

/**
 * Advisory sourcing (BUY) or distribution (SELL) plan over the most relevant suggestions. Shown
 * above the list; the owner still contacts each partner from its own card and decides.
 */
export function SupplyPlan({ plan }: { plan?: SupplyPlanView | null }) {
  if (!plan || (plan.status === 'NOT_APPLICABLE' && plan.reason !== 'LOT_PRICE')) return null;
  const buying = plan.mode === 'BUYER_SOURCING';
  const unit = plan.unitName ?? '';
  const title = buying ? 'Phương án gom nguồn cung' : 'Phương án phân phối lô hàng';
  if (plan.status === 'NOT_APPLICABLE')
    return (
      <section className="rounded-xl border border-border bg-page/50 p-4" aria-label={title}>
        <p className="text-body text-fg-secondary">{plan.notes[0]}</p>
      </section>
    );
  if (plan.status === 'SINGLE_PARTNER')
    return (
      <section className="rounded-xl border border-border bg-page/50 p-4" aria-label={title}>
        <p className="text-body text-fg">
          {buying
            ? `Có ${plan.sufficientPartnerCount} nhà cung cấp một mình đáp ứng đủ ${number(plan.targetQuantity ?? 0)} ${unit}.`
            : `Có ${plan.sufficientPartnerCount} bên mua có thể lấy hết ${number(plan.targetQuantity ?? 0)} ${unit} của bạn.`}
        </p>
      </section>
    );
  const partners = buying ? 'nhà cung cấp' : 'bên mua';
  return (
    <section
      className="flex flex-col gap-3 rounded-xl border border-border bg-page/50 p-4"
      aria-label={title}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-body-lg font-semibold text-fg">{title}</h3>
        <StatusBadge
          label={
            plan.status === 'COMBINED'
              ? `Đủ ${plan.coveragePercent}%`
              : `Đạt ${plan.coveragePercent}%`
          }
          tone={plan.status === 'COMBINED' ? 'success' : 'warning'}
        />
      </div>
      <p className="text-body text-fg">
        {buying ? 'Gom' : 'Phân phối'} {number(plan.allocatedQuantity)} /{' '}
        {number(plan.targetQuantity ?? 0)} {unit} từ {plan.parts.length} {partners}.
      </p>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[640px] text-left text-caption">
          <thead className="text-fg-secondary">
            <tr className="border-b border-border">
              <th scope="col" className="py-2 pr-3 font-semibold">
                {buying ? 'Nhà cung cấp' : 'Bên mua'}
              </th>
              <th scope="col" className="py-2 pr-3 font-semibold">
                Phân bổ
              </th>
              <th scope="col" className="py-2 pr-3 font-semibold">
                {buying ? 'Có thể cung cấp' : 'Nhu cầu'}
              </th>
              <th scope="col" className="py-2 pr-3 font-semibold">
                {buying ? 'Đơn giá' : 'Ngân sách / đơn vị'}
              </th>
              <th scope="col" className="py-2 pr-3 font-semibold">
                {buying ? 'Thành tiền' : 'Doanh thu'}
              </th>
              <th scope="col" className="py-2 pr-3 font-semibold">
                Thời gian
              </th>
              <th scope="col" className="py-2 font-semibold">
                <span className="sr-only">Xem gợi ý</span>
              </th>
            </tr>
          </thead>
          <tbody className="text-fg">
            {plan.parts.map((part) => (
              <tr key={part.companyId} className="border-b border-border align-top last:border-0">
                <td className="py-2 pr-3">
                  <p className="font-semibold">{part.displayName}</p>
                  <p className="text-fg-secondary">{part.postTitle}</p>
                  {part.specification ? (
                    <p className="text-fg-secondary">Quy cách: {part.specification}</p>
                  ) : null}
                  {part.location ? <p className="text-fg-muted">{part.location}</p> : null}
                </td>
                <td className="py-2 pr-3">
                  {number(part.allocatedQuantity)} {unit}
                  <span className="block text-fg-secondary">{part.sharePercent}%</span>
                </td>
                <td className="py-2 pr-3">
                  {part.partnerQuantityText}
                  {part.minOrderQuantity != null ? (
                    <span className="block text-fg-secondary">
                      Tối thiểu {number(part.minOrderQuantity)} {unit}
                    </span>
                  ) : null}
                </td>
                <td className="py-2 pr-3">
                  {part.unitPrice != null ? `${money(part.unitPrice)}/${unit}` : '—'}
                </td>
                <td className="py-2 pr-3">{money(part.partAmount)}</td>
                <td className="py-2 pr-3">
                  <StatusBadge
                    label={TIME[part.timeStatus].label}
                    tone={TIME[part.timeStatus].tone}
                  />
                </td>
                <td className="py-2">
                  <Button
                    type="button"
                    variant="ghost"
                    aria-label={`Xem gợi ý ${part.displayName}`}
                    onClick={() =>
                      document
                        .getElementById(recommendationCardId(part.companyId))
                        ?.scrollIntoView({ behavior: 'smooth', block: 'center' })
                    }
                  >
                    Xem
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {plan.estimatedAmount != null || plan.amountStatus ? (
        <p className="flex flex-wrap items-center gap-2 text-body text-fg">
          {buying ? 'Chi phí ước tính' : 'Doanh thu ước tính'}: {money(plan.estimatedAmount)}
          {buying && plan.budget != null ? ` · Ngân sách ${money(plan.budget)}` : ''}
          {buying && plan.amountStatus ? (
            <StatusBadge
              label={AMOUNT[plan.amountStatus].label}
              tone={AMOUNT[plan.amountStatus].tone}
            />
          ) : null}
        </p>
      ) : null}
      {plan.notes.length > 0 ? (
        <ul className="list-disc pl-5 text-caption text-fg-secondary">
          {plan.notes.map((note) => (
            <li key={note}>{note}</li>
          ))}
        </ul>
      ) : null}
      <p className="text-caption text-fg-muted">
        Hệ thống chỉ đề xuất; doanh nghiệp tự thỏa thuận và quyết định với từng đối tác.
      </p>
    </section>
  );
}
