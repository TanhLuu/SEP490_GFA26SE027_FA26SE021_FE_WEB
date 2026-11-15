import { StatusBadge, type StatusTone } from '@/shared/ui';
import type { TradeCondition } from '../model/contracts';

const LABELS: Record<TradeCondition['code'], string> = {
  PRICE: 'Giá',
  QUANTITY: 'Số lượng',
  MIN_ORDER: 'Đơn tối thiểu',
  TIME: 'Thời gian',
};
const STATUS: Record<TradeCondition['status'], { label: string; tone: StatusTone }> = {
  MET: { label: 'Đáp ứng', tone: 'success' },
  NOT_MET: { label: 'Không đáp ứng', tone: 'warning' },
  UNKNOWN: { label: 'Chưa so được', tone: 'neutral' },
};

/**
 * Trade terms of the related post compared with the user's post. Shown apart from the relevance
 * score and never summed into a "match percentage"; missing or unconvertible data reads "Chưa so được".
 */
export function TradeConditions({ conditions }: { conditions?: TradeCondition[] | null }) {
  const known = (conditions ?? []).filter((x) => LABELS[x.code] && STATUS[x.status]);
  if (known.length === 0) return null;
  return (
    <ul className="grid gap-1.5" aria-label="Đối chiếu điều kiện giao dịch">
      {known.map((condition) => (
        <li key={condition.code} className="flex flex-wrap items-start gap-2 text-caption">
          <span className="w-24 shrink-0 font-semibold text-fg">{LABELS[condition.code]}</span>
          <StatusBadge
            label={STATUS[condition.status].label}
            tone={STATUS[condition.status].tone}
          />
          <span className="min-w-0 flex-1 text-fg-secondary">{condition.detail}</span>
        </li>
      ))}
    </ul>
  );
}
