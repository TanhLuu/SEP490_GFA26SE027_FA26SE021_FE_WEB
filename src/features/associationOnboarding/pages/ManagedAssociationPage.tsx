import { useParams } from 'react-router';
import { ManagedAssociationContent } from '../components/ManagedAssociationContent';

export function ManagedAssociationPage() {
  const { registrationId = '' } = useParams();
  return <ManagedAssociationContent key={registrationId} registrationId={registrationId} />;
}
