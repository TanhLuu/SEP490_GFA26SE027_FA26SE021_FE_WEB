import { ApplicationShell } from '../ApplicationShell';

/** SUPER_ADMIN application area (`/admin/*`). Platform navigation arrives with the Platform feature. */
export function SuperAdminLayout() {
  return <ApplicationShell areaLabel="Quản trị nền tảng" />;
}
