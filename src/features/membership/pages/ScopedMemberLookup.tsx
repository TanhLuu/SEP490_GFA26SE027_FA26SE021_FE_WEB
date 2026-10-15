import { useNavigate } from 'react-router';
import { RecordPanel } from '@/shared/ui/RecordView';
import { NamedRecordForm as RecordForm } from '@/features/directory/components/NamedRecordForm';
export function ScopedMemberLookup({ offers = false }: { offers?: boolean }) {
  const navigate = useNavigate();
  return (
    <div className="w-full max-w-3xl">
      <RecordPanel title={offers ? 'Ưu đãi hội viên' : 'Yêu cầu thay đổi hội viên'}>
        <p className="mb-4">Chọn hội viên để xem dữ liệu trong phạm vi hiệp hội.</p>
        <RecordForm
          fields={[{ key: 'membershipId', label: 'Hội viên', kind: 'reference', required: true }]}
          onSave={(f) => {
            void navigate(
              `/association/memberships/${f.membershipId}?section=${offers ? 'offers' : 'change-requests'}`,
            );
          }}
          label="Mở hội viên"
        />
      </RecordPanel>
    </div>
  );
}
