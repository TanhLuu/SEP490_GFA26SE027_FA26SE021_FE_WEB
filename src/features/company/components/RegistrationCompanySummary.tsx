import { text, type Row } from '@/shared/types/records';

import { RecordFacts } from '@/shared/ui/RecordView';

const factFields = {
  legalName: 'Tên pháp lý',
  displayName: 'Tên hiển thị',
  taxId: 'Mã số thuế',
  foundedDate: 'Ngày thành lập',
  email: 'Email doanh nghiệp',
  phone: 'Số điện thoại doanh nghiệp',
  address: 'Địa chỉ doanh nghiệp',
  description: 'Giới thiệu',
};

export function CompanySummary({ company, industries }: { company: Row; industries: Row[] }) {
  return (
    <div className="space-y-5">
      <RecordFacts
        value={company}
        fields={factFields}
        renderValue={(key) =>
          key === 'foundedDate'
            ? new Date(text(company, key)).toLocaleDateString('vi-VN', {
                timeZone: 'Asia/Ho_Chi_Minh',
              })
            : text(company, key) || 'Chưa có'
        }
      />
      <div>
        <p className="text-caption text-fg-muted">Ngành nghề</p>
        <p className="mt-1 text-body">
          {industries.map((x) => text(x, 'name')).join(', ') || 'Chưa chọn'}
        </p>
      </div>
    </div>
  );
}
