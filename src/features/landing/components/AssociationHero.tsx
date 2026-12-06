import type { TenantSite } from '@/core/tenantSite';
import { BrandImage } from '@/shared/ui/BrandImage';
import { initials } from '../model/portalIdentity';
import { LegalVerifiedBadge } from './LegalVerifiedBadge';

export function AssociationHero({
  site,
  memberCount,
}: {
  site: TenantSite;
  memberCount: string | null;
}) {
  const name = site.shortName ? `${site.displayName} (${site.shortName})` : site.displayName;
  return (
    <section id="about" className="portal-hero" aria-labelledby="association-title">
      <div className="portal-container portal-hero-grid">
        <div className="portal-hero-copy">
          <p className="portal-section-kicker">Hiệp hội doanh nghiệp</p>
          <h1 id="association-title" className="portal-association-name">
            {name}
          </h1>
          <div className="portal-verified">
            <LegalVerifiedBadge tenantId={site.tenantId} />
          </div>
          {site.description ? (
            <p className="portal-description">{site.description}</p>
          ) : (
            <p className="portal-description">Hiệp hội chưa cập nhật phần giới thiệu.</p>
          )}
          {site.landing?.tagline ? <p className="portal-tagline">{site.landing.tagline}</p> : null}
          <div className="portal-hero-actions">
            <a href="#join" className="portal-primary-action">
              Hướng dẫn gia nhập <span aria-hidden="true">↗</span>
            </a>
            {site.landing?.showPackages ? (
              <a href="#packages" className="portal-outline-action">
                Xem gói hội viên
              </a>
            ) : null}
          </div>
        </div>
        <aside className="portal-overview" aria-label="Thông tin hiệp hội">
          <BrandImage
            src={site.logoUrl}
            alt={`Logo ${site.displayName}`}
            className="portal-overview-logo"
            fallback={
              <span className="portal-overview-monogram" aria-hidden="true">
                {initials(site.shortName || site.displayName) || 'HH'}
              </span>
            }
          />
          <p className="portal-overview-name">{site.displayName}</p>
          <p className="portal-overview-caption">Trang thông tin công khai</p>
          {memberCount ? (
            <div className="portal-overview-members" aria-label="Quy mô hội viên">
              {memberCount}
            </div>
          ) : null}
          <dl className="portal-overview-contact">
            {site.addressText ? (
              <div>
                <dt>Địa chỉ</dt>
                <dd>{site.addressText}</dd>
              </div>
            ) : null}
            {site.contactEmail ? (
              <div>
                <dt>Email</dt>
                <dd>
                  <a href={`mailto:${site.contactEmail}`}>{site.contactEmail}</a>
                </dd>
              </div>
            ) : null}
            {site.contactPhone ? (
              <div>
                <dt>Điện thoại</dt>
                <dd>{site.contactPhone}</dd>
              </div>
            ) : null}
          </dl>
          <a href="#contact" className="portal-text-link">
            Liên hệ hiệp hội <span aria-hidden="true">↗</span>
          </a>
        </aside>
      </div>
    </section>
  );
}
