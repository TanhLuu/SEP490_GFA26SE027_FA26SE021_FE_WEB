import { Alert } from '@/shared/ui';
import { useAssociationAvailability } from '../model/useAssociationAvailability';
export function AssociationAvailabilityNotice({ tenantId }: { tenantId: string }) {
  const resource = useAssociationAvailability(tenantId);
  return resource.data?.status === 'SUSPENDED' ? (
    <Alert tone="warning">
      Hiệp hội đang tạm đình chỉ. Bạn vẫn xem được thông tin hội viên và hóa đơn; hoạt động tại các
      hiệp hội khác không bị ảnh hưởng.
    </Alert>
  ) : null;
}
