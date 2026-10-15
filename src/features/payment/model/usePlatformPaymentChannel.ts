import { apiRequest, billingPath } from '@/core/api';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';

interface PlatformPaymentChannel {
  available: boolean;
  providerCode: string | null;
  displayName: string | null;
}
const loadChannel = async (signal: AbortSignal): Promise<PlatformPaymentChannel> => {
  const channel = await apiRequest<PlatformPaymentChannel>(
    billingPath('/api/billing/platform-payment-channel'),
    {
      signal,
    },
  );
  return channel.providerCode === 'PAYOS'
    ? channel
    : { available: false, providerCode: null, displayName: null };
};

export function usePlatformPaymentChannel() {
  return useAsyncResource(loadChannel);
}
