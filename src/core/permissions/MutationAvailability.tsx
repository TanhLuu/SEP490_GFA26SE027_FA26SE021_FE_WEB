import type { ReactNode } from 'react';
import { MutationAvailability } from './mutationAvailabilityState';
export function MutationAvailabilityProvider({
  blocked,
  children,
}: {
  blocked: boolean;
  children: ReactNode;
}) {
  return <MutationAvailability value={blocked}>{children}</MutationAvailability>;
}
