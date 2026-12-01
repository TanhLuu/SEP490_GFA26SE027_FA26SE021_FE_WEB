import { directoryApi } from '../api/directoryApi';
import { rows, text, row, type Row } from '@/shared/types/records';
import { createCompanyNameLookup } from './companyNameLookup';
import { createBatchNameLookup } from './batchNameLookup';

export type EntityKind = 'tenant' | 'company' | 'package' | 'membership' | 'role' | 'account';
export interface NameScope {
  accountId: string;
  accountName: string;
  scopeId: string | null;
  scopeType: string;
  /** IAM role in the scope; association staff (CUSTOM) cannot read the member directory. */
  role?: string;
}
export const entityLabels: Record<EntityKind, string> = {
  tenant: 'hiệp hội',
  company: 'doanh nghiệp',
  package: 'gói hội viên',
  membership: 'hội viên',
  role: 'vai trò',
  account: 'nhân sự',
};
export const referenceKinds: Record<string, EntityKind> = {
  tenantId: 'tenant',
  companyId: 'company',
  packageId: 'package',
  membershipId: 'membership',
  accountId: 'account',
  roleId: 'role',
  fromCompanyId: 'company',
  toCompanyId: 'company',
};
export function providedName(value: Row, key: string): string | undefined {
  const names: Record<string, string> = {
    tenantId: 'tenantName',
    companyId: 'companyName',
    packageId: 'packageName',
    membershipId: 'companyName',
    accountId: 'accountName',
    roleId: 'roleName',
    fromCompanyId: 'fromCompanyName',
    toCompanyId: 'toCompanyName',
  };
  return (
    text(value, names[key] ?? '') ||
    (key === 'accountId' ? text(value, 'fullName') : '') ||
    undefined
  );
}
/** Cache belongs to one authenticated scope and is destroyed when the account/scope changes. */
export function createNameResolver(scope: NameScope) {
  const pending = new Map<string, Promise<string | null>>();
  const companyName = createCompanyNameLookup();
  const staffCompanyName = createBatchNameLookup(async (ids) => {
    const result = await directoryApi.associationCompanyNames(scope.scopeId ?? '', ids);
    return new Map(result.map((item) => [item.companyId, item.displayName]));
  });
  const tenantName = createBatchNameLookup(async (ids) => {
    const result = await directoryApi.tenantNames(ids);
    return new Map(result.map((item) => [item.tenantId, item.displayName]));
  });
  const members = () => {
    const key = 'member-directory';
    let work = directories.get(key);
    if (!work) {
      work = (async () => {
        const all: Row[] = [];
        for (let page = 1; page <= 100; page++) {
          const result = await directoryApi.memberships(scope.scopeType, scope.scopeId ?? '', page);
          all.push(...rows(result.items));
          if (all.length >= Number(result.total) || rows(result.items).length === 0) break;
        }
        return all;
      })();
      directories.set(key, work);
      void work.catch(() => directories.delete(key));
    }
    return work;
  };
  const directories = new Map<string, Promise<Row[]>>();
  async function load(kind: EntityKind, id: string): Promise<string | null> {
    if (kind === 'account') return id === scope.accountId ? scope.accountName : null;
    if (kind === 'tenant') {
      if (scope.scopeType === 'PLATFORM') {
        return tenantName(id);
      }
      const profile =
        scope.scopeType === 'TENANT' && scope.scopeId === id
          ? await directoryApi
              .ownTenantProfile(id)
              .catch(() => directoryApi.associationBranding(id))
          : await directoryApi.associationBranding(id);
      return text(profile, 'displayName') || null;
    }
    if (kind === 'role') {
      const role = await directoryApi.role(id);
      return text(role, 'name') || null;
    }
    if (kind === 'company' && scope.scopeType === 'PLATFORM') {
      return companyName(id);
    }
    if (!scope.scopeId) return null;
    if (kind === 'company') {
      if (scope.scopeType === 'TENANT' && scope.role === 'CUSTOM') return staffCompanyName(id);
      if (scope.scopeType === 'COMPANY' && id === scope.scopeId) {
        const profile = await directoryApi.ownCompany(id);
        const company = row(profile.company ?? profile);
        return text(company, 'displayName') || text(company, 'legalName') || null;
      }
      return (
        text((await members()).find((x) => text(x, 'companyId') === id) ?? {}, 'companyName') ||
        null
      );
    }
    if (kind === 'package' && scope.scopeType === 'COMPANY')
      return (
        text((await members()).find((x) => text(x, 'packageId') === id) ?? {}, 'packageName') ||
        null
      );
    if (scope.scopeType !== 'TENANT') return null;
    const record = await directoryApi.associationRecord(scope.scopeId, kind, id);
    return text(record, kind === 'membership' ? 'companyName' : 'name') || null;
  }
  return (kind: EntityKind, id: string) => {
    const key = `${kind}:${id}`;
    let work = pending.get(key);
    if (!work) {
      work = load(kind, id).catch(() => {
        pending.delete(key);
        return null;
      });
      pending.set(key, work);
    }
    return work;
  };
}
