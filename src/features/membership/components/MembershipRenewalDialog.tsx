import { ConfirmDialog } from '@/shared/ui';
import { ResourceFeedback } from '@/shared/ui/RecordView';
import { row, text, type Row } from '@/shared/types/records';
import { formatDate, formatMoney } from '@/shared/utils/formatMoney';
import { useWorkflowResource as useResource } from '../model/useWorkflowResource';
import type { AllowanceField } from '../model/allowanceContracts';
import { purchaseApi } from '../api/membershipApi';
import { PackagePromotionNote } from './PackagePromotionNote';
import { packagePayableAmount } from '../model/packagePrice';

export function MembershipRenewalDialog({
  companyId,
  membershipId,
  busy,
  fields,
  packages,
  onClose,
  onConfirm,
}: {
  companyId: string;
  membershipId: string;
  busy: boolean;
  fields: AllowanceField[];
  packages: Row[];
  onClose: () => void;
  onConfirm: (quote: Row) => void;
}) {
  const preview = useResource<Row>(
    (signal) => purchaseApi.renewalPreview(companyId, membershipId, signal),
    [companyId, membershipId],
  );
  const quote = preview.data;
  const current = row(quote?.currentConfiguration);
  const next = row(quote?.renewalConfiguration);
  const offer = packages.find((item) => item.currentVersionId === next.packageVersionId) ?? next;
  const changedFields = fields.filter(
    (field) => current[field.fieldName] !== next[field.fieldName],
  );
  const allowance = (value: unknown, field: AllowanceField) =>
    value === null
      ? field.fieldName === 'aiQuestionsPerMonth'
        ? 'Theo hạn mức gói hiệp hội'
        : 'Không giới hạn'
      : value === 0
        ? 'Không cho dùng'
        : `${String(value ?? 'Chưa có thông tin')} ${field.unit}`;
  return (
    <ConfirmDialog
      open
      title="Gia hạn gói đang sử dụng"
      confirmLabel="Xác nhận và thanh toán"
      confirmVariant="primary"
      busy={busy}
      confirmDisabled={!quote || !preview.writable}
      onCancel={onClose}
      onConfirm={() => quote && onConfirm(quote)}
      description="Gia hạn cùng gói theo cấu hình đang bán. Kỳ mới nối tiếp kỳ hiện tại; nếu đã hết hạn, kỳ mới bắt đầu khi đăng ký. Giá và quyền lợi chỉ áp dụng sau xác nhận thanh toán. Hạn thanh toán yêu cầu mới là 1 ngày."
    >
      <ResourceFeedback {...preview} />
      {quote ? (
        <>
          <p className="font-semibold">
            {text(next, 'name')} · {formatMoney(Number(next.price))} đ /{' '}
            {next.billingCycle === 'YEARLY' ? 'năm' : 'tháng'}
          </p>
          <p>
            Dự kiến: {formatDate(text(quote, 'startsAt'))} – {formatDate(text(quote, 'endsAt'))}
          </p>
          {quote.priceChanged ? (
            <p>
              Giá kỳ trước: {formatMoney(Number(current.price))} đ. Giá gia hạn:{' '}
              {formatMoney(Number(next.price))} đ.
            </p>
          ) : null}
          <PackagePromotionNote pkg={offer} renewal />
          <p className="font-semibold">
            Cần thanh toán: {formatMoney(packagePayableAmount(offer, true))} đ
          </p>
          {changedFields.map((field) => (
            <p key={field.fieldName}>
              {field.name}: {allowance(current[field.fieldName], field)} →{' '}
              {allowance(next[field.fieldName], field)}
            </p>
          ))}
          {!quote.benefitsChanged ? <p>Quyền lợi giữ nguyên.</p> : null}
        </>
      ) : null}
    </ConfirmDialog>
  );
}
