import { useAuth } from '@/core/auth';
import { useParams } from 'react-router';
import { PaymentPage } from './PaymentPage';
export function ScopedPaymentPage() {
  const { id } = useParams();
  const { account, accessContext } = useAuth();
  return (
    <PaymentPage
      key={`${account?.id}-${accessContext.status === 'resolved' ? accessContext.scopeId : ''}-${id}`}
    />
  );
}
