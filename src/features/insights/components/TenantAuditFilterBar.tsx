import { AuditFilterBar, type AuditFilterBarProps } from './AuditFilterBar';

/** Association filters use the unified compact filter bar with tenant-specific terminology. */
export function TenantAuditFilterBar(props: AuditFilterBarProps) {
  return <AuditFilterBar {...props} isTenant />;
}
