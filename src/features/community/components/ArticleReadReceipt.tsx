import { useEffect, useState } from 'react';
import { articleFileApi } from '../api/articleFileApi';
import { Button } from '@/shared/ui';

export function ArticleReadReceipt({
  tenantId,
  articleId,
}: {
  tenantId: string;
  articleId: string;
}) {
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    void articleFileApi
      .markRead(tenantId, articleId, { replayOnUnauthorized: false })
      .then(() => {
        if (active) setFailed(false);
      })
      .catch(() => {
        if (active) setFailed(true);
      });
    return () => {
      active = false;
    };
  }, [tenantId, articleId, attempt]);
  return failed ? (
    <p className="text-caption text-fg-secondary">
      Chưa ghi nhận được lượt đọc.{' '}
      <Button variant="ghost" onClick={() => setAttempt((v) => v + 1)}>
        Thử lại
      </Button>
    </p>
  ) : null;
}
