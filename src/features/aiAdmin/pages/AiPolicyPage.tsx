import { ManagementWorkspace } from '@/shared/ui/ManagementWorkspace';
import { PageHeader } from '@/shared/ui';
import { UsagePolicyPanel } from '../components/UsagePolicyPanel';

export function AiPolicyPage() {
  return (
    <ManagementWorkspace
      category="Quản trị AI"
      icon="ai"
      header={
        <PageHeader
          title="Chính sách AI"
          description="Cách trả lời, độ dài câu trả lời, trí nhớ hội thoại, dùng lại câu trả lời và chuyển mô hình khi lỗi."
        />
      }
    >
      <UsagePolicyPanel />
    </ManagementWorkspace>
  );
}
