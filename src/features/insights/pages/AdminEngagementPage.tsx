import { Link } from 'react-router';
import { Alert, PageHeader, Panel } from '@/shared/ui';
export function AdminEngagementPage() {
  return (
    <div className="space-y-5">
      <PageHeader
        title="Gợi ý chăm sóc hội viên"
        description="Tổng hợp sự việc được ghi nhận và gợi ý cách hỗ trợ, không chấm điểm hay phân nhóm nguy cơ."
      />
      <Panel>
        <div className="space-y-4 p-5 text-fg-secondary">
          <p>
            Dữ liệu gồm tham dự sự kiện, khảo sát/bình chọn, bài giao thương và đối tác mới chấp
            nhận kết nối. Hoạt động đăng nhập không được sử dụng.
          </p>
          <p>
            AI nêu sự việc có trong số liệu và gợi ý hỗ trợ để AA xem xét. Không suy đoán mức quan
            tâm, ý định gia hạn hoặc tình hình kinh doanh của hội viên.
          </p>
          <Alert tone="info">
            SA quản lý model, nhà cung cấp, quyền và hạn mức AI. Không có cấu hình điểm, trọng số
            hoặc ngưỡng nguy cơ cho trang này.
          </Alert>
          <Link to="/admin/ai/providers" className="font-medium text-primary hover:underline">
            Mở quản lý AI
          </Link>
        </div>
      </Panel>
    </div>
  );
}
