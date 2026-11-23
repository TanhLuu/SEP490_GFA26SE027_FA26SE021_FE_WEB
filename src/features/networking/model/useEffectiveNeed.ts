import { useEffect, useState } from 'react';
import type { BusinessNeedView } from './contracts';
export function useEffectiveNeed(need: BusinessNeedView): BusinessNeedView {
  const [now, setNow] = useState(Date.now);
  const deadline = need.expiresAt ? Date.parse(need.expiresAt) : null;
  useEffect(() => {
    if (deadline === null || !Number.isFinite(deadline)) return;
    const end = deadline;
    let timer: ReturnType<typeof setTimeout>;
    function tick() {
      const left = end - Date.now();
      timer = setTimeout(
        () => {
          setNow(Date.now());
          if (Date.now() < end) tick();
        },
        Math.min(2147480000, Math.max(0, left) + 50),
      );
    }
    tick();
    return () => clearTimeout(timer);
  }, [deadline]);
  return deadline !== null &&
    deadline <= now &&
    (need.status === 'ACTIVE' || need.status === 'PAUSED')
    ? { ...need, status: 'CLOSED' }
    : need;
}
