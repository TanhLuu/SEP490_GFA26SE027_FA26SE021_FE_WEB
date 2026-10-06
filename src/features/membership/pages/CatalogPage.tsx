import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { useAuth } from '@/core/auth';
import { useWorkflowResource as useResource } from '@/features/membership/model/useWorkflowResource';
import { rows, text, version, type Row } from '@/shared/types/records';
import { Button, Alert } from '@/shared/ui';
import { RecordForm } from '@/shared/ui/RecordForm';
import {
  RecordPanel,
  RecordFacts,
  ResourceFeedback,
  PageControls,
  ConfirmAction,
} from '@/shared/ui/RecordView';
import { associationPath, catalogs, benefitFields } from '../model/membershipContracts';

export function CatalogPage({ kind }: { kind: string }) {
  const { accessContext } = useAuth();
  const tenantId = accessContext.status === 'resolved' ? accessContext.scopeId : null;
  const { tierId } = useParams();
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState<Row | null | undefined>();
  const benefits = kind === 'benefits';
  const spec = benefits
    ? {
        title: 'Quyền lợi hội viên',
        id: 'benefitId',
        fields: benefitFields,
        actions: [],
        versioned: false,
      }
    : (catalogs[kind] ?? (catalogs['membership-tiers'] as NonNullable<(typeof catalogs)[string]>));
  const base = `${associationPath(tenantId ?? '')}/${benefits ? `membership-tiers/${tierId}/benefits` : kind}`;
  const resource = useResource<Row | Row[]>(
    tenantId ? base : null,
    benefits ? {} : { page, pageSize: 20 },
  );
  const items = resource.data
    ? benefits
      ? rows(resource.data)
      : rows((resource.data as Row).items)
    : [];
  async function save(fields: Row) {
    const id = editing ? text(editing, spec.id) : null;
    const result = await resource.mutate(
      `${base}${id ? `/${id}` : ''}`,
      { ...fields, ...(id && spec.versioned ? { version: version(editing ?? {}) } : {}) },
      id ? 'PUT' : 'POST',
    );
    if (result.status === 'success') setEditing(undefined);
  }
  return (
    <div className="w-full max-w-5xl space-y-6">
      <h1 className="text-h1 font-bold">{spec.title}</h1>
      <ResourceFeedback {...resource} />
      <Button disabled={!resource.writable} onClick={() => setEditing(null)}>
        Thêm {spec.title.toLowerCase()}
      </Button>
      {items.length === 0 && !resource.loading ? <Alert>Chưa có thông tin.</Alert> : null}
      {items.map((r) => (
        <RecordPanel key={text(r, spec.id)} title={text(r, 'name') || text(r, 'benefitName')}>
          <RecordFacts
            value={r}
            fields={{
              [spec.id]: 'Mã tham chiếu',
              status: 'Trạng thái',
              ...Object.fromEntries(spec.fields.map((f) => [f.key, f.label])),
            }}
          />
          <div className="mt-4 flex flex-wrap gap-3">
            <Button variant="outline" disabled={!resource.writable} onClick={() => setEditing(r)}>
              Sửa
            </Button>
            {spec.actions
              .filter((a) =>
                a === 'activate'
                  ? r.status === 'INACTIVE'
                  : a === 'deactivate'
                    ? r.status === 'ACTIVE'
                    : r.status !== 'ARCHIVED',
              )
              .map((action) => (
                <ConfirmAction
                  key={action}
                  title={`${action === 'activate' ? 'Kích hoạt' : action === 'deactivate' ? 'Ngừng' : 'Lưu trữ'} ${text(r, 'name')}`}
                  disabled={!resource.writable}
                  onConfirm={() =>
                    void resource.mutate(
                      `${base}/${text(r, spec.id)}/${action}`,
                      spec.versioned ? { version: version(r) } : {},
                    )
                  }
                />
              ))}
            {benefits ? (
              <ConfirmAction
                title={`Xóa quyền lợi ${text(r, 'benefitName')}`}
                disabled={!resource.writable}
                onConfirm={() =>
                  void resource.mutate(`${base}/${r.benefitId}`, undefined, 'DELETE')
                }
              />
            ) : null}
            {kind === 'membership-tiers' ? (
              <Link
                className="text-primary underline"
                to={`/association/membership-tiers/${r.tierId}/benefits`}
              >
                Quyền lợi
              </Link>
            ) : null}
            {kind === 'units' ? (
              <Link
                className="text-primary underline"
                to={`/association/units/${r.organizationUnitId}/memberships`}
              >
                Hội viên trong đơn vị
              </Link>
            ) : null}
          </div>
        </RecordPanel>
      ))}
      {!benefits && resource.data ? (
        <PageControls
          page={page}
          total={Number((resource.data as Row).total)}
          onPage={setPage}
          disabled={resource.loading || resource.busy}
        />
      ) : null}
      {editing !== undefined ? (
        <RecordPanel title="Cập nhật">
          <RecordForm
            key={editing ? text(editing, spec.id) : 'new'}
            fields={spec.fields}
            initial={editing ?? {}}
            busy={!resource.writable}
            onSave={save}
          />
          <Button variant="ghost" onClick={() => setEditing(undefined)}>
            Đóng
          </Button>
        </RecordPanel>
      ) : null}
    </div>
  );
}
