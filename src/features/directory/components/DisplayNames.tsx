import { useCallback, useContext, useMemo, type ReactNode } from 'react';
import { useAuth } from '@/core/auth';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import { RecordFacts } from '@/shared/ui/RecordView';
import { text, type Row } from '@/shared/types/records';
import {
  createNameResolver,
  entityLabels,
  providedName,
  referenceKinds,
  type EntityKind,
} from '../model/displayNames';
import { Names } from '../model/nameResolverContext';

export function DisplayNamesProvider({ children }: { children: ReactNode }) {
  const { account, accessContext } = useAuth();
  const scopeId = accessContext.status === 'resolved' ? accessContext.scopeId : null;
  const scopeType = accessContext.status === 'resolved' ? accessContext.scopeType : '';
  const role = accessContext.status === 'resolved' ? accessContext.role : undefined;
  const accountId = account?.id ?? '';
  const accountName = account?.displayName ?? '';
  const resolve = useMemo(
    () => createNameResolver({ accountId, accountName, scopeId, scopeType, role }),
    [accountId, accountName, scopeId, scopeType, role],
  );
  return <Names.Provider value={resolve}>{children}</Names.Provider>;
}
export function EntityName({
  kind,
  id,
  name,
}: {
  kind: EntityKind;
  id?: string | null;
  name?: string | null;
}) {
  const resolve = useContext(Names);
  const readable = name && name !== id ? name : null;
  const load = useCallback(
    async () => ({
      resolve,
      kind,
      id,
      value: readable || !id || !resolve ? readable : await resolve(kind, id),
    }),
    [resolve, kind, id, readable],
  );
  const resource = useAsyncResource(load);
  if (!id && !name) return <>—</>;
  if (name && name !== id) return <>{name}</>;
  return (
    <>
      {resource.status === 'success' &&
      resource.data?.resolve === resolve &&
      resource.data.kind === kind &&
      resource.data.id === id &&
      resource.data.value
        ? resource.data.value
        : resource.status === 'loading'
          ? 'Đang tải tên…'
          : `Chưa có tên ${entityLabels[kind]}`}
    </>
  );
}
const technicalIds = new Set([
  'invitationId',
  'applicationId',
  'subscriptionId',
  'billingInvoiceId',
  'invoiceId',
  'contactId',
  'benefitId',
]);
/** IDs remain in the record for mutations and links; only the presentation uses names. */
export function NamedRecordFacts({
  value,
  fields,
}: {
  value: Row;
  fields: Record<string, string>;
}) {
  return (
    <RecordFacts
      value={value}
      fields={Object.fromEntries(Object.entries(fields).filter(([key]) => !technicalIds.has(key)))}
      renderValue={(key) =>
        referenceKinds[key] ? (
          <EntityName
            kind={referenceKinds[key]}
            id={text(value, key)}
            name={providedName(value, key)}
          />
        ) : (
          text(value, key)
        )
      }
    />
  );
}
