import { createContext, useContext } from 'react';
export const MutationAvailability = createContext(false);
export function useMutationsBlocked() {
  return useContext(MutationAvailability);
}
