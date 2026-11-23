import { useEffect, useRef, useState } from 'react';
import { useAuth, useAuthSession } from '@/core/auth';
import { Button } from '@/shared/ui';
import { AiMarkdown } from '@/shared/ui/AiMarkdown';
import { acquireExplanation } from '../model/automaticExplanations';

export function RecommendationExplanation({
  path,
  tenantId,
  snapshot,
  fallback,
  enabled = true,
}: {
  path: `/api/${string}`;
  tenantId: string;
  snapshot: string;
  fallback: string;
  enabled?: boolean;
}) {
  const session = useAuthSession();
  const { account } = useAuth();
  const target = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(() => typeof IntersectionObserver === 'undefined');
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<{ key: string; text?: string; failed?: boolean } | null>(
    null,
  );
  const key = JSON.stringify([account?.id, tenantId, path, snapshot]);
  useEffect(() => {
    if (visible || !target.current) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin: '160px' },
    );
    observer.observe(target.current);
    return () => observer.disconnect();
  }, [visible]);
  useEffect(() => {
    if (!visible || !enabled || !account) return;
    let active = true;
    const request = acquireExplanation(session, key, path, tenantId);
    void request.promise.then(
      (text) => {
        if (active) setResult({ key, text });
      },
      () => {
        if (active) setResult({ key, failed: true });
      },
    );
    return () => {
      active = false;
      request.release();
    };
  }, [session, key, path, tenantId, visible, enabled, account, attempt]);
  const current = result?.key === key ? result : null;
  return (
    <div ref={target} className="my-2 space-y-1 rounded-lg bg-page p-3">
      <p className="text-caption font-semibold text-fg-secondary">
        {current?.text ? 'Nhận xét AI' : 'Nhận xét từ kết quả matching'}
      </p>
      <AiMarkdown className="text-fg-secondary">{current?.text ?? fallback}</AiMarkdown>
      {visible && enabled && !current ? (
        <p role="status" className="text-caption text-fg-muted">
          Đang tự động phân tích nhận xét…
        </p>
      ) : null}
      {current?.failed ? (
        <div className="flex flex-wrap items-center gap-2 text-caption text-fg-muted">
          <span>Chưa tải được nhận xét AI; nhận xét hiện tại dựa trên cách xếp hạng.</span>
          <Button
            variant="ghost"
            onClick={() => {
              setResult(null);
              setAttempt((value) => value + 1);
            }}
          >
            Thử lại nhận xét
          </Button>
        </div>
      ) : null}
    </div>
  );
}
