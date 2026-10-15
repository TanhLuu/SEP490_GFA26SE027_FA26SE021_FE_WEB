import { NamedRecordFacts as RecordFacts } from '@/features/directory/components/DisplayNames';
import { useState } from 'react';
import { useParams, Link } from 'react-router';
import { useAuth } from '@/core/auth';
import { useResource } from '@/shared/hooks/useResource';
import { row, rows, text, version, type Row } from '@/shared/types/records';
import { Button, Alert } from '@/shared/ui';
import { RecordForm, type Field } from '@/shared/ui/RecordForm';
import { RecordPanel, ResourceFeedback, ConfirmAction, PageControls } from '@/shared/ui/RecordView';
import { COMPANY_API, profileFields, companySections } from '../model/companyContracts';

export function CompanyPage() {
  const { section = '' } = useParams();
  const { accessContext } = useAuth();
  const companyId =
    accessContext.status === 'resolved' && accessContext.scopeType === 'COMPANY'
      ? accessContext.scopeId
      : null;
  const base = `${COMPANY_API}/companies/${companyId}`;
  const resource = useResource<Row>(companyId ? base : null);
  const [editing, setEditing] = useState<Row | null | undefined>();
  const company = resource.data ? row(resource.data.company) : null;
  const spec = companySections[section];
  const extra: Field[] =
    section === 'industries'
      ? [{ key: 'industryId', label: 'Mã ngành từ danh mục', required: true, kind: 'reference' }]
      : section === 'visibility-policies'
        ? [
            {
              key: 'resourceType',
              label: 'Nhóm thông tin',
              required: true,
              options: {
                PROFILE: 'Hồ sơ',
                CONTACT: 'Liên hệ',
                PRODUCT_SERVICE: 'Sản phẩm / dịch vụ',
                CAPABILITY: 'Năng lực',
              },
            },
          ]
        : [];
  async function save(f: Row) {
    if (!company) return;
    let id = editing && spec ? text(editing, spec.id) : null;
    if (!editing && extra.length && spec) {
      id = String(f[spec.id]);
      f = Object.fromEntries(Object.entries(f).filter(([key]) => key !== spec.id));
    }
    const path = section ? `${base}/${section}${id ? `/${id}` : ''}` : base;
    const result = await resource.mutate(
      path,
      { ...f, version: version(company) },
      !section || id ? 'PUT' : 'POST',
    );
    if (result.status === 'success') setEditing(undefined);
  }
  return (
    <div className="w-full max-w-5xl space-y-6">
      <h1 className="text-h1 font-bold">Doanh nghiệp</h1>
      <nav className="flex flex-wrap gap-3">
        <Link to="/business/company">Hồ sơ</Link>
        {Object.entries(companySections).map(([key, s]) => (
          <Link
            className="text-primary underline"
            key={key}
            to={`/business/company/${key}`}
            onClick={() => setEditing(undefined)}
          >
            {s.title}
          </Link>
        ))}
      </nav>
      <ResourceFeedback {...resource} />
      {!companyId ? <Alert>Quyền chủ doanh nghiệp tại COMPANY chưa được xác nhận.</Alert> : null}
      {company ? (
        <>
          <RecordPanel title={spec?.title ?? text(company, 'displayName')}>
            {!spec ? (
              <>
                <RecordFacts
                  value={company}
                  fields={{
                    legalName: 'Tên pháp lý',
                    taxId: 'Mã số thuế',
                    ...Object.fromEntries(profileFields.map((f) => [f.key, f.label])),
                  }}
                />
                <p className="my-3 text-fg-muted">
                  Tên pháp lý và mã số thuế được giữ theo hồ sơ đã xác minh. Logo dùng tham chiếu đã
                  lưu.
                </p>
                <Button disabled={!resource.writable} onClick={() => setEditing(company)}>
                  Sửa hồ sơ
                </Button>
                <Link className="ml-4 text-primary underline" to={`/public/companies/${companyId}`}>
                  Xem hồ sơ công khai
                </Link>
              </>
            ) : (
              <>
                <Button disabled={!resource.writable} onClick={() => setEditing(null)}>
                  Thêm {spec.title.toLowerCase()}
                </Button>
                {section === 'industries' ? <IndustryCatalog /> : null}
                {rows((resource.data ?? {})[spec.key]).length === 0 ? (
                  <p className="py-4">Chưa có thông tin.</p>
                ) : null}
                {rows((resource.data ?? {})[spec.key]).map((r) => (
                  <div className="my-4 border-t border-border pt-4" key={text(r, spec.id)}>
                    <RecordFacts
                      value={r}
                      fields={{
                        status: 'Trạng thái',
                        ...(section === 'industries'
                          ? { name: 'Tên ngành', code: 'Mã ngành' }
                          : {}),
                        ...Object.fromEntries(spec.fields.map((f) => [f.key, f.label])),
                      }}
                    />
                    <div className="mt-3 flex gap-3">
                      <Button
                        disabled={!resource.writable || r.status === 'ARCHIVED'}
                        variant="outline"
                        onClick={() => setEditing(r)}
                      >
                        Sửa
                      </Button>
                      <ConfirmAction
                        title={`${spec.archive ? 'Lưu trữ' : 'Xóa'} ${text(r, 'name') || text(r, 'fullNameSnapshot') || text(r, 'value') || spec.title.toLowerCase()}`}
                        disabled={!resource.writable || r.status === 'ARCHIVED'}
                        onConfirm={() =>
                          void resource.mutate(
                            `${base}/${section}/${text(r, spec.id)}${spec.archive ? '/archive' : ''}`,
                            { version: version(company) },
                            spec.archive ? 'POST' : 'DELETE',
                          )
                        }
                      />
                    </div>
                  </div>
                ))}
              </>
            )}
          </RecordPanel>
          {editing !== undefined ? (
            <RecordPanel title="Cập nhật thông tin">
              {section === 'representatives' ? (
                <Alert>Đại diện là metadata hồ sơ, không cấp quyền IAM.</Alert>
              ) : null}
              <RecordForm
                key={`${section}-${editing ? text(editing, spec?.id ?? 'companyId') : 'new'}-${version(company)}`}
                fields={spec ? [...(editing ? [] : extra), ...spec.fields] : profileFields}
                initial={editing ?? {}}
                busy={!resource.writable}
                onSave={save}
              />
              <Button variant="ghost" onClick={() => setEditing(undefined)}>
                Đóng
              </Button>
            </RecordPanel>
          ) : null}
        </>
      ) : null}
    </div>
  );
}

