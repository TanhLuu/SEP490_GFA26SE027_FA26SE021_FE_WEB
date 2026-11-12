import { PayoutRequestQueue } from '@/features/payment';
import { PageHeader } from '@/shared/ui';
import { ManagementWorkspace } from '@/shared/ui/ManagementWorkspace';

/** `/admin/association-payout-requests`: receiving accounts associations submit for review. */
export function PayoutRequestsPage() {
  return (
    <ManagementWorkspace
      category="Hiệp hội"
      icon="association"
      header={
        <PageHeader
          title="Duyệt tài khoản nhận tiền"
          description="Tài khoản ngân hàng hiệp hội khai báo, đối chiếu với PayOS trước khi được nhận tiền."
        />
      }
    >
      <PayoutRequestQueue />
    </ManagementWorkspace>
  );
}
