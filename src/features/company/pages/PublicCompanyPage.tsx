import { useParams } from 'react-router';
import { PublicCompanyContent } from '../components/PublicCompanyContent';

/** `/public/companies/:id`: the information a company chose to make public, for any visitor. */
export function PublicCompanyPage() {
  const { id = '' } = useParams();
  return (
    <div className="mx-auto w-full max-w-4xl space-y-6 p-4">
      <PublicCompanyContent companyId={id} />
    </div>
  );
}
