import { useState } from 'react';
import { Button } from '@/shared/ui';
import { defaultPeriodDays } from '../model/insightsModel';
import { PeriodControls } from './InsightsUi';

export function ReportPeriodPicker({
  from,
  to,
  onApply,
}: {
  from: string;
  to: string;
  onApply: (from: string, to: string) => void;
}) {
  const [custom, setCustom] = useState(false);
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Kỳ báo cáo">
        <span className="mr-2 text-body font-medium">Xem số liệu:</span>
        {[7, 30, 90].map((days) => {
          const range = defaultPeriodDays(days);
          const selected = from === range.from && to === range.to;
          return (
            <Button
              key={days}
              variant={selected ? 'primary' : 'outline'}
              aria-pressed={selected}
              onClick={() => {
                setCustom(false);
                onApply(range.from, range.to);
              }}
            >
              {days} ngày gần đây
            </Button>
          );
        })}
        <Button variant="ghost" aria-expanded={custom} onClick={() => setCustom(!custom)}>
          Chọn ngày khác
        </Button>
      </div>
      {custom ? (
        <PeriodControls key={`${from}:${to}`} from={from} to={to} onApply={onApply} compact />
      ) : null}
    </div>
  );
}
