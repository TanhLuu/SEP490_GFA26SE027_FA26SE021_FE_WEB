import { billingPeriodLabel, type PlanVersionSummary as PlanVersion } from '@/features/platform';
import { formatDate, formatMoney } from '@/shared/utils/formatMoney';

/** Price and validity of one immutable plan version. */
export function PlanVersionPrice({ version }: { version: PlanVersion }) {
  return (
    <div className="flex flex-col gap-0.5">
      <p className="text-h3 text-fg">
        {formatMoney(version.priceAmount, version.currency)}
        <span className="ml-1 text-body font-normal text-fg-secondary">
          / {billingPeriodLabel(version.billingPeriod).toLowerCase()}
        </span>
      </p>
      <p className="text-caption text-fg-muted">
        Phiên bản {version.versionNo} · hiệu lực từ {formatDate(version.effectiveFrom)}
        {version.effectiveTo ? ` đến ${formatDate(version.effectiveTo)}` : ''}
      </p>
    </div>
  );
}
