import { useEffect, useState } from 'react';
import { b2bOwnerApi } from '../api/b2bApi';

/** How often the in-app "new suggestions" badge is refreshed while a page shows it. */
export const NEW_RECOMMENDATION_POLL_MS = 60_000;

/**
 * Number of suggested partners the owner has not seen yet across its needs in the association.
 * A failed read keeps the last value (the badge is informational, never blocking).
 */
export function useNewRecommendationCount(companyId: string, tenantId: string): number {
  const [state, setState] = useState<{ key: string; count: number }>({ key: '', count: 0 });
  const key = `${companyId}|${tenantId}`;
  useEffect(() => {
    let controller = new AbortController();
    const read = () => {
      controller = new AbortController();
      b2bOwnerApi
        .newRecommendationCount(companyId, tenantId, controller.signal)
        .then((view) => setState({ key, count: view.newCount }))
        .catch(() => undefined);
    };
    read();
    const timer = setInterval(read, NEW_RECOMMENDATION_POLL_MS);
    return () => {
      clearInterval(timer);
      controller.abort();
    };
  }, [companyId, tenantId, key]);
  return state.key === key ? state.count : 0;
}
