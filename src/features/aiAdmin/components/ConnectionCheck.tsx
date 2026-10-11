import { useState } from 'react';
import { normalizeError } from '@/core/errors';
import { useSubmitAction } from '@/shared/hooks/useSubmitAction';
import { Button, Icon } from '@/shared/ui';
import { aiApi, aiError, type AiConnectionResult } from '../model/contracts';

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
            result.success ? 'text-emerald-600' : 'text-amber-600'
          }`}
        >
          <Icon name={result.success ? 'check' : 'help'} className="h-3 w-3 shrink-0" />
          <span>{result.success ? 'Kết nối thành công' : 'Không thành công'}</span>
          <span className="font-mono text-fg-muted">({result.code})</span>
        </span>
      ) : null}
      {error ? (
        <span role="alert" className="text-[11px] font-medium text-rose-600 line-clamp-1" title={error}>
          {error}
        </span>
      ) : null}
    </div>
  );
}
