import { NamedRecordFacts as RecordFacts } from '@/features/directory/components/DisplayNames';
import { useState } from 'react';
import { useAuth } from '@/core/auth';
import { useWorkflowResource as useResource } from '@/features/membership/model/useWorkflowResource';
import { rows, text, version, type Row } from '@/shared/types/records';
import { Button, Alert } from '@/shared/ui';
import { NamedRecordForm as RecordForm } from '@/features/directory/components/NamedRecordForm';
import { RecordPanel, ResourceFeedback, PageControls, ConfirmAction } from '@/shared/ui/RecordView';
import { associationPath, catalogs } from '../model/membershipContracts';
import { MembershipBenefitForm } from '../components/MembershipBenefitForm';
import { PackageBenefitPreview } from '../components/MembershipBenefitUsage';
import { benefitApi, type BenefitDefinition, type BenefitLimit } from '../model/benefitContracts';

export function CatalogPage({ kind }: { kind: string }) {
  const { accessContext } = useAuth();
  const tenantId = accessContext.status === 'resolved' ? accessContext.scopeId : null;
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState<Row | null | undefined>();
  const spec =
    catalogs[kind] ?? (catalogs['membership-packages'] as NonNullable<(typeof catalogs)[string]>);
  const base = `${associationPath(tenantId ?? '')}/${kind}`;
  const resource = useResource<Row>(tenantId ? base : null, { page, pageSize: 20 });
  const items = rows(resource.data?.items ?? []);
  const definitions = useResource<BenefitDefinition[]>(
    kind === 'membership-packages' ? benefitApi + '/membership-benefit-definitions' : null,
  );
  const PackageForm = kind === 'membership-packages' ? MembershipBenefitForm : RecordForm;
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
      {kind === 'membership-packages' ? <ResourceFeedback {...definitions} /> : null}
      <Button disabled={!resource.writable} onClick={() => setEditing(null)}>
        Thêm {spec.title.toLowerCase()}
      </Button>
      {items.length === 0 && !resource.loading ? <Alert>Chưa có thông tin.</Alert> : null}
      {items.map((r) => (
        <RecordPanel key={text(r, spec.id)} title={text(r, 'name') || text(r, 'benefitName')}>
          <RecordFacts
            value={r}
            fields={{
              status: 'Trạng thái',
              ...Object.fromEntries(spec.fields.map((f) => [f.key, f.label])),
            }}
          />
          {kind === 'membership-packages' ? (
            <PackageBenefitPreview
              limits={(r.benefitLimits ?? []) as BenefitLimit[]}
              definitions={definitions.data ?? []}
            />
          ) : null}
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
          </div>
        </RecordPanel>
      ))}
      {resource.data ? (
        <PageControls
          page={page}
          total={Number((resource.data as Row).total)}
          onPage={setPage}
          disabled={resource.loading || resource.busy}
        />
      ) : null}
      {editing !== undefined ? (
        <RecordPanel title="Cập nhật">
          <PackageForm
            definitions={definitions.data ?? []}
            key={editing ? text(editing, spec.id) : 'new'}
            fields={spec.fields.map((field) =>
              field.key === 'billingCycle' && editing?.billingCycle
                ? {
                    ...field,
                    options: {
                      [String(editing.billingCycle)]:
                        editing.billingCycle === 'YEARLY' ? 'Theo năm' : 'Theo tháng',
                    },
                  }
                : field,
            )}
            initial={editing ?? {}}
            busy={!resource.writable || (kind === 'membership-packages' && !definitions.writable)}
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
