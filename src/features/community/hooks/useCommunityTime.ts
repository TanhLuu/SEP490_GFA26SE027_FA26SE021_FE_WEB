import { useEffect, useState } from 'react';

/** Keep time-based labels and actions current without reloading the underlying resource. */
export function useCommunityTime(startsAt?: string, endsAt?: string) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const update = () => setNow(Date.now());
    const timer = window.setInterval(update, 15000);
    const boundaries = [startsAt, endsAt]
      .map((value) => (value ? Date.parse(value) - Date.now() : 0))
      .filter((delay) => delay > 0 && delay <= 2147483647)
      .map((delay) => window.setTimeout(update, delay));
    update();
    window.addEventListener('focus', update);
    return () => {
      window.clearInterval(timer);
      boundaries.forEach((id) => window.clearTimeout(id));
      window.removeEventListener('focus', update);
    };
  }, [startsAt, endsAt]);
  return now;
}
