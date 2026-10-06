import { ApplicationShell } from '../ApplicationShell';

/**
 * ASSOCIATION_ADMIN application area (`/association/*`). Association navigation arrives with the
 * Association features; custom staff access will be filtered by effective permissions here.
 */
export function AssociationLayout() {
  return <ApplicationShell areaLabel="Hiệp hội" />;
}
