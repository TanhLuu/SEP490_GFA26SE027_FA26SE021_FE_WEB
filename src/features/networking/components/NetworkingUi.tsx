import { useCompanyName } from '../model/ownerScope';

export function CompanyName({
  tenantId,
  companyId,
  own,
  name,
}: {
  tenantId: string;
  companyId: string;
  own?: string;
  name?: string | null;
}) {
  return <>{useCompanyName(tenantId, companyId, own, name)}</>;
}