function IndustryCatalog() {
  const [page, setPage] = useState(1);
  const resource = useResource<Row[]>(`${COMPANY_API}/industries`, { page, pageSize: 20 });
  return (
    <details className="my-4">
      <summary>Danh mục ngành nghề</summary>
      <ResourceFeedback {...resource} />
      {resource.data?.map((r) => (
        <RecordFacts
          key={text(r, 'industryId')}
          value={r}
          fields={{ code: 'Mã ngành', name: 'Tên ngành' }}
        />
      ))}
      <PageControls
        page={page}
        total={resource.data?.length === 20 ? (page + 1) * 20 : page * 20}
        onPage={setPage}
      />
    </details>
  );
}

export function PublicCompanyPage() {
  const { id = '' } = useParams();
  const resource = useResource<Row>(`${COMPANY_API}/companies/${id}/public-profile`, {}, false);
  return (
    <div className="mx-auto w-full max-w-4xl space-y-6 p-4">
      <ResourceFeedback {...resource} />
      {resource.data ? (
        <>
          <RecordPanel title={text(row(resource.data.company), 'displayName')}>
            <RecordFacts
              value={row(resource.data.company)}
              fields={{
                foundedDate: 'Ngày thành lập',
                websiteUrl: 'Website',
                description: 'Giới thiệu',
                companySize: 'Quy mô',
              }}
            />
          </RecordPanel>
          {['contacts', 'industries', 'productsServices', 'capabilities', 'markets'].map((key) => (
            <RecordPanel
              key={key}
              title={
                key === 'contacts'
                  ? 'Liên hệ'
                  : key === 'industries'
                    ? 'Ngành nghề'
                    : key === 'productsServices'
                      ? 'Sản phẩm / dịch vụ'
                      : key === 'capabilities'
                        ? 'Năng lực'
                        : 'Thị trường'
              }
            >
              {rows((resource.data ?? {})[key]).map((r, i) => (
                <RecordFacts
                  key={i}
                  value={r}
                  fields={{
                    name: 'Tên',
                    label: 'Nhãn',
                    value: 'Thông tin',
                    description: 'Mô tả',
                    marketName: 'Thị trường',
                  }}
                />
              ))}
            </RecordPanel>
          ))}
        </>
      ) : null}
    </div>
  );
}
