import { payoutAccountApi } from '../api/paymentApi';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';

interface PlatformPayout {
  available: boolean;
  providerCode: string | null;
  displayName: string | null;
}
const loadChannel = async (signal: AbortSignal): Promise<PlatformPayout> => {
  const channel = await payoutAccountApi.availability<PlatformPayout>(signal);
  return channel.providerCode === 'PAYOS'
    ? channel
    : { available: false, providerCode: null, displayName: null };
};

export function usePlatformPayout() {
  return useAsyncResource(loadChannel);
}
