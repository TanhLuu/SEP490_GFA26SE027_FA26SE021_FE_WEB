import { useEffect, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router';

/**
 * Reads the one-time IAM action token (`?token=`) from an email link, keeps it in memory and removes
 * it from the address bar/history so it is not left in browser history or shared by copy-paste.
 */
export function useActionTokenFromUrl(): string {
  const [searchParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const [token] = useState(() => searchParams.get('token') ?? '');

  useEffect(() => {
    if (!searchParams.has('token')) return;
    const remaining = new URLSearchParams(searchParams);
    remaining.delete('token');
    const search = remaining.toString();
    void navigate(
      { pathname: location.pathname, search: search ? `?${search}` : '' },
      { replace: true, state: location.state },
    );
  }, [searchParams, location.pathname, location.state, navigate]);

  return token;
}
