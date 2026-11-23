import { directoryApi } from '../api/directoryApi';
import { createBatchNameLookup } from './batchNameLookup';

/** One queue per account/scope resolver; collect names without fetching full profiles. */
export function createCompanyNameLookup() {
  return createBatchNameLookup(async (ids) => {
    const result = await directoryApi.companyNames(ids);
    return new Map(result.map((item) => [item.companyId, item.displayName]));
  });
}
