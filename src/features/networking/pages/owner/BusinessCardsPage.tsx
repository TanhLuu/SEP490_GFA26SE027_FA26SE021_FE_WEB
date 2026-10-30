import { PageHeader, Panel } from '@/shared/ui';
import { PersonalBusinessCard } from '../../components/PersonalBusinessCard';

export function BusinessCardsPage() {
  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-6">
      <PageHeader title="Danh thiếp" description="Chia sẻ thông tin doanh nghiệp bằng mã QR." />
      <div>
        <PersonalBusinessCard />
      </div>
      <Panel title="Quét danh thiếp đối tác">
        <p className="text-body text-fg-secondary">
          Mở ứng dụng BizConnect trên điện thoại và chọn “Quét QR danh thiếp” để xem thông tin đối
          tác và gửi lời mời kết nối.
        </p>
      </Panel>
    </div>
  );
}
