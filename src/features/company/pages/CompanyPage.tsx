import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { useAuth } from '@/core/auth';
import { useResource } from '@/shared/hooks/useResource';
import { row, rows, text, version, type Row } from '@/shared/types/records';
import { Alert, Button, FormDialog } from '@/shared/ui';
import { RecordForm } from '@/shared/ui/RecordForm';
import { RecordFacts, RecordPanel, ResourceFeedback, ConfirmAction } from '@/shared/ui/RecordView';
import { IndustryAssignmentForm } from '../components/IndustryAssignmentForm';
import { COMPANY_API, profileFields } from '../model/companyContracts';

export function CompanyPage() {
  const { account, accessContext } = useAuth();
  const companyId =
    accessContext.status === 'resolved' && accessContext.scopeType === 'COMPANY'
      ? accessContext.scopeId
      : null;
  const base = `${COMPANY_API}/companies/${companyId}`;
  const resource = useResource<Row>(companyId ? base : null);
  const [editing, setEditing] = useState(false);
  const [addingIndustry, setAddingIndustry] = useState(false);
  const company = resource.data ? row(resource.data.company) : null;
  // A suspended company can still be read; every change is refused by Company, so none is offered.
  const writable = resource.writable && text(company ?? {}, 'status') !== 'SUSPENDED';
  return (
    <div className="w-full max-w-5xl space-y-6">
      <h1 className="text-h1 font-bold">Thông tin doanh nghiệp</h1>
      <ResourceFeedback {...resource} />
      {!companyId ? <Alert>Quyền chủ doanh nghiệp chưa được xác nhận.</Alert> : null}
      {company ? (
        <>
          <RecordPanel title={text(company, 'displayName')}>
            <RecordFacts
              value={{
                ...company,
                representativeName: account?.displayName || 'Không có',
                email: company.email || 'Không có',
                phone: company.phone || 'Không có',
                address: company.address || 'Không có',
              }}
              fields={{
                legalName: 'Tên pháp lý',
                taxId: 'Mã số thuế',
                representativeName: 'Tên người đại diện',
                email: 'Email doanh nghiệp',
                phone: 'Số điện thoại doanh nghiệp',
                address: 'Địa chỉ doanh nghiệp',
                foundedDate: 'Ngày thành lập',
                description: 'Giới thiệu',
              }}
            />
            <Button className="mt-4" disabled={!writable} onClick={() => setEditing(true)}>
              Sửa thông tin
            </Button>
            <Link className="ml-4 text-primary underline" to={`/public/companies/${companyId}`}>
              Xem giới thiệu doanh nghiệp
            </Link>
          </RecordPanel>
          <RecordPanel title="Ngành nghề">
            {rows(resource.data?.industries).length === 0 ? <p>Không có.</p> : null}
            {rows(resource.data?.industries).map((industry) => (
              <div
                className="my-3 flex items-center justify-between gap-3"
                key={text(industry, 'industryId')}
              >
                <span>{text(industry, 'name')}</span>
                <ConfirmAction
                  title={`Bỏ ngành ${text(industry, 'name')}`}
                  disabled={!writable}
                  onConfirm={() =>
                    void resource.mutate(
                      `${base}/industries/${text(industry, 'industryId')}`,
                      { version: version(company) },
                      'DELETE',
                    )
                  }
                />
              </div>
            ))}
            <Button variant="outline" disabled={!writable} onClick={() => setAddingIndustry(true)}>
              Thêm ngành nghề
            </Button>
          </RecordPanel>
          <FormDialog
            open={editing}
            title="Sửa thông tin doanh nghiệp"
            onClose={() => setEditing(false)}
          >
            <RecordForm
              fields={profileFields}
              initial={company}
              busy={!resource.writable}
              onSave={async (fields) => {
                const result = await resource.mutate(
                  base,
                  { ...fields, version: version(company) },
                  'PUT',
                );
                if (result.status === 'success') setEditing(false);
              }}
            />
          </FormDialog>
          <FormDialog
            open={addingIndustry}
            title="Thêm ngành nghề"
            onClose={() => setAddingIndustry(false)}
          >
            <IndustryAssignmentForm
              busy={!resource.writable}
              onSave={async (input) => {
                const result = await resource.mutate(
                  `${base}/industries/${text(input, 'industryId')}`,
                  { version: version(company) },
                  'PUT',
                );
                if (result.status === 'success') setAddingIndustry(false);
              }}
            />
          </FormDialog>
        </>
      ) : null}
    </div>
  );
}

export function PublicCompanyPage() {
  const { id = '' } = useParams();
  const resource = useResource<Row>(`${COMPANY_API}/companies/${id}/public-profile`, {}, false);
  const company = row(resource.data?.company ?? {});
  return (
    <div className="mx-auto w-full max-w-4xl space-y-6 p-4">
      <ResourceFeedback {...resource} />
      {resource.data ? (
        <RecordPanel title={text(company, 'displayName')}>
          <RecordFacts
            value={company}
            fields={{ foundedDate: 'Ngày thành lập', description: 'Giới thiệu' }}
          />
          <p className="mt-4">
            Ngành nghề:{' '}
            {rows(resource.data.industries)
              .map((x) => text(x, 'name'))
              .join(', ') || 'Không có'}
          </p>
        </RecordPanel>
      ) : null}
    </div>
  );
}
