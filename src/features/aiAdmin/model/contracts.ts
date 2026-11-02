import { apiRequest, platformTenantPath } from '@/core/api';
import { getErrorMessage, type AppError } from '@/core/errors';
import type { FormField } from '@/shared/ui/ManagementControls';

export const AI_ADMIN = platformTenantPath('/api/admin/platform/ai');
export interface AiProvider {
  id: string;
  code: string;
  displayName: string;
  baseUrl: string;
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

export interface AiModelUsage {
  providerCode: string;
  modelCode: string;
  displayName: string;
  requests: number;
  succeeded: number;
  failed: number;
}
export interface AiStatistics {
  models: AiModelUsage[];
}
/** Super Admin choices. Generation budgets are server-owned and reported in `serverLimits`. */
export interface AiUsageConfiguration {
  answerStyle: 'CONCISE' | 'STANDARD' | 'DETAILED';
  questionMaxChars: number;
  matchingRequestsPerCompanyMinute: number;
  modelMaxConcurrency: number;
  cacheEnabled: boolean;
  cacheSeconds: number;
  maxFailovers: number;
}
/** Read-only limits configured on the AI server. */
export interface AiServerLimits {
  chatOutputTokens: number;
  summaryOutputTokens: number;
  matchingOutputTokens: number;
  engagementOutputTokens: number;
  dialogueOutputTokens: number;
  planningOutputTokens: number;
  clarificationOutputTokens: number;
  contextMaxChars: number;
  historyMaxChars: number;
}
export interface AiUsageRevision {
  version: number;
  configuration: AiUsageConfiguration;
  actorAccountId: string | null;
  createdAt: string | null;
}
export interface AiUsagePolicy {
  current: AiUsageRevision;
  serverLimits?: AiServerLimits | null;
  source?: string;
  limitRule?: string;
  duplicate?: boolean;
}
export interface AiTenantUsage {
  tenantId: string;
  periodStart: string;
  periodEnd: string;
  analysesUsed: number;
  analysesLimit: number;
  analysesRemaining: number;
  chatQuestionsUsed: number | null;
  succeeded: number;
  failed: number;
}
export interface AiConnectionResult {
  success: boolean;
  code: string;
  providerCode: string;
  modelCode: string | null;
  modelAvailable: boolean | null;
  modelKindSupported?: boolean | null;
  checkedAt: string;
}
export const aiApi = {
  usagePolicy: (signal: AbortSignal) =>
    apiRequest<AiUsagePolicy>(`${AI_ADMIN}/usage-policy`, { authenticated: true, signal }),
  updateUsagePolicy: (body: {
    requestId: string;
    expectedVersion: number;
    configuration: AiUsageConfiguration;
  }) =>
    apiRequest<AiUsagePolicy>(`${AI_ADMIN}/usage-policy`, {
      authenticated: true,
      replayOnUnauthorized: false,
      method: 'PUT',
      body,
    }),
  availableModels: (provider: string, signal: AbortSignal) =>
    apiRequest<{ success: boolean; code: string; models: string[] | null }>(
      `${AI_ADMIN}/providers/${encodeURIComponent(provider)}/available-models`,
      { authenticated: true, signal },
    ),
  statistics: (signal: AbortSignal) =>
    apiRequest<AiStatistics>(`${AI_ADMIN}/statistics`, { authenticated: true, signal }),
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
    apiRequest<AiTenantUsage>(`${AI_ADMIN}/tenants/${encodeURIComponent(tenant)}/usage`, {
      authenticated: true,
      signal,
    }),
};
export function aiError(error: AppError) {
  const messages: Record<string, string> = {
    AI_USAGE_LIMIT_NOT_CONFIGURED:
      'Gói dịch vụ chưa có đủ hạn mức AI. Hãy cập nhật gói và đồng bộ quyền AI.',
    AI_USAGE_POLICY_NOT_CONFIGURED:
      'Chưa có chính sách AI hợp lệ trong hệ thống. Cần thiết lập chính sách trước khi sử dụng.',
    AI_USAGE_POLICY_OUTPUT_EXCEEDS_MODEL: 'Giới hạn đầu ra vượt khả năng của mô hình đang bật.',
    AI_USAGE_POLICY_INPUT_EXCEEDS_MODEL:
      'Độ dài câu hỏi và đầu ra vượt cửa sổ ngữ cảnh của mô hình.',
    AI_USAGE_POLICY_CONFLICT:
      'Chính sách vừa thay đổi hoặc mã thao tác bị trùng. Tải lại trước khi lưu tiếp.',
    AI_ADMIN_NOT_CONFIGURED: 'Kết nối quản trị AI chưa được cấu hình tại Backend.',
    AI_ADMIN_UNAVAILABLE: 'Không thể kết nối dịch vụ AI. Vui lòng thử lại.',
    AI_ADMIN_DEFAULTS_INVALID: 'Chọn nhà cung cấp và mô hình hội thoại đang bật.',
    AI_ADMIN_HISTORICAL_IDENTITY_CONFLICT:
      'Cấu hình đã có lịch sử sử dụng. Hãy tạo mô hình mới nếu cần đổi mô hình thực thi.',
    AI_ADMIN_PROVIDER_CONFIGURATION_INVALID: 'Địa chỉ API chưa hợp lệ.',
    AI_ADMIN_PROVIDER_HAS_MODELS:
      'Nhà cung cấp còn mô hình. Hãy xóa các mô hình chưa sử dụng trước.',
    AI_ADMIN_RESOURCE_IN_USE:
      'Không thể xóa vì đã có lịch sử sử dụng hoặc dữ liệu đang tham chiếu. Bạn có thể tắt cấu hình.',
    AI_ADMIN_PACKAGE_REFERENCE:
      'Nhà cung cấp hoặc mô hình đang được dùng trong gói dịch vụ nên không thể xóa.',
    AI_ADMIN_MODEL_KIND_ALREADY_CONFIGURED:
      'Mô hình này đã có cấu hình cho chức năng đã chọn. Hãy sửa cấu hình đó hoặc chọn chức năng khác.',
    AI_ADMIN_MODEL_KIND_UNSUPPORTED:
      'Mô hình không hỗ trợ chức năng đã chọn. Hãy chọn đúng Chat hoặc Embedding.',
    AI_ADMIN_CONFIGURATION_CONFLICT:
      'Cấu hình bị trùng hoặc vừa thay đổi. Hãy tải lại danh sách và kiểm tra chức năng của mô hình.',
    AI_ADMIN_MODEL_NOT_FOUND: 'Mô hình không còn tồn tại. Hãy tải lại danh sách.',
    AI_ADMIN_PROVIDER_NOT_FOUND: 'Nhà cung cấp không còn tồn tại. Hãy tải lại danh sách.',
    AI_INVALID_REQUEST: 'Thông tin chưa hợp lệ.',
  };
  return (error.code ? messages[error.code] : undefined) ?? getErrorMessage(error);
}
const enabledField: FormField = {
  key: 'isEnabled',
  label: 'Trạng thái vận hành',
  required: true,
  options: { true: 'Bật', false: 'Tắt' },
};
const outputField: FormField = {
  key: 'maxOutputTokens',
  label: 'Token đầu ra tối đa mỗi yêu cầu',
  kind: 'number',
  min: 1,
  maxValue: 2147483647,
  hint: 'Giới hạn kỹ thuật của mô hình, không phải hạn mức sử dụng. Để trống: không đặt giới hạn tại cấu hình này; vẫn áp dụng chính sách đầu ra và khả năng mô hình.',
};
export function providerFields(): FormField[] {
  return [
    { key: 'displayName', label: 'Tên nhà cung cấp', required: true, max: 128 },
    {
      key: 'baseUrl',
      label: 'Địa chỉ API',
      required: true,
      max: 512,
      hint: 'Địa chỉ máy chủ AI tự host, ví dụ Ollama: http://localhost:11434/v1.',
      validate: (value) => {
        try {
          const url = new URL(value);
          if (
            !['http:', 'https:'].includes(url.protocol) ||
            url.username ||
            url.password ||
            url.search ||
            url.hash ||
            /\s/.test(value)
          )
            return 'Địa chỉ API chưa hợp lệ.';
          return undefined;
        } catch {
          return 'Địa chỉ API chưa hợp lệ.';
        }
      },
    },
    enabledField,
  ];
}
/** Request body for PUT providers/{code}. */
export function providerBody(values: Record<string, string | number | null>) {
  return bodyWithEnabled(values);
}
export function modelFields(
  providers: AiProvider[],
  editing: boolean,
  available: string[] = [],
  kind: AiModel['modelKind'] = 'CHAT',
): FormField[] {
  return [
    ...(editing
      ? []
      : [
          {
            key: 'providerCode',
            label: 'Nhà cung cấp',
            required: true,
            options: Object.fromEntries(providers.map((p) => [p.code, p.displayName])),
          },
        ]),
    { key: 'displayName', label: 'Tên mô hình', required: true, max: 128 },
    {
      key: 'providerModelName',
      label: 'Tên mô hình tại nhà cung cấp',
      required: true,
      max: 128,
      ...(available.length
        ? { options: Object.fromEntries(available.map((name) => [name, name])) }
        : {}),
      hint: available.length
        ? 'Danh sách lấy trực tiếp từ nhà cung cấp.'
        : 'Nhập đúng tên mô hình khi nhà cung cấp chưa trả danh sách.',
    },
    {
      key: 'modelKind',
      label: 'Chức năng mô hình',
      required: true,
      hint: 'Chọn chức năng mô hình thực sự hỗ trợ. Cùng một tên mô hình có thể có một cấu hình Chat và một cấu hình Embedding.',
      options: { CHAT: 'Hội thoại (Chat)', EMBEDDING: 'Mã hóa ngữ nghĩa (Embedding)' },
    },
    // Token limits only shape chat prompts and answers; embedding requests ignore them.
    ...(kind === 'EMBEDDING'
      ? []
      : [
          {
            key: 'contextWindow',
            label: 'Cửa sổ ngữ cảnh (token)',
            kind: 'number' as const,
            min: 1,
            maxValue: 2147483647,
            hint: 'Giới hạn kỹ thuật của mô hình, không phải hạn mức sử dụng; dùng để giữ câu hỏi, lịch sử và tài liệu vừa ngữ cảnh.',
          },
          outputField,
        ]),
    enabledField,
  ];
}
/** Request body for PUT models/{code}; embedding models carry no token limits. */
export function modelBody(values: Record<string, string | number | null>) {
  return values.modelKind === 'EMBEDDING'
    ? { ...values, contextWindow: null, maxOutputTokens: null }
    : values;
}
export const bodyWithEnabled = (v: Record<string, string | number | null>) => ({
  ...v,
  isEnabled: v.isEnabled === 'true',
});
