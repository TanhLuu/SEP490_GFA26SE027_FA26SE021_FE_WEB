import { useCallback, useEffect, useState } from 'react';
import { PageSeo } from '@/core/seo/PageSeo';
import { PublicNewsCard } from '../components/PublicNewsCard';
import { publicNewsPaths } from '@/core/tenantSite';
import { Link, useLocation } from 'react-router';
import { tenantHomeHref, type TenantSite } from '@/core/tenantSite';
import { AssociationPortalHeader } from '../components/AssociationPortalHeader';
import { AssociationHero } from '../components/AssociationHero';
import {
  LandingEventList,
  LandingFeaturedMembers,
  LandingFooter,
  LandingJoinSteps,
  LandingPackageList,
  Notice,
  Section,
} from '../components/AssociationLandingSections';
import { tenantColorStyle } from '@/features/tenant';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import { Button, Icon } from '@/shared/ui';
import { communityErrorMessage } from '@/features/community';

import '@/styles/association-portal.css';
import { PublicPackageDialog } from '../components/PublicPackageDetails';

import {
  portalApi,
  type PublicCommunityLanding,
  type PublicMembershipLanding,
} from '../api/portalApi';

/** Display bounds only; the association chooses the content. */
const LIMITS = { featured: 12, events: 6, articles: 3 } as const;

/**
 * `/` on an association portal (`<subdomain>.<base domain>`): the association's own public page,
 * in the association's colors. Everything shown comes from the association's data and settings.
 */
