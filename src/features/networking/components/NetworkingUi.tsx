import type { ReactNode } from 'react';
import { useCompanyName } from '../model/ownerScope';

export function CompanyName({
  tenantId,
  companyId,
  own,
}: {
  tenantId: string;
  companyId: string;
  own?: string;
}) {
  return <>{useCompanyName(tenantId, companyId, own)}</>;
}

/** A visible explanation for features the Backend contract does not (yet) provide. */
export function ContractGap({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="rounded-md border border-dashed border-border-strong bg-subtle p-4 text-body text-fg-secondary">
      <p className="font-semibold text-fg">{title}</p>
      <div className="mt-1">{children}</div>
    </div>
  );
}
