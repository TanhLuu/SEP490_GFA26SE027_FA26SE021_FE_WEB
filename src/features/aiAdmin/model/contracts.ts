import { apiRequest, platformTenantPath } from '@/core/api';
import { getErrorMessage, type AppError } from '@/core/errors';
import type { FormField } from '@/shared/ui/ManagementControls';

export const AI_ADMIN = platformTenantPath('/api/admin/platform/ai');
export interface AiProvider {
  id: string;
  code: string;
  displayName: string;
  providerKind: 'LOCAL' | 'REMOTE';
  adapterType: 'OPENAI_COMPATIBLE';
  baseUrl: string;
  secretReference: string | null;
  isEnabled: boolean;
  createdAt: string;
  updatedAt: string;
}
export interface AiModel {
  id: string;
  providerId: string;
  code: string;
  displayName: string;
  providerModelName: string;
  modelKind: 'CHAT' | 'EMBEDDING';
  contextWindow: number | null;
  maxOutputTokens: number | null;
  isEnabled: boolean;
  createdAt: string;
  updatedAt: string;
}
export interface AiTenant {
  tenantId: string;
  defaultProviderCode: string | null;
  defaultModelCode: string | null;
  isEnabled: boolean;
  maxOutputTokens: number | null;
  dailyTotalTokenBudget: number | null;
  monthlyTotalTokenBudget: number | null;
  createdAt: string;
  updatedAt: string;
}
export interface TokenPeriod {
  periodStart: string;
  periodEnd: string;
  budget: number | null;
  usedTokens: number;
  reservedTokens: number;
  remainingTokens: number | null;
  unlimited: boolean;
  resetAt: string;
}
export interface TokenUsage {
  tenantId: string;
  daily: TokenPeriod;
  monthly: TokenPeriod;
}
export const aiApi = {
  providers: (signal: AbortSignal) =>
    apiRequest<AiProvider[]>(`${AI_ADMIN}/providers`, { authenticated: true, signal }),
  models: (signal: AbortSignal) =>
    apiRequest<AiModel[]>(`${AI_ADMIN}/models`, { authenticated: true, signal }),
  configuration: (tenant: string, signal: AbortSignal) =>
    apiRequest<AiTenant>(`${AI_ADMIN}/tenants/${encodeURIComponent(tenant)}/configuration`, {
      authenticated: true,
      signal,
    }),
  usage: (tenant: string, signal: AbortSignal) =>
    apiRequest<TokenUsage>(`${AI_ADMIN}/tenants/${encodeURIComponent(tenant)}/token-usage`, {
      authenticated: true,
      signal,
    }),
};
export function aiError(error: AppError) {
  const messages: Record<string, string> = {
    AI_ADMIN_NOT_CONFIGURED: 'Kết nối quản trị AI chưa được cấu hình tại Backend.',
    AI_ADMIN_UNAVAILABLE: 'Không thể kết nối dịch vụ AI. Vui lòng thử lại.',
    AI_ADMIN_DEFAULTS_INVALID:
      'Chọn provider và model hợp lệ; khi bật AI cần model CHAT và provider đang hoạt động.',
    AI_ADMIN_HISTORICAL_IDENTITY_CONFLICT:
      'Provider/model đã có lịch sử sử dụng. Tạo mã mới nếu muốn đổi định danh vận hành.',
    AI_ADMIN_PROVIDER_CONFIGURATION_INVALID:
      'Địa chỉ provider chưa hợp lệ. Provider từ xa phải sử dụng HTTPS.',
    AI_ADMIN_PROVIDER_NOT_FOUND: 'Provider không tồn tại. Tải lại danh sách provider.',
  };
  return (error.code ? messages[error.code] : undefined) ?? getErrorMessage(error);
}
export const codeField: FormField = {
  key: 'code',
  label: 'Mã định danh',
  required: true,
  max: 64,
  validate: (v) =>
    /^[A-Za-z0-9._:-]{1,64}$/.test(v) ? undefined : 'Chỉ dùng chữ, số và các ký tự . _ : -.',
};
export const enabledField: FormField = {
  key: 'isEnabled',
  label: 'Trạng thái vận hành',
  required: true,
  options: { true: 'Bật', false: 'Tắt' },
};
export const outputField: FormField = {
  key: 'maxOutputTokens',
  label: 'Token đầu ra tối đa mỗi yêu cầu',
  kind: 'number',
  min: 1,
  maxValue: 2147483647,
  hint: 'Để trống: không đặt giới hạn tại cấu hình này; vẫn áp dụng giới hạn model và ngân sách.',
};
export function providerFields(editing: boolean): FormField[] {
  return [
    ...(editing ? [] : [codeField]),
    { key: 'displayName', label: 'Tên provider', required: true, max: 128 },
    {
      key: 'providerKind',
      label: 'Loại provider',
      required: true,
      options: { LOCAL: 'Local / Ollama', REMOTE: 'Từ xa' },
    },
    {
      key: 'adapterType',
      label: 'Giao thức',
      required: true,
      options: { OPENAI_COMPATIBLE: 'OpenAI Compatible' },
    },
    {
      key: 'baseUrl',
      label: 'Địa chỉ API provider',
      required: true,
      max: 512,
      hint: 'Ví dụ Ollama có /v1; provider từ xa phải dùng HTTPS.',
      validate: (v) => {
        try {
          const u = new URL(v);
          return ['http:', 'https:'].includes(u.protocol) &&
            !u.username &&
            !u.password &&
            !u.search &&
            !u.hash
            ? undefined
            : 'Địa chỉ không hợp lệ.';
        } catch {
          return 'Địa chỉ không hợp lệ.';
        }
      },
    },
    {
      key: 'secretReference',
      label: 'Tham chiếu khóa truy cập',
      max: 255,
      hint: 'Chỉ nhập env://TEN_BIEN_MOI_TRUONG; không nhập API key thật. Để trống sẽ bỏ tham chiếu.',
      validate: (v) =>
        /^env:\/\/[A-Za-z_][A-Za-z0-9_]{0,248}$/.test(v)
          ? undefined
          : 'Dùng định dạng env://TEN_BIEN_MOI_TRUONG.',
    },
    enabledField,
  ];
}
export function modelFields(providers: AiProvider[], editing: boolean): FormField[] {
  return [
    ...(editing
      ? []
      : [
          codeField,
          {
            key: 'providerCode',
            label: 'Provider',
            required: true,
            options: Object.fromEntries(providers.map((p) => [p.code, p.displayName])),
          },
        ]),
    { key: 'displayName', label: 'Tên model', required: true, max: 128 },
    { key: 'providerModelName', label: 'Tên model tại provider', required: true, max: 128 },
    {
      key: 'modelKind',
      label: 'Loại model',
      required: true,
      options: { CHAT: 'CHAT', EMBEDDING: 'EMBEDDING' },
    },
    {
      key: 'contextWindow',
      label: 'Cửa sổ ngữ cảnh (token)',
      kind: 'number',
      min: 1,
      maxValue: 2147483647,
    },
    outputField,
    enabledField,
  ];
}
export const bodyWithEnabled = (v: Record<string, string | number | null>) => ({
  ...v,
  isEnabled: v.isEnabled === 'true',
});
export const budgetFields: FormField[] = [
  outputField,
  {
    key: 'dailyTotalTokenBudget',
    label: 'Ngân sách token mỗi ngày (UTC)',
    kind: 'number',
    min: 1,
    hint: 'Để trống: không đặt ngân sách ngày; tính cả input và output.',
  },
  {
    key: 'monthlyTotalTokenBudget',
    label: 'Ngân sách token mỗi tháng (UTC)',
    kind: 'number',
    min: 1,
    hint: 'Để trống: không đặt ngân sách tháng; chỉnh hạn mức không reset token đã dùng.',
  },
  enabledField,
];
