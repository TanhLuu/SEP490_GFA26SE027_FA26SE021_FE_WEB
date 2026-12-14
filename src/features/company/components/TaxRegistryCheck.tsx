import { useState } from 'react';
import { useResource } from '@/shared/hooks/useResource';
import { row, text, type Row } from '@/shared/types/records';
import { Alert, Button, StatusBadge } from '@/shared/ui';
import { adminCompanyApi } from '../api/companyApi';
import { sameLegalName, taxRegistryFailure } from '../model/taxRegistry';

const syncedOn = (value: unknown) =>
  value
    ? new Date(String(value)).toLocaleDateString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' })
    : null;

/**
 * Compares a declared identity with the tax authority's public record, on demand. Advisory only:
 * the Super Admin still decides from the submitted documents, so an unavailable lookup blocks nothing.
 */
export function TaxRegistryCheck({
  taxId,
  legalName,
  address,
}: {
  taxId: string;
  legalName: string;
  address?: string;
}) {
  const [requested, setRequested] = useState(false);
  const lookup = useResource<Row>(
    requested ? (signal) => adminCompanyApi.taxRegistry(taxId, signal) : null,
    [requested, taxId],
  );
  const record = lookup.data?.record ? row(lookup.data.record) : null;
  const registeredName = record ? text(record, 'name') : '';
  const matches = record ? sameLegalName(legalName, registeredName) : false;
  const synced = record ? syncedOn(record.updatedAt) : null;
  if (!taxId) return null;
  return (
    <section
      aria-label="Đối chiếu cơ quan thuế"
      className="flex flex-col gap-3 rounded-[12px] border border-border p-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <h3 className="text-[12.5px] font-semibold! text-fg-secondary">Đối chiếu cơ quan thuế</h3>
          <p className="text-xs text-fg-muted">MST {taxId}</p>
        </div>
        <Button
          variant="outline"
          loading={lookup.loading}
          disabled={lookup.loading}
          onClick={() => (requested ? lookup.reload() : setRequested(true))}
        >
          {lookup.data || lookup.error ? 'Tra cứu lại' : 'Tra cứu MST'}
        </Button>
      </div>
      {lookup.error ? <Alert tone="warning">{taxRegistryFailure(lookup.error.code)}</Alert> : null}
      {lookup.data && !record ? (
        <Alert tone="warning">
          Không tìm thấy mã số thuế này trong dữ liệu của cơ quan thuế. Hãy đối chiếu với giấy tờ
          pháp lý đã nộp.
        </Alert>
      ) : null}
      {record ? (
        <dl className="flex flex-col gap-3">
          <div className="border-0! py-0!">
            <dt className="mb-1! flex flex-wrap items-center gap-2 text-[12.5px] text-fg-muted">
              Tên pháp lý
              <StatusBadge
                label={matches ? 'Khớp' : 'Khác'}
                tone={matches ? 'success' : 'warning'}
              />
            </dt>
            <dd className="text-sm text-fg">
              <span className="block text-fg-secondary">Khai báo: {legalName || '—'}</span>
              <span className="block font-medium">Cơ quan thuế: {registeredName}</span>
            </dd>
          </div>
          <div className="border-0! py-0!">
            <dt className="mb-1! text-[12.5px] text-fg-muted">Địa chỉ</dt>
            <dd className="text-sm text-fg">
              <span className="block text-fg-secondary">Khai báo: {address || '—'}</span>
              <span className="block font-medium">
                Cơ quan thuế: {text(record, 'address') || '—'}
              </span>
            </dd>
          </div>
          <div className="border-0! py-0!">
            <dt className="mb-1! text-[12.5px] text-fg-muted">Tình trạng người nộp thuế</dt>
            <dd className="text-sm font-medium text-fg">{text(record, 'status') || '—'}</dd>
          </div>
        </dl>
      ) : null}
      {record ? (
        <p className="text-xs text-fg-muted">
          Nguồn: dữ liệu công khai của Cục Thuế qua VietQR{synced ? `, cập nhật ${synced}` : ''}.
          Chỉ dùng để đối chiếu; quyết định vẫn dựa trên giấy tờ đã nộp.
        </p>
      ) : null}
    </section>
  );
}
