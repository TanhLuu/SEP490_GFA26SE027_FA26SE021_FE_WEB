import { useCallback, type ComponentProps } from 'react';
import { apiRequest } from '@/core/api';
import { useAuth } from '@/core/auth';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import { RecordForm } from '@/shared/ui/RecordForm';
import { Alert, Button } from '@/shared/ui';
import { rows, text, type Row } from '@/shared/types/records';
import { associationPath } from '@/features/membership/model/membershipContracts';

const references: Record<string, { path: string; id: string; name: string; label: string }> = {
  proposedPackageId: {
    path: 'membership-packages',
    id: 'packageId',
    name: 'name',
    label: 'Gói đề xuất',
  },
  membershipId: { path: 'memberships', id: 'membershipId', name: 'companyName', label: 'Hội viên' },
};
/** Selects readable catalog entries; the existing form still submits their original IDs. */
export function NamedRecordForm(props: ComponentProps<typeof RecordForm>) {
  const { accessContext } = useAuth();
  const tenantId =
    accessContext.status === 'resolved' && accessContext.scopeType === 'TENANT'
      ? accessContext.scopeId
      : null;
  const keys = tenantId
    ? props.fields
        .filter((f) => references[f.key])
        .map((f) => f.key)
        .sort()
        .join(',')
    : '';
  const initialReferences = JSON.stringify(
    Object.fromEntries(
      keys
        .split(',')
        .filter(Boolean)
        .map((key) => [key, props.initial?.[key] ?? null]),
    ),
  );
  const load = useCallback(
    async (signal: AbortSignal) => {
      const retained = JSON.parse(initialReferences) as Record<string, unknown>;
      const options: Record<string, Record<string, string> | null> = {};
      await Promise.all(
        keys
          .split(',')
          .filter(Boolean)
          .map(async (key) => {
            const spec = references[key];
            if (!spec) return;
            try {
              const records: Row[] = [];
              for (let page = 1; page <= 100; page++) {
                const result = await apiRequest<Row>(
                  `${associationPath(tenantId ?? '')}/${spec.path}`,
                  { authenticated: true, signal, query: { page, pageSize: 100 } },
                );
                records.push(...rows(result.items));
                if (records.length >= Number(result.total) || rows(result.items).length === 0)
                  break;
              }
              options[key] = Object.fromEntries(
                records
                  .filter(
                    (r) =>
                      (r.status !== 'INACTIVE' && r.status !== 'ARCHIVED') ||
                      retained[key] === r[spec.id],
                  )
                  .map((r) => [text(r, spec.id), text(r, spec.name) || 'Chưa có tên']),
              );
            } catch (error) {
              if (signal.aborted) throw error;
              options[key] = null;
            }
          }),
      );
      return options;
    },
    [keys, tenantId, initialReferences],
  );
  const resource = useAsyncResource(load);
  if (keys && resource.status === 'loading' && !resource.data)
    return <p role="status">Đang tải danh sách lựa chọn…</p>;
  if (keys && resource.status === 'error')
    return (
      <Alert>
        Không thể tải danh sách lựa chọn.{' '}
        <Button variant="outline" onClick={resource.reload}>
          Thử lại
        </Button>
      </Alert>
    );
  const fields = props.fields.map((field) => {
    const spec = references[field.key];
    return spec && keys
      ? { ...field, label: spec.label, options: resource.data?.[field.key] ?? {} }
      : field;
  });
  const unavailable = props.fields.filter((field) => resource.data?.[field.key] === null);
  const blocked = unavailable.some((field) => field.required || props.initial?.[field.key]);
  return (
    <>
      {unavailable.length ? (
        <Alert>
          Chưa tải được{' '}
          {unavailable.map((field) => references[field.key]?.label.toLowerCase()).join(', ')}.{' '}
          <Button variant="outline" onClick={resource.reload}>
            Thử lại
          </Button>
        </Alert>
      ) : null}
      <RecordForm
        {...props}
        fields={fields}
        busy={props.busy || blocked || (!!keys && resource.status === 'loading')}
      />
    </>
  );
}
