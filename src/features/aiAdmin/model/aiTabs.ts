import type { IconName } from '@/shared/ui';

export type AiTab = 'providers' | 'statistics' | 'engagement';

/** Tabs of the AI administration workspace: route, tab label and page heading. */
export const AI_TABS: Record<
  AiTab,
  { to: string; icon: IconName; label: string; title: string; description: string }
> = {
  providers: {
    to: '/admin/ai/providers',
    icon: 'ai',
    label: 'Cấu hình AI',
    title: 'Cấu hình AI',
    description:
      'Quản lý provider/model và chọn cặp mô hình dùng chung; gói chỉ quản lý quyền và số lượt.',
  },
  statistics: {
    to: '/admin/ai/statistics',
    icon: 'compass',
    label: 'Thống kê sử dụng',
    title: 'Thống kê sử dụng AI',
    description: 'Theo dõi yêu cầu thành công, lỗi và lượt sử dụng theo hiệp hội.',
  },
  engagement: {
    to: '/admin/ai/engagement-models',
    icon: 'sparkles',
    label: 'Mô hình phân loại hội viên',
    title: 'Mô hình phân loại hội viên',
    description:
      'Huấn luyện và quản lý phiên bản hồi quy logistic, ngưỡng gắn cờ và lịch tự phân loại hội viên có khả năng không gia hạn.',
  },
};