export function AssociationLandingPage({ site }: { site: TenantSite }) {
  const { hash, state } = useLocation();
  const scrolledByMenu = (state as { portalScrolled?: boolean } | null)?.portalScrolled === true;
  const homeHref = tenantHomeHref(null);
  const [packageSelection, setPackageSelection] = useState<{
    tenantId: string;
    packageId: string;
  } | null>(null);

  const landing = site.landing;
  const wantsMembership =
    !!landing && (landing.showPackages || landing.showMemberCount || landing.showFeaturedMembers);
  const wantsCommunity = !!landing && (landing.showEvents || landing.showNews);

  const membershipLoader = useCallback(
    (signal: AbortSignal) =>
      wantsMembership
        ? portalApi.membership(
            site.tenantId,
            landing?.showFeaturedMembers ? LIMITS.featured : 0,
            signal,
          )
        : Promise.resolve<PublicMembershipLanding | null>(null),
    [site.tenantId, wantsMembership, landing?.showFeaturedMembers],
  );

  const communityLoader = useCallback(
    (signal: AbortSignal) =>
      wantsCommunity
        ? portalApi.community(
            site.tenantId,
            {
              events: landing?.showEvents ? LIMITS.events : 0,
              articles: landing?.showNews ? LIMITS.articles + 1 : 0,
            },
            signal,
          )
        : Promise.resolve<PublicCommunityLanding | null>(null),
    [site.tenantId, wantsCommunity, landing?.showEvents, landing?.showNews],
  );

  const membership = useAsyncResource(membershipLoader);
  const community = useAsyncResource(communityLoader);

  useEffect(() => {
    // The public sections and their positions settle after the landing reads finish.
    if (membership.status === 'loading' || community.status === 'loading') return;
    // The header menu already scrolled smoothly; jumping again would cut that animation short.
    if (scrolledByMenu) return;
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView({ block: 'start' });
    else window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
  }, [hash, scrolledByMenu, membership.status, community.status]);

  const selectedPackage =
    landing?.showPackages && packageSelection?.tenantId === site.tenantId
      ? membership.data?.packages.find((pkg) => pkg.packageId === packageSelection.packageId)
      : undefined;

  const contact = [
    site.addressText ? ['Địa chỉ', site.addressText] : null,
    site.contactPhone ? ['Điện thoại', site.contactPhone] : null,
    site.contactEmail ? ['Email', site.contactEmail] : null,
  ].filter((x): x is [string, string] => x !== null);

  const memberCount =
    landing?.showMemberCount && membership.data
      ? `${membership.data.activeMemberCount.toLocaleString('vi-VN')} doanh nghiệp hội viên đang hoạt động`
      : null;

  return (
    <div
      className="association-portal min-h-screen text-fg antialiased"
      style={tenantColorStyle(site)}
    >
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-lg focus:bg-surface focus:p-3"
      >
        Bỏ qua đến nội dung chính
      </a>
      <PageSeo
        title={`${site.displayName} | BizConnect`}
        description={
          site.description?.trim() ||
          `Thông tin hiệp hội ${site.displayName}: gói hội viên, tin tức, sự kiện và hướng dẫn tham gia.`
        }
        image={site.logoUrl || undefined}
      />
      {selectedPackage ? (
        <PublicPackageDialog
          pkg={selectedPackage}
          associationName={site.displayName}
          onClose={() => setPackageSelection(null)}
        />
      ) : null}

      <AssociationPortalHeader site={site} />

      <main id="main-content" tabIndex={-1} className="focus:outline-none">
        <AssociationHero site={site} memberCount={memberCount} />

        {landing?.showPackages ? (
          <Section
            id="packages"
            tinted
            kicker="Gói hội viên"
            title="Gói hội viên & quyền lợi"
            subtitle="Giá và quyền lợi của từng gói hiệp hội đang mở."
          >
            {membership.status === 'error' ? (
              <Notice tone="danger">Chưa tải được danh sách gói. Vui lòng thử lại sau.</Notice>
            ) : membership.status === 'loading' && !membership.data ? (
              <p role="status" className="text-fg-secondary">
                Đang tải gói hội viên…
              </p>
            ) : membership.data && membership.data.packages.length === 0 ? (
              <Notice>Hiệp hội chưa mở bán gói hội viên.</Notice>
            ) : (
              <LandingPackageList
                packages={membership.data?.packages ?? []}
                onSelect={(packageId) =>
                  setPackageSelection({ tenantId: site.tenantId, packageId })
                }
              />
            )}
          </Section>
        ) : null}

        {landing?.showEvents ? (
          <Section id="events" kicker="Sự kiện" title="Sự kiện sắp tới">
            {community.status === 'error' ? (
              <Notice tone="danger">{communityErrorMessage(community.error)}</Notice>
            ) : community.status === 'loading' && !community.data ? (
              <p role="status" className="text-fg-secondary">
                Đang tải sự kiện…
              </p>
            ) : community.data && community.data.events.length === 0 ? (
              <Notice>Chưa có sự kiện công khai sắp diễn ra.</Notice>
            ) : (
              <LandingEventList events={community.data?.events ?? []} />
            )}
          </Section>
        ) : null}

        {landing?.showNews ? (
          <Section id="news" tinted kicker="Bản tin" title="Tin tức">
            {community.status === 'error' ? (
              <div role="alert" className="space-y-3">
                <Notice tone="danger">
                  {community.error.code === 'TENANT_NOT_ACTIVE'
                    ? communityErrorMessage(community.error)
                    : 'Chưa tải được tin tức. Vui lòng thử lại.'}
                </Notice>
                <Button variant="outline" onClick={community.reload}>
                  Thử lại
                </Button>
              </div>
            ) : community.status === 'loading' && !community.data ? (
              <p role="status" className="text-fg-secondary">
                Đang tải tin tức…
              </p>
            ) : community.data && community.data.articles.length === 0 ? (
              <Notice>Chưa có bài viết công khai.</Notice>
            ) : (
              <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {community.data?.articles.slice(0, LIMITS.articles).map((a) => (
                  <li key={a.articleId}>
                    <PublicNewsCard article={a} tenantId={site.tenantId} />
                  </li>
                ))}
              </ul>
            )}
            {community.status === 'success' &&
            (community.data?.articles.length ?? 0) > LIMITS.articles ? (
              <div className="mt-8 flex justify-center">
                <Link
                  to={publicNewsPaths.list}
                  className="portal-secondary-action inline-flex min-h-11 items-center gap-2 rounded-xl border px-5 py-3 text-body font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
                >
                  Xem danh sách tin tức <Icon name="arrowRight" className="h-4 w-4" />
                </Link>
              </div>
            ) : null}
          </Section>
        ) : null}

        <Section
          id="join"
          kicker="Quy trình gia nhập"
          title="4 bước trở thành hội viên"
          subtitle="Đăng ký tài khoản chưa tạo tư cách hội viên. Sau khi hồ sơ doanh nghiệp được duyệt, bạn tự chọn hiệp hội để xin gia nhập."
        >
          <LandingJoinSteps homeHref={homeHref} />
        </Section>

        {landing?.showFeaturedMembers &&
        membership.data &&
        membership.data.featuredMembers.length > 0 ? (
          <Section id="members" tinted kicker="Mạng lưới" title="Hội viên tiêu biểu">
            <LandingFeaturedMembers members={membership.data.featuredMembers} />
          </Section>
        ) : null}
      </main>

      <LandingFooter site={site} contact={contact} />
    </div>
  );
}
