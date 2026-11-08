import { createContext, useContext } from 'react';
import type { EffectivePermissionsDto } from '@/core/auth';
export const AuthorityContext = createContext<EffectivePermissionsDto | null>(null);
export const usePlatformAuthority = () => useContext(AuthorityContext);
