import { useState } from 'react';
import { normalizeError } from '@/core/errors';
import { useSubmitAction } from '@/shared/hooks/useSubmitAction';
import { Button, Icon } from '@/shared/ui';
import { aiApi, aiError, type AiConnectionResult } from '../model/contracts';

const connectionMessages: Record<string, string> = {
  AI_CONNECTION_OK: 'Kết nối thành công',
  AI_CONNECTION_FAILED: 'Không thể kết nối nhà cung cấp. Kiểm tra địa chỉ API.',
  AI_CONNECTION_AUTH_REJECTED: 'Nhà cung cấp từ chối khóa truy cập.',
  AI_CONNECTION_MODELS_UNSUPPORTED: 'Nhà cung cấp không hỗ trợ kiểm tra danh sách mô hình.',
  AI_CONNECTION_RATE_LIMITED: 'Nhà cung cấp đang giới hạn yêu cầu. Hãy thử lại sau.',
  AI_CONNECTION_INVALID_RESPONSE: 'Nhà cung cấp trả dữ liệu không đúng giao thức.',
  AI_CONNECTION_MODEL_NOT_FOUND: 'Không tìm thấy mô hình tại nhà cung cấp.',
  AI_CONNECTION_MODEL_KIND_UNSUPPORTED: 'Mô hình không hỗ trợ chức năng đã chọn.',
  AI_CONNECTION_TIMEOUT: 'Kết nối quá thời gian chờ. Hãy thử lại.',
  AI_CONNECTION_CONFIGURATION_INVALID: 'Địa chỉ API hoặc biến môi trường chứa khóa chưa hợp lệ.',
};

export function ConnectionCheck({
  kind,
  code,
  providerCode,
}: {
  kind: 'providers' | 'models';
  code: string;
  providerCode?: string;
}) {
  const [result, setResult] = useState<AiConnectionResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const action = useSubmitAction((signal) =>
    aiApi.testConnection(kind, code, providerCode, signal),
  );

  const confirmed =
    result?.success === true && (kind !== 'models' || result.modelKindSupported === true);

  return (
    <div className="flex flex-col gap-1.5 min-w-[140px]">
      <Button
        variant="outline"
        className="text-xs py-1 px-2.5"
        disabled={action.pending || (kind === 'models' && !providerCode)}
        loading={action.pending}
        onClick={async () => {
          setResult(null);
          setError(null);
          const response = await action.run();
          if (response.status === 'success') setResult(response.value);
          if (response.status === 'error') setError(aiError(normalizeError(response.error)));
        }}
      >
        <span className="flex items-center gap-1.5 text-xs">
          <Icon name="refresh" className="h-3.5 w-3.5" />
          <span>Kiểm tra kết nối</span>
        </span>
      </Button>
      {result ? (
        <span
          role="status"
          className={`inline-flex items-center gap-1 text-[11px] font-medium ${
            confirmed ? 'text-emerald-600' : 'text-amber-600'
          }`}
        >
          <Icon name={confirmed ? 'check' : 'help'} className="h-3 w-3 shrink-0" />
          <span>
            {kind === 'models' && result.success
              ? result.modelKindSupported === true
                ? 'Mô hình hỗ trợ chức năng đã chọn.'
                : 'Đã tìm thấy mô hình; chưa xác minh được chức năng hỗ trợ.'
              : (connectionMessages[result.code] ??
                (result.success ? 'Kết nối thành công' : 'Không thể kiểm tra kết nối.'))}
          </span>
        </span>
      ) : null}
      {error ? (
        <span
          role="alert"
          className="text-[11px] font-medium text-rose-600 line-clamp-1"
          title={error}
        >
          {error}
        </span>
      ) : null}
    </div>
  );
}
