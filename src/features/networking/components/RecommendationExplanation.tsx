import { useEffect, useRef, useState } from 'react';
import { apiRequest, b2bPath } from '@/core/api';
import { Alert, Button } from '@/shared/ui';
export function RecommendationExplanation({
  path,
  tenantId,
}: {
  path: `/api/${string}`;
  tenantId: string;
}) {
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const id = useRef<string | null>(null);
  const controller = useRef<AbortController | null>(null);
  useEffect(() => () => controller.current?.abort(), []);
  async function explain() {
    if (busy || text) return;
    id.current ??= crypto.randomUUID();
    controller.current = new AbortController();
    const signal = controller.current.signal;
    setBusy(true);
    setError(false);
    try {
      const result = await apiRequest<{ explanationText: string }>(b2bPath(path), {
        method: 'POST',
        signal,
        body: { tenantId, clientRequestId: id.current },
        authenticated: true,
        replayOnUnauthorized: false,
      });
      if (!signal.aborted) setText(result.explanationText);
    } catch {
      if (!signal.aborted) setError(true);
    } finally {
      if (!signal.aborted) setBusy(false);
    }
  }
  return (
    <div className="space-y-2">
      {!text ? (
        <Button variant="ghost" loading={busy} onClick={() => void explain()}>
          AI giải thích mức phù hợp
        </Button>
      ) : (
        <p className="whitespace-pre-wrap text-body">{text}</p>
      )}
      {error ? (
        <Alert tone="warning">
          Chưa có giải thích. Kiểm tra quyền AI, hạn mức của gói hoặc làm mới gợi ý.
        </Alert>
      ) : null}
    </div>
  );
}
