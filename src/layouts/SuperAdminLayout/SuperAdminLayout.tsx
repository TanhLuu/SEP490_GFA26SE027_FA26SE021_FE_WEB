import { platformAdminNavigation } from '@/features/platform';
import { ApplicationShell } from '../ApplicationShell';

/** SUPER_ADMIN application area (`/admin/*`). */
export function SuperAdminLayout() {
  return <ApplicationShell areaLabel="Quản trị nền tảng" navigation={platformAdminNavigation} />;
}
