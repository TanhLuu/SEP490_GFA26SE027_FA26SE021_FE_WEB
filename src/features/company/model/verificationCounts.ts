import type { Row } from '@/shared/types/records';

/** Counts describe the loaded page, after its current filters. */
export function verificationCounts(items: Row[]) {
  return {
    submitted: items.filter((item) => item.status === 'SUBMITTED').length,
  };
}
