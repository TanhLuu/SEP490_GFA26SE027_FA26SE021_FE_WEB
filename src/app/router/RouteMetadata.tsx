import { Outlet, useLocation, useMatches } from 'react-router';
import { PageSeo } from '@/core/seo/PageSeo';
import { routeSeoOf } from '@/core/seo/routeSeo';

const SIGNED_IN = {
  title: 'BizConnect',
  description: 'Không gian làm việc và tài khoản BizConnect.',
};

/**
 * Client navigation must not leave the marketing canonical on another page. The deepest route that
 * declares metadata wins; pages that publish their own (homepage, public company) are left alone,
 * since a parent effect would otherwise overwrite theirs. Everything named here stays unindexed.
 */
export function RouteMetadata() {
  const { pathname } = useLocation();
  const seo = useMatches()
    .map((match) => routeSeoOf(match.handle))
    .filter(Boolean)
    .at(-1);
  if (seo === 'page') return <Outlet />;
  const { title, description } = seo ?? SIGNED_IN;
  return (
    <>
      <PageSeo
        title={seo ? `${title} | BizConnect` : title}
        description={description}
        path={pathname}
        noIndex
      />
      <Outlet />
    </>
  );
}
