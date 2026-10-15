import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { EntityName } from '@/features/directory/components/DisplayNames';
import { useResource } from '@/shared/hooks/useResource';
import { row, rows, text, type Row } from '@/shared/types/records';
import { Alert, Button, PageHeader } from '@/shared/ui';
import { RecordFacts, RecordPanel, ResourceFeedback, PageControls } from '@/shared/ui/RecordView';
import { COMPANY_API, companySections } from '../model/companyContracts';

const statuses: Record<string, string> = {
  ACTIVE: 'Đang hoạt động',
  SUSPENDED: 'Tạm ngưng',
  DEACTIVATED: 'Đã vô hiệu hóa',
  PENDING_FEE: 'Chờ thanh toán',
  EXPIRED: 'Hết hạn',
  LEFT: 'Đã rời hiệp hội',
};
const inputClass = 'min-h-11 rounded-sm border border-border bg-surface p-2';
const date = (value: unknown) => (value ? new Date(String(value)).toLocaleString('vi-VN') : '—');

export function AdminCompaniesPage() {
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [filters, setFilters] = useState({ search: '', status: '' });
  const [page, setPage] = useState(1);
  const resource = useResource<Row>(`${COMPANY_API}/admin/companies`, {
    search: filters.search || null,
    status: filters.status || null,
    page,
    pageSize: 20,
  });
  return (
    <div className="w-full max-w-6xl space-y-5">
      <PageHeader
        title="Doanh nghiệp đã duyệt"
        description="Doanh nghiệp có hồ sơ được nền tảng xác minh."
      />
      <form
        className="flex flex-wrap items-end gap-3"
        onSubmit={(event) => {
          event.preventDefault();
          setFilters({ search: search.trim(), status });
          setPage(1);
        }}
      >
        <label className="flex flex-col gap-1">
          Tên doanh nghiệp hoặc mã số thuế
          <input
            className={inputClass}
            maxLength={255}
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </label>
        <label className="flex flex-col gap-1">
          Trạng thái
          <select
            className={inputClass}
            value={status}
            onChange={(event) => setStatus(event.target.value)}
          >
            <option value="">Tất cả</option>
            {['ACTIVE', 'SUSPENDED', 'DEACTIVATED'].map((value) => (
              <option key={value} value={value}>
                {statuses[value]}
              </option>
            ))}
          </select>
        </label>
        <Button type="submit">Tìm kiếm</Button>
      </form>
      <ResourceFeedback {...resource} />
      {resource.data ? (
        <RecordPanel title="Danh sách doanh nghiệp">
          {rows(resource.data.items).length === 0 ? (
            <p>Không có doanh nghiệp khớp bộ lọc.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead>
                  <tr>
                    {[
                      'Doanh nghiệp',
                      'Mã số thuế',
                      'Trạng thái',
                      'Ngày duyệt',
                      'Hiệp hội đang tham gia',
                      'Thao tác',
                    ].map((label) => (
                      <th key={label} className="p-3">
                        {label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows(resource.data.items).map((company) => (
                    <tr key={text(company, 'companyId')} className="border-t border-border">
                      <td className="p-3">
                        {text(company, 'displayName') || text(company, 'legalName')}
                      </td>
                      <td className="p-3">{text(company, 'taxId')}</td>
                      <td className="p-3">
                        {statuses[text(company, 'status')] ?? 'Chưa xác định'}
                      </td>
                      <td className="p-3">{date(company.verifiedAt)}</td>
                      <td className="p-3">{Number(company.activeMemberships ?? 0)}</td>
                      <td className="p-3">
                        <Link
                          className="text-primary underline"
                          aria-label={`Xem ${text(company, 'displayName') || text(company, 'legalName')}`}
                          to={`/admin/companies/${text(company, 'companyId')}`}
                        >
                          Xem
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <PageControls
            page={page}
            total={Number(resource.data.total)}
            onPage={setPage}
            disabled={resource.loading || !!resource.error}
          />
        </RecordPanel>
      ) : null}
    </div>
  );
}

export function AdminCompanyDetailPage() {
  const { companyId = '' } = useParams();
  const resource = useResource<Row>(
    companyId ? `${COMPANY_API}/admin/companies/${companyId}` : null,
  );
  const profile = resource.data ? row(resource.data.profile) : null;
  const company = profile ? row(profile.company) : null;
  return (
    <div className="w-full max-w-5xl space-y-5">
      <PageHeader
        title={
          company
            ? text(company, 'displayName') || text(company, 'legalName')
            : 'Chi tiết doanh nghiệp'
        }
      />
      <Link className="text-primary underline" to="/admin/companies">
        Danh sách doanh nghiệp đã duyệt
      </Link>
      <ResourceFeedback {...resource} />
      {resource.error?.status === 404 ? (
        <Alert>Doanh nghiệp không tồn tại hoặc chưa được duyệt.</Alert>
      ) : null}
      {company && profile ? (
        <>
          <RecordPanel title="Thông tin doanh nghiệp">
            <RecordFacts
              value={company}
              fields={{
                legalName: 'Tên pháp lý',
                taxId: 'Mã số thuế',
                status: 'Trạng thái',
                foundedDate: 'Ngày thành lập',
                websiteUrl: 'Website',
                description: 'Giới thiệu',
                companySize: 'Quy mô',
                verifiedAt: 'Ngày duyệt',
              }}
              renderValue={(key) =>
                key === 'status'
                  ? (statuses[text(company, key)] ?? 'Chưa xác định')
                  : key === 'verifiedAt'
                    ? date(company[key])
                    : text(company, key)
              }
            />
            {resource.data?.registrationId ? (
              <Link
                className="mt-4 inline-block text-primary underline"
                to={`/admin/company-registrations/${text(resource.data, 'registrationId')}`}
              >
                Xem hồ sơ đăng ký và giấy tờ
              </Link>
            ) : null}
          </RecordPanel>
          {Object.entries(companySections).map(([key, spec]) => (
            <RecordPanel key={key} title={spec.title}>
              {rows(profile[spec.key]).length === 0 ? (
                <p>Chưa có thông tin.</p>
              ) : (
                rows(profile[spec.key]).map((item, index) => {
                  const fields = Object.fromEntries(
                    spec.fields
                      .filter((field) => field.key !== 'accountId')
                      .map((field) => [field.key, field.label]),
                  );
                  if (key === 'industries') {
                    fields.name = 'Tên ngành';
                    fields.code = 'Mã ngành';
                  }
                  return (
                    <div
                      key={text(item, spec.id) || index}
                      className="border-t border-border py-3 first:border-0"
                    >
                      <RecordFacts
                        value={item}
                        fields={fields}
                        renderValue={(fieldKey) => {
                          const field = spec.fields.find((entry) => entry.key === fieldKey);
                          if (typeof item[fieldKey] === 'boolean')
                            return item[fieldKey] ? 'Có' : 'Không';
                          return field?.options?.[text(item, fieldKey)] ?? text(item, fieldKey);
                        }}
                      />
                    </div>
                  );
                })
              )}
            </RecordPanel>
          ))}
          <RecordPanel title="Hiệp hội đã tham gia">
            {rows(resource.data?.memberships).length === 0 ? (
              <p>Doanh nghiệp chưa tham gia hiệp hội nào.</p>
            ) : (
              rows(resource.data?.memberships).map((member) => (
                <div
                  key={text(member, 'membershipId')}
                  className="border-t border-border py-3 first:border-0"
                >
                  <Link
                    className="text-primary underline"
                    to={`/admin/tenants/${text(member, 'tenantId')}`}
                  >
                    <EntityName kind="tenant" id={text(member, 'tenantId')} />
                  </Link>
                  <RecordFacts
                    value={member}
                    fields={{
                      status: 'Trạng thái hội viên',
                      startsAt: 'Bắt đầu',
                      endsAt: 'Kết thúc',
                      createdAt: 'Ngày gia nhập',
                    }}
                    renderValue={(key) =>
                      key === 'status'
                        ? (statuses[text(member, key)] ?? text(member, key))
                        : date(member[key])
                    }
                  />
                </div>
              ))
            )}
          </RecordPanel>
        </>
      ) : null}
    </div>
  );
}
