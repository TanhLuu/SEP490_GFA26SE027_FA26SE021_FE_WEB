import { apiRequest, platformTenantPath } from '@/core/api';
import { getErrorMessage, type AppError } from '@/core/errors';
import type { FormField } from '@/shared/ui/ManagementControls';

export const AI_ADMIN = platformTenantPath('/api/admin/platform/ai');
export interface AiProvider {
  id: string;
  code: string;
  displayName: string;
  providerKind: 'LOCAL' | 'REMOTE';
  /** Protocol code from the AI Service adapter registry (see `aiApi.adapters`). */
  adapterType: string;
  baseUrl: string;
  /** The API key itself is write-only and never returned. */
  credentialConfigured: boolean;
  credentialUpdatedAt: string | null;
  isEnabled: boolean;
  createdAt: string;
  updatedAt: string;
}
export interface AiAdapter {
  code: string;
  displayName: string;
  defaultBaseUrl: string | null;
  requiresApiKey: boolean;
  supportsStructuredOutput: boolean;
  supportsModelList: boolean;
  supportsEmbeddings?: boolean;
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
  capabilities?: AiCapabilityUsage[];
}
export interface AiCapabilityUsage {
  capability: string;
  requests: number;
  cacheHits: number;
  evidenceAnswers: number;
  truncated: number;
  failed: number;
  inputTokens: number;
  outputTokens: number;
  averageLatencyMs: number;
  providerAttempts: number;
}
export interface AiUsageConfiguration {
  answerStyle: 'CONCISE' | 'STANDARD' | 'DETAILED';
  chatOutputTokens: number;
  summaryOutputTokens: number;
  matchingOutputTokens: number;
  engagementOutputTokens: number;
  contextMaxChars: number;
  historyMaxChars: number;
  cacheEnabled: boolean;
  cacheSeconds: number;
  maxFailovers: number;
}
export interface AiUsageRevision {
  version: number;
  configuration: AiUsageConfiguration;
  actorAccountId: string | null;
  createdAt: string | null;
  restoredFrom: number | null;
}
export interface AiUsagePolicy {
  current: AiUsageRevision;
  history?: AiUsageRevision[];
  source?: string;
  limitRule?: string;
  duplicate?: boolean;
}
export interface TokenUsage extends AiStatistics {
  policyConfigured: boolean;
  tenantId: string;
  daily: TokenPeriod;
  monthly: TokenPeriod;
}
export type TokenResetKind = 'DAILY' | 'MONTHLY' | 'BOTH';
export interface TokenResetResult {
  requestId: string;
  tenantId: string | null;
  periodKind: TokenResetKind;
  affectedTenants: number;
  clearedTokens: number;
  resetAt: string;
  duplicate: boolean;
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
export interface AiTenantModelPolicy {
  tenantId: string;
  aiModels: { providerCode: string; modelCode: string }[] | null;
  sourcePlanVersionId: string | null;
  effectiveUntil: string | null;
  effectiveLimits?: {
    policyVersion: number;
    packageMaxOutputTokens: number | null;
    models: {
      providerCode: string;
      modelCode: string;
      modelMaxOutputTokens: number | null;
      chat: number;
      summary: number;
      matching: number;
      engagement: number;
      inputEstimation?: string;
    }[];
  };
}
export interface AiCacheStatus {
  enabled: boolean;
  available: boolean;
  hits: number;
  misses: number;
  writes: number;
  errors: number;
  processErrors: number;
  statisticsScope: 'all' | 'tenant';
}
export const aiApi = {
  cacheStatus: (signal: AbortSignal, tenant?: string) =>
    apiRequest<AiCacheStatus>(
      `${AI_ADMIN}/cache${tenant ? `?tenantId=${encodeURIComponent(tenant)}` : ''}`,
      { authenticated: true, signal },
    ),
  resetCache: (tenant: string | undefined, requestId: string) =>
    apiRequest<{ cleared: boolean; tenantId: string | null; requestId: string }>(
      `${AI_ADMIN}/cache/reset${tenant ? `?tenantId=${encodeURIComponent(tenant)}` : ''}`,
      { authenticated: true, replayOnUnauthorized: false, method: 'POST', body: { requestId } },
    ),
  usagePolicy: (signal: AbortSignal) =>
    apiRequest<AiUsagePolicy>(`${AI_ADMIN}/usage-policy`, { authenticated: true, signal }),
  updateUsagePolicy: (body: {
    requestId: string;
    expectedVersion: number;
    configuration: AiUsageConfiguration | null;
    restoreVersion: number | null;
  }) =>
    apiRequest<AiUsagePolicy>(`${AI_ADMIN}/usage-policy`, {
      authenticated: true,
      replayOnUnauthorized: false,
      method: 'PUT',
      body,
    }),
  resetTokens: (tenant: string | undefined, periodKind: TokenResetKind, requestId: string) =>
    apiRequest<TokenResetResult>(
      `${AI_ADMIN}${tenant ? `/tenants/${encodeURIComponent(tenant)}` : ''}/token-usage/reset`,
      {
        authenticated: true,
        replayOnUnauthorized: false,
        method: 'POST',
        body: { periodKind, requestId },
      },
    ),
  availableModels: (provider: string, signal: AbortSignal) =>
    apiRequest<{ success: boolean; code: string; models: string[] | null }>(
      `${AI_ADMIN}/providers/${encodeURIComponent(provider)}/available-models`,
      { authenticated: true, signal },
    ),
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
  adapters: (signal: AbortSignal) =>
    apiRequest<AiAdapter[]>(`${AI_ADMIN}/adapters`, { authenticated: true, signal }),
  syncEntitlements: (tenant?: string) =>
    apiRequest<{ sent: number; failed?: number }>(
      `${AI_ADMIN}/entitlements/sync${tenant ? `?tenantId=${encodeURIComponent(tenant)}` : ''}`,
      { authenticated: true, replayOnUnauthorized: false, method: 'POST' },
    ),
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
    AI_USAGE_POLICY_CONFLICT:
      'Chính sách vừa thay đổi hoặc mã thao tác bị trùng. Tải lại trước khi lưu tiếp.',
    AI_USAGE_POLICY_NOT_FOUND: 'Phiên bản muốn khôi phục không còn tồn tại. Vui lòng tải lại.',
    AI_TOKEN_RESET_CONFLICT:
      'Mã thao tác đã được dùng cho một lần đặt lại khác. Đóng hộp thoại rồi mở lại để tạo thao tác mới.',
    AI_ADMIN_NOT_CONFIGURED: 'Kết nối quản trị AI chưa được cấu hình tại Backend.',
    AI_ADMIN_UNAVAILABLE: 'Không thể kết nối dịch vụ AI. Vui lòng thử lại.',
    AI_ADMIN_DEFAULTS_INVALID: 'Chọn nhà cung cấp và mô hình hội thoại đang bật.',
    AI_ADMIN_HISTORICAL_IDENTITY_CONFLICT:
      'Cấu hình đã có lịch sử sử dụng. Hãy tạo nhà cung cấp hoặc mô hình mới nếu cần đổi loại kết nối hay mô hình thực thi.',
    AI_ADMIN_PROVIDER_CONFIGURATION_INVALID:
      'Địa chỉ API chưa hợp lệ. Dịch vụ bên ngoài phải dùng HTTPS.',
    AI_ADMIN_PROVIDER_HAS_MODELS:
      'Nhà cung cấp còn mô hình. Hãy xóa các mô hình chưa sử dụng trước.',
    AI_ADMIN_RESOURCE_IN_USE:
      'Không thể xóa vì đã có lịch sử sử dụng hoặc dữ liệu đang tham chiếu. Bạn có thể tắt cấu hình.',
    AI_ADMIN_PACKAGE_REFERENCE:
      'Nhà cung cấp hoặc mô hình đang được dùng trong gói dịch vụ nên không thể xóa.',
    AI_ADMIN_MODEL_KIND_ALREADY_CONFIGURED:
      'Mô hình này đã có cấu hình cho chức năng đã chọn. Hãy sửa cấu hình đó hoặc chọn chức năng khác.',
    AI_ADMIN_MODEL_KIND_UNSUPPORTED:
      'Mô hình hoặc giao thức không hỗ trợ chức năng đã chọn. Hãy chọn đúng Chat hoặc Embedding.',
    AI_ADMIN_CONFIGURATION_CONFLICT:
      'Cấu hình bị trùng hoặc vừa thay đổi. Hãy tải lại danh sách và kiểm tra chức năng của mô hình.',
    AI_ADMIN_MODEL_NOT_FOUND: 'Mô hình không còn tồn tại. Hãy tải lại danh sách.',
    AI_ADMIN_PROVIDER_NOT_FOUND: 'Nhà cung cấp không còn tồn tại. Hãy tải lại danh sách.',
    AI_ADMIN_API_KEY_REQUIRED:
      'Giao thức này cần API key. Nhập API key hoặc tắt nhà cung cấp trước khi lưu.',
    AI_CREDENTIAL_ENCRYPTION_UNAVAILABLE:
      'Dịch vụ AI chưa được cấu hình khóa mã hóa nên chưa thể lưu API key. Liên hệ người vận hành hệ thống.',
    AI_INVALID_REQUEST: 'Thông tin chưa hợp lệ hoặc giao thức không được hỗ trợ.',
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
  hint: 'Để trống: không đặt giới hạn tại cấu hình này; vẫn áp dụng giới hạn model và ngân sách.',
};
export function adapterLabel(code: string, adapters: AiAdapter[]) {
  return (
    adapters.find((adapter) => adapter.code === code)?.displayName ??
    (code === 'OPENAI_COMPATIBLE' ? 'Tương thích OpenAI' : code)
  );
}
/** A stored key is kept unless a new one is typed or removal is chosen. */
export function apiKeyMissing(
  values: Record<string, string | number | null>,
  adapter: AiAdapter | undefined,
  hasStoredKey: boolean,
) {
  if (!adapter?.requiresApiKey || values.isEnabled !== 'true' || values.apiKey) return false;
  return !hasStoredKey || values.clearApiKey === 'true';
}
export function providerFields(
  kind: AiProvider['providerKind'],
  adapters: AiAdapter[],
  adapter: AiAdapter | undefined,
  hasStoredKey: boolean,
): FormField[] {
  return [
    { key: 'displayName', label: 'Tên nhà cung cấp', required: true, max: 128 },
    {
      key: 'adapterType',
      label: 'Giao thức API',
      required: true,
      options: Object.fromEntries(adapters.map((item) => [item.code, item.displayName])),
      hint: 'Cách hệ thống gọi nhà cung cấp. Danh sách lấy từ dịch vụ AI.',
    },
    {
      key: 'providerKind',
      label: 'Loại kết nối',
      required: true,
      options: { LOCAL: 'Nội bộ (Local)', REMOTE: 'Dịch vụ bên ngoài (Remote)' },
    },
    {
      key: 'baseUrl',
      label: 'Địa chỉ API',
      // Protocols with a well-known endpoint (e.g. Anthropic) fall back to it when left blank.
      required: !adapter?.defaultBaseUrl,
      max: 512,
      hint: adapter?.defaultBaseUrl
        ? `Để trống để dùng địa chỉ mặc định: ${adapter.defaultBaseUrl}`
        : kind === 'LOCAL'
          ? 'Địa chỉ máy chủ AI nội bộ, ví dụ Ollama: http://localhost:11434/v1.'
          : 'Địa chỉ API của nhà cung cấp, bắt buộc dùng HTTPS.',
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
          return kind === 'REMOTE' && url.protocol !== 'https:'
            ? 'Dịch vụ bên ngoài phải dùng địa chỉ HTTPS.'
            : undefined;
        } catch {
          return 'Địa chỉ API chưa hợp lệ.';
        }
      },
    },
    ...(kind === 'REMOTE' || adapter?.requiresApiKey
      ? [
          {
            key: 'apiKey',
            label: 'API key',
            kind: 'password',
            passwordToggle: true,
            max: 4096,
            hint: hasStoredKey
              ? 'Đã lưu API key. Để trống để giữ nguyên, hoặc nhập khóa mới để thay thế.'
              : adapter?.requiresApiKey
                ? 'Bắt buộc với giao thức này. Khóa được mã hóa khi lưu và không hiển thị lại.'
                : 'Để trống nếu dịch vụ không yêu cầu khóa. Khóa được mã hóa khi lưu và không hiển thị lại.',
            validate: (value: string) =>
              value.trim() &&
              ![...value].some((c) => c.charCodeAt(0) < 32 || c.charCodeAt(0) === 127)
                ? undefined
                : 'API key không hợp lệ.',
          } satisfies FormField,
        ]
      : []),
    ...((kind === 'REMOTE' || adapter?.requiresApiKey) && hasStoredKey
      ? [
          {
            key: 'clearApiKey',
            label: 'API key đã lưu',
            required: true,
            options: { false: 'Giữ hoặc thay bằng khóa mới', true: 'Xóa API key đã lưu' },
          },
        ]
      : []),
    enabledField,
  ];
}
/** Request body for PUT providers/{code}; the key is sent only when typed. */
export function providerBody(
  values: Record<string, string | number | null>,
  adapter: AiAdapter | undefined,
) {
  const { apiKey, clearApiKey, baseUrl, ...rest } = values;
  return {
    ...bodyWithEnabled(rest),
    baseUrl: baseUrl ?? adapter?.defaultBaseUrl ?? null,
    apiKey:
      (values.providerKind === 'REMOTE' || adapter?.requiresApiKey) &&
      typeof apiKey === 'string' &&
      apiKey
        ? apiKey
        : null,
    clearApiKey:
      (values.providerKind === 'REMOTE' || !!adapter?.requiresApiKey) && clearApiKey === 'true',
  };
}
export function modelFields(
  providers: AiProvider[],
  editing: boolean,
  available: string[] = [],
  supportsEmbedding = true,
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
      options: supportsEmbedding
        ? { CHAT: 'Hội thoại (Chat)', EMBEDDING: 'Mã hóa ngữ nghĩa (Embedding)' }
        : { CHAT: 'Hội thoại (Chat)' },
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
