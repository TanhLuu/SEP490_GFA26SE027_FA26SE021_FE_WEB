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
export interface AiModelUsage {
  providerCode: string;
  modelCode: string;
  displayName: string;
  requests: number;
  succeeded: number;
  failed: number;
  inputTokens: number;
  outputTokens: number;
  totalTokens: number;
}
export interface AiStatistics {
  models: AiModelUsage[];
  accountedTokensAllTime: number;
}
export interface TokenUsage extends AiStatistics {
  policyConfigured: boolean;
  tenantId: string;
  daily: TokenPeriod;
  monthly: TokenPeriod;
}
export interface AiConnectionResult {
  success: boolean;
  code: string;
  providerCode: string;
  modelCode: string | null;
  modelAvailable: boolean | null;
  checkedAt: string;
}
export interface AiTenantModelPolicy {
  tenantId: string;
  aiModels: { providerCode: string; modelCode: string }[] | null;
  sourcePlanVersionId: string | null;
  effectiveUntil: string | null;
}
export const aiApi = {
  statistics: (signal: AbortSignal) =>
    apiRequest<AiStatistics>(`${AI_ADMIN}/statistics`, { authenticated: true, signal }),
  modelPolicy: (tenant: string, signal: AbortSignal) =>
    apiRequest<AiTenantModelPolicy>(
      `${AI_ADMIN}/tenants/${encodeURIComponent(tenant)}/model-policy`,
      { authenticated: true, signal },
    ),
  testConnection: (
    kind: 'providers' | 'models',
    code: string,
    providerCode: string | undefined,
    signal: AbortSignal,
  ) =>
    apiRequest<AiConnectionResult>(`${AI_ADMIN}/${kind}/${encodeURIComponent(code)}/test`, {
      authenticated: true,
      replayOnUnauthorized: false,
      method: 'POST',
      body: providerCode ? { providerCode } : {},
      signal,
    }),
  providers: (signal: AbortSignal) =>
    apiRequest<AiProvider[]>(`${AI_ADMIN}/providers`, { authenticated: true, signal }),
  models: (signal: AbortSignal) =>
    apiRequest<AiModel[]>(`${AI_ADMIN}/models`, { authenticated: true, signal }),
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
    AI_ADMIN_PROVIDER_HAS_MODELS: 'Provider còn model. Hãy xóa các model chưa sử dụng trước.',
    AI_ADMIN_RESOURCE_IN_USE:
      'Không thể xóa vì đã có lịch sử sử dụng hoặc dữ liệu đang tham chiếu. Bạn có thể tắt cấu hình.',
    AI_ADMIN_PACKAGE_REFERENCE:
      'Provider/model đang được tham chiếu trong phiên bản gói. Không thể xóa.',
    AI_ADMIN_MODEL_NOT_FOUND: 'Model không còn tồn tại. Hãy tải lại danh sách.',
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
