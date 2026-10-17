import { Button, FormDialog, Icon } from '@/shared/ui';
import type { PublicBenefitLimit, PublicPackage } from '../api/portalApi';
import { PublicPackagePrice } from './PublicPackagePrice';

const PERIOD: Record<string, string> = { MONTH: '/tháng', TERM: '/kỳ', NONE: '' };
const CYCLE: Record<string, string> = { MONTHLY: 'Theo tháng', YEARLY: 'Theo năm' };

export function PublicPackageBenefits({
  limits,
  preview = false,
}: {
  limits: PublicBenefitLimit[];
  preview?: boolean;
}) {
  const visible = preview ? limits.slice(0, 3) : limits;
  return (
    <div className="space-y-2.5">
      <ul className="space-y-2 text-body">
        {visible.map((limit) => (
          <li key={limit.name} className="flex items-start gap-2 text-slate-700">
            <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-emerald-100/70 text-emerald-700">
              <Icon name="check" className="h-3 w-3" />
            </span>
            <span className="text-body leading-snug">
              <span className="font-medium text-slate-900">{limit.name}:</span>{' '}
              {limit.limit === null
                ? 'Không giới hạn hạn mức'
                : `${limit.limit.toLocaleString('vi-VN')} ${limit.unit}${PERIOD[limit.resetPeriod] ?? ''}`}
            </span>
          </li>
        ))}
      </ul>
      {preview && limits.length > visible.length ? (
        <p className="text-caption font-medium text-slate-500">
          + {limits.length - visible.length} đặc quyền hội viên khác (xem chi tiết)
        </p>
      ) : null}
    </div>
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
      size="lg"
      title={`Chi tiết Gói Hội viên: ${pkg.name}`}
      description={associationName}
      onClose={onClose}
    >
      <div className="space-y-6">
        {/* Price & Billing */}
        <section
          aria-label="Giá và chu kỳ"
          className="rounded-lg border border-slate-200/80 bg-slate-50/70 p-4"
        >
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <p className="text-caption font-medium uppercase tracking-wider text-slate-500">
                Mức đóng hội phí chính thức
              </p>
              {pkg.price === null ? (
                <p className="text-body text-slate-500">Hiệp hội chưa công bố mức phí chi tiết.</p>
              ) : (
                <div className="mt-1">
                  <PublicPackagePrice pkg={pkg} />
                </div>
              )}
            </div>
            <div className="text-right">
              <span className="inline-flex items-center rounded-full border border-slate-300 bg-white px-2.5 py-0.5 text-caption font-medium text-slate-700">
                Chu kỳ: {pkg.billingCycle ? (CYCLE[pkg.billingCycle] ?? pkg.billingCycle) : 'Chưa cập nhật'}
              </span>
            </div>
          </div>
          <p className="mt-3 border-t border-slate-200/70 pt-2.5 text-caption text-slate-500">
            Hội phí phục vụ công tác duy trì kết nối, xúc tiến thương mại và bảo vệ quyền lợi hội viên. Hóa đơn tài chính điện tử hợp pháp được xuất tự động sau khi thanh toán.
          </p>
        </section>

        {/* Description */}
        <section aria-label="Mô tả gói" className="space-y-2">
          <h3 className="text-body-lg font-semibold text-slate-900">Mục tiêu & Tôn chỉ gói hội viên</h3>
          <p className="whitespace-pre-line text-body text-slate-600 leading-relaxed">
            {pkg.description || 'Hiệp hội chưa cập nhật mô tả chi tiết cho gói này.'}
          </p>
        </section>

        {/* Benefits */}
        <section aria-label="Quyền lợi và hạn mức" className="space-y-3">
          <h3 className="text-body-lg font-semibold text-slate-900">Danh mục Đặc quyền & Hạn mức Hội viên</h3>
          {pkg.limits.length > 0 ? (
            <div className="rounded-lg border border-slate-200/80 bg-white p-4">
              <PublicPackageBenefits limits={pkg.limits} />
            </div>
          ) : (
            <p className="text-body text-slate-500">
              Quyền lợi tiêu chuẩn bao gồm quyền biểu quyết tại Đại hội, tham gia mạng lưới giao thương B2B và các tọa đàm chuyên đề của Hiệp hội.
            </p>
          )}
        </section>

        {/* Guide */}
        <div className="flex items-start gap-3 rounded-lg border border-blue-200 bg-blue-50/60 p-3.5 text-caption text-blue-900">
          <Icon name="shield" className="h-5 w-5 shrink-0 text-blue-700" />
          <div className="space-y-0.5">
            <p className="font-semibold text-blue-950">Quy trình kích hoạt đặc quyền</p>
            <p className="text-blue-800">
              Sau khi hồ sơ doanh nghiệp được Ban Thư ký phê duyệt kết nạp, đại diện doanh nghiệp đăng nhập tài khoản để chọn gói và thanh toán trực tuyến bảo mật.
            </p>
          </div>
        </div>

        <div className="flex justify-end pt-2">
          <Button variant="outline" onClick={onClose}>
            Đóng cửa sổ
          </Button>
        </div>
      </div>
    </FormDialog>
  );
}
