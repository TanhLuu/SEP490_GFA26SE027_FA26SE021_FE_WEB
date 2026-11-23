import { useState, type ReactNode } from 'react';
import { companyApi } from '../api/companyApi';

/** An uploaded company logo, with a quiet fallback for absent or unreadable images. */
export function CompanyLogoImage({
  companyId,
  reference,
  className,
  alt = '',
  fallback = null,
}: {
  companyId: string;
  reference?: string;
  className?: string;
  alt?: string;
  fallback?: ReactNode;
}) {
  const [failedSource, setFailedSource] = useState<string>();
  const source = companyId && reference ? companyApi.logoUrl(companyId, reference) : undefined;
  return source && source !== failedSource ? (
    <img
      src={source}
      alt={alt}
      className={className}
      referrerPolicy="no-referrer"
      onError={() => setFailedSource(source)}
    />
  ) : (
    fallback
  );
}
