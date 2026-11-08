import { iamSessionApi } from './iamSessionApi';

/** The signed-in account's live permissions in one scope, as IAM answers them now. */
export const readEffectivePermissions = iamSessionApi.getMyEffectivePermissions;
