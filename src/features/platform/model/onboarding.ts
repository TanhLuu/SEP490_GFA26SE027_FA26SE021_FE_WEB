import type { StatusTone } from '@/shared/ui';
import type { OnboardingProgress, OnboardingStep } from './contracts';

export type OnboardingViewer = 'admin' | 'association';

interface StepCopy {
  label: string;
  tone: StatusTone;
  /** Position in ONBOARDING_STAGES. */
  stage: number;
  /** Who has to act next. */
  waitingFor: string;
  text: Record<OnboardingViewer, string>;
}

export const ONBOARDING_STAGES = [
  'Hồ sơ pháp lý',
  'Xét duyệt',
  'Chọn gói',
  'Thanh toán',
  'Kích hoạt',
] as const;

const ASSOCIATION_ADMIN = 'Quản trị hiệp hội';

const STEPS: Record<OnboardingStep, StepCopy> = {
  AWAITING_DOCUMENTS: {
    label: 'Chờ nộp hồ sơ',
    tone: 'warning',
    stage: 0,
    waitingFor: ASSOCIATION_ADMIN,
    text: {
      admin: 'Quản trị hiệp hội cần nộp hồ sơ pháp lý để nền tảng duyệt.',
      association:
        'Tải giấy tờ ở mục “Giấy tờ cần nộp” rồi bấm “Gửi hồ sơ”. Sau khi hồ sơ được duyệt, bạn mới chọn gói và thanh toán.',
    },
  },
  NEEDS_SUPPLEMENT: {
    label: 'Cần bổ sung hồ sơ',
    tone: 'warning',
    stage: 0,
    waitingFor: ASSOCIATION_ADMIN,
    text: {
      admin: 'Đã yêu cầu bổ sung. Quản trị hiệp hội cần sửa giấy tờ rồi gửi lại.',
      association: 'Bổ sung giấy tờ theo lý do bên dưới rồi bấm “Gửi hồ sơ” để được duyệt lại.',
    },
  },
  DOCUMENTS_REJECTED: {
    label: 'Hồ sơ bị từ chối',
    tone: 'danger',
    stage: 0,
    waitingFor: ASSOCIATION_ADMIN,
    text: {
      admin: 'Hồ sơ đã bị từ chối. Quản trị hiệp hội cần nộp một hồ sơ mới.',
      association: 'Hồ sơ trước đã đóng. Tải giấy tờ đúng để lập hồ sơ mới rồi bấm “Gửi hồ sơ”.',
    },
  },
  AWAITING_REVIEW: {
    label: 'Chờ duyệt hồ sơ',
    tone: 'info',
    stage: 1,
    waitingFor: 'Quản trị nền tảng',
    text: {
      admin: 'Hiệp hội đã gửi hồ sơ pháp lý. Xem giấy tờ và quyết định để hiệp hội đi tiếp.',
      association: 'Bạn chưa cần làm gì. Nền tảng đang xem hồ sơ và sẽ thông báo khi có kết quả.',
    },
  },
  AWAITING_PLAN: {
    label: 'Chờ chọn gói',
    tone: 'warning',
    stage: 2,
    waitingFor: ASSOCIATION_ADMIN,
    text: {
      admin: 'Hồ sơ đã được duyệt. Quản trị hiệp hội cần chọn gói dịch vụ.',
      association: 'Hồ sơ đã được duyệt. Chọn gói dịch vụ để tiếp tục.',
    },
  },
  AWAITING_PAYMENT: {
    label: 'Chờ thanh toán',
    tone: 'warning',
    stage: 3,
    waitingFor: ASSOCIATION_ADMIN,
    text: {
      admin: 'Hiệp hội đã chọn gói. Quản trị hiệp hội cần thanh toán kỳ đầu.',
      association: 'Bạn đã chọn gói. Thanh toán kỳ đầu để hệ thống kích hoạt hiệp hội.',
    },
  },
  ACTIVATING: {
    label: 'Đang kích hoạt',
    tone: 'info',
    stage: 4,
    waitingFor: 'Hệ thống',
    text: {
      admin: 'Đã nhận thanh toán. Hệ thống đang tự kích hoạt hiệp hội, bạn chưa cần làm gì.',
      association:
        'Hệ thống đã nhận thanh toán. Bạn không cần thanh toán lại. Hiệp hội đang được kích hoạt, thường mất dưới một phút.',
    },
  },
  ACTIVATION_DELAYED: {
    label: 'Kích hoạt chậm',
    tone: 'warning',
    stage: 4,
    waitingFor: 'Hệ thống',
    text: {
      admin:
        'Đã nhận thanh toán nhưng kích hoạt lâu hơn bình thường. Hệ thống vẫn tự thử lại; bạn có thể thử ngay.',
      association:
        'Hệ thống đã nhận thanh toán. Bạn không cần thanh toán lại. Kích hoạt đang lâu hơn bình thường; hệ thống vẫn tự thử lại.',
    },
  },
};

export const onboardingStep = (progress: OnboardingProgress): StepCopy => STEPS[progress.step];
