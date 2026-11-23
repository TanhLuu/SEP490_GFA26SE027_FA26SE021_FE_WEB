import type { IconName } from '@/shared/ui';

export type AiTab = 'providers' | 'policy' | 'statistics' | 'engagement';

/** Tabs of the AI administration workspace: route, tab label and page heading. */
export const AI_TABS: Record<
  AiTab,
  { to: string; icon: IconName; label: string; title: string; description: string }
> = {
  providers: {
    to: '/admin/ai/providers',
    icon: 'ai',
    label: 'Nhà cung cấp và mô hình',
    title: 'Nhà cung cấp và mô hình AI',
    description: 'Quản lý nhà cung cấp và mô hình AI của hệ thống.',
  },
  policy: {
    to: '/admin/ai/policy',
    icon: 'shield',
    label: 'Chính sách AI',
    title: 'Chính sách AI',
    description:
      'Cách trả lời, độ dài câu trả lời, trí nhớ hội thoại, dùng lại câu trả lời và chuyển mô hình khi lỗi.',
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
      'Huấn luyện, chọn mô hình LR/RF, ngưỡng gắn cờ và lịch tự phân loại hội viên có khả năng không gia hạn.',
  },
};
