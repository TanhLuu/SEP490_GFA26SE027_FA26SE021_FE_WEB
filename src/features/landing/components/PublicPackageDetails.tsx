import { Button, FormDialog, Icon } from '@/shared/ui';
import type { PublicPackageLimit, PublicPackage } from '../api/portalApi';
import { PublicPackagePrice } from './PublicPackagePrice';

const CYCLE: Record<string, string> = { MONTHLY: 'Theo tháng', YEARLY: 'Theo năm' };

export function PublicPackageBenefits({
  limits,
  preview = false,
}: {
  limits: PublicPackageLimit[];
  preview?: boolean;
}) {
  const visible = preview ? limits.slice(0, 3) : limits;
  return (
    <>
      <ul className="space-y-2.5 text-body text-fg">
        {visible.map((limit) => (
          <li key={limit.name} className="flex items-start gap-2.5">
            <span
              aria-hidden="true"
              className="portal-benefit-mark mt-0.5 inline-flex h-[1.125rem] w-[1.125rem] shrink-0 items-center justify-center rounded-full"
            >
              <Icon name="check" className="h-3 w-3" />
            </span>
            {limit.name}:{' '}
            {limit.limit === null
              ? limit.fieldName === 'aiQuestionsPerMonth'
                ? 'theo hạn mức gói hiệp hội'
                : 'không giới hạn'
              : `${limit.limit.toLocaleString('vi-VN')} ${limit.unit} ${limit.periodLabel}`}
          </li>
        ))}
      </ul>
      {preview && limits.length > visible.length ? (
        <p className="text-caption text-fg-muted">
          Và {limits.length - visible.length} quyền lợi khác.
        </p>
      ) : null}
    </>
  );
}

/** Reuses the anonymous offer already loaded for this association; no admin API is needed. */
export function PublicPackageDialog({
  pkg,
  associationName,
  onClose,
}: {
  pkg: PublicPackage;
  associationName: string;
  onClose: () => void;
}) {
  return (
    <FormDialog
      open
      title={`Chi tiết gói: ${pkg.name}`}
      description={associationName}
      className="association-portal-dialog"
      onClose={onClose}
    >
      <div className="space-y-6">
        <section aria-label="Giá và chu kỳ" className="space-y-3 rounded-2xl bg-subtle p-4">
          {pkg.price === null ? (
            <p className="text-fg-secondary">Hiệp hội chưa công bố giá gói.</p>
          ) : (
            <PublicPackagePrice pkg={pkg} />
          )}
          <p className="text-body text-fg-secondary">
            Chu kỳ:{' '}
            {pkg.billingCycle ? (CYCLE[pkg.billingCycle] ?? pkg.billingCycle) : 'Chưa cập nhật'}
          </p>
        </section>
        <section aria-label="Mô tả gói" className="space-y-2">
          <h3 className="text-title text-fg">Mô tả</h3>
          <p className="whitespace-pre-line break-words text-body text-fg-secondary">
            {pkg.description || 'Hiệp hội chưa cập nhật mô tả gói.'}
          </p>
        </section>
        <section aria-label="Quyền lợi và hạn mức" className="space-y-3">
          <h3 className="text-title text-fg">Quyền lợi và hạn mức</h3>
          {pkg.limits.length > 0 ? (
            <PublicPackageBenefits limits={pkg.limits} />
          ) : (
            <p className="text-body text-fg-secondary">
              Hiệp hội chưa công bố quyền lợi và hạn mức của gói.
            </p>
          )}
        </section>
        <p className="rounded-xl border border-border bg-surface p-3 text-caption text-fg-secondary">
          Sau khi được hiệp hội chấp nhận gia nhập, doanh nghiệp chọn gói và thanh toán trong tài
          khoản của mình.
        </p>
        <div className="flex justify-end">
          <Button variant="outline" onClick={onClose}>
            Đóng chi tiết
          </Button>
        </div>
      </div>
    </FormDialog>
  );
}
