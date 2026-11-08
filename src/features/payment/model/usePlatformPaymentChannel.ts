import { paymentChannelApi } from '../api/paymentApi';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';

interface PlatformPaymentChannel {
  available: boolean;
  providerCode: string | null;
  displayName: string | null;
}
const loadChannel = async (signal: AbortSignal): Promise<PlatformPaymentChannel> => {
  const channel = await paymentChannelApi.platform<PlatformPaymentChannel>(signal);
  return channel.providerCode === 'PAYOS'
    ? channel
    : { available: false, providerCode: null, displayName: null };
};

export function usePlatformPaymentChannel() {
  return useAsyncResource(loadChannel);
}
