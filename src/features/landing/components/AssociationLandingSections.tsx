import type { ReactNode } from 'react';
import type { TenantSite } from '@/core/tenantSite';
import { Button, Icon } from '@/shared/ui';
import { formatDateTime } from '@/shared/utils/formatDateTime';
import type { PublicCommunityLanding, PublicMembershipLanding } from '../api/portalApi';
import { initials } from '@/shared/utils/initials';
import { PublicPackageBenefits } from './PublicPackageDetails';
import { PublicPackagePrice } from './PublicPackagePrice';
import { MOBILE_APP_DOWNLOAD_URL } from '@/shared/constants/mobileApp';

function parseEventDate(dateStr: string): { day: string; month: string } {
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return { day: '--', month: 'Th --' };
  return { day: String(d.getDate()).padStart(2, '0'), month: `Th ${d.getMonth() + 1}` };
}

export function Section({
  id,
  kicker,
  title,
  subtitle,
  children,
  tinted = false,
}: {
  id: string;
  kicker: string;
  title: string;
  subtitle?: string;
  children: ReactNode;
  tinted?: boolean;
}) {
  return (
    <section
      id={id}
      aria-labelledby={`${id}-title`}
      className={`portal-section ${tinted ? 'portal-section-tinted' : ''}`}
    >
      <div className="mx-auto w-full max-w-6xl px-4 py-12 sm:px-6 sm:py-16 lg:py-20">
        <div className="mb-8 max-w-2xl sm:mb-10">
          <p className="portal-section-kicker text-caption font-semibold uppercase tracking-[0.2em]">
            {kicker}
          </p>
          <h2 id={`${id}-title`} className="portal-section-title mt-3 text-fg">
            {title}
          </h2>
          {subtitle ? <p className="mt-3 text-body-lg text-fg-secondary">{subtitle}</p> : null}
        </div>
        {children}
      </div>
    </section>
  );
}

export function Notice({
  children,
  tone = 'neutral',
}: {
  children: ReactNode;
  tone?: 'neutral' | 'danger';
}) {
  return (
    <div
      className={`rounded-2xl border p-6 text-body ${tone === 'danger' ? 'border-danger/30 bg-danger/5 text-fg' : 'border-border bg-surface text-fg-secondary'}`}
    >
      {children}
    </div>
  );
}

/** Packages the association sells; details open in a dialog owned by the page. */
export function LandingPackageList({
  packages,
  onSelect,
}: {
  packages: PublicMembershipLanding['packages'];
  onSelect: (packageId: string) => void;
}) {
  return (
    <ul
      className={`grid gap-5 md:grid-cols-2 ${packages.length === 4 ? 'lg:grid-cols-4' : 'lg:grid-cols-3'}`}
    >
      {packages.map((p) => (
        <li key={p.packageId} className="portal-package-card group flex flex-col gap-4 p-6">
          <h3 className="text-[1.5rem] leading-snug text-fg">{p.name}</h3>
          <PublicPackagePrice pkg={p} />
          {p.description ? (
            <p className="line-clamp-3 text-body text-fg-secondary">{p.description}</p>
          ) : null}
          {p.limits.length > 0 ? (
            <div className="border-t border-border pt-4">
              <PublicPackageBenefits limits={p.limits} preview />
            </div>
          ) : null}
          <div className="mt-auto flex flex-col gap-2 pt-2">
            <Button
              variant="secondary"
              className="portal-secondary-action min-h-11"
              aria-label={`Xem chi tiết gói: ${p.name}`}
              onClick={() => onSelect(p.packageId)}
            >
              Xem chi tiết
            </Button>
          </div>
        </li>
      ))}
    </ul>
  );
}

export function LandingEventList({ events }: { events: PublicCommunityLanding['events'] }) {
  return (
    <ul className="grid gap-4 md:grid-cols-2">
      {events.map((ev) => {
        const date = parseEventDate(ev.startsAt);
        return (
          <li
            key={ev.eventId}
            className="portal-event-card flex items-start gap-4 p-5 sm:gap-5 sm:p-6"
          >
            <div
              aria-hidden="true"
              className="portal-event-date flex h-20 w-16 shrink-0 flex-col items-center justify-center gap-1 rounded-xl sm:w-[4.5rem]"
            >
              <span className="text-caption font-medium uppercase tracking-widest">
                {date.month}
              </span>
              <span className="text-[1.75rem] leading-none">{date.day}</span>
            </div>
            <div className="min-w-0 space-y-1.5">
              <h3 className="text-title text-fg">{ev.title}</h3>
              <p className="text-caption text-fg-muted">
                {formatDateTime(ev.startsAt)} – {formatDateTime(ev.endsAt)}
              </p>
              <p className="text-caption text-fg-secondary">
                {ev.online
                  ? 'Trực tuyến'
                  : ['Trực tiếp', [ev.venueName, ev.addressText].filter(Boolean).join(', ')]
                      .filter(Boolean)
                      .join(' · ')}
                {ev.paymentRequired ? ' · Có thu phí' : ' · Miễn phí'}
                {ev.registrationOpen ? ' · Đang mở đăng ký' : ''}
              </p>
              {ev.description ? (
                <p className="line-clamp-2 pt-1 text-body text-fg-secondary">{ev.description}</p>
              ) : null}
            </div>
          </li>
        );
      })}
    </ul>
  );
}

/** The existing mobile membership steps, with the APK served from the platform's main host. */
export function LandingJoinSteps({ homeHref }: { homeHref: string }) {
  return (
    <>
      <ol className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {[
          {
            title: 'Đăng ký tài khoản doanh nghiệp',
            desc: 'Tạo tài khoản doanh nghiệp và xác thực email. Tài khoản chưa gắn với hiệp hội nào.',
          },
          {
            title: 'Nộp hồ sơ doanh nghiệp',
            desc: 'Hoàn thiện thông tin và giấy tờ doanh nghiệp để quản trị nền tảng xét duyệt. Nếu được yêu cầu bổ sung, cập nhật và gửi lại hồ sơ.',
          },
          {
            title: 'Chọn hiệp hội và gửi yêu cầu',
            desc: 'Sau khi hồ sơ được duyệt, tự chọn hiệp hội trong danh sách và gửi yêu cầu gia nhập. Hiệp hội xem hồ sơ đã duyệt để quyết định tiếp nhận.',
          },
          {
            title: 'Chọn gói và thanh toán',
            desc: 'Khi hiệp hội chấp nhận, chọn gói hội viên và thanh toán. Tư cách hội viên được kích hoạt khi hệ thống xác nhận thanh toán thành công.',
          },
        ].map((item, index) => (
          <li key={item.title} className="portal-join-step flex flex-col gap-3 p-5 sm:p-6">
            <span
              aria-hidden="true"
              className="portal-step-number inline-flex h-10 w-10 items-center justify-center rounded-xl text-body-lg font-semibold"
            >
              {index + 1}
            </span>
            <h3 className="text-title text-fg">{item.title}</h3>
            <p className="text-body text-fg-secondary">{item.desc}</p>
          </li>
        ))}
      </ol>
      <div className="portal-join-actions">
        <div>
          <h3>Đăng ký trên ứng dụng BizConnect</h3>
          <p>Doanh nghiệp thực hiện các bước đăng ký và gia nhập trên ứng dụng Android.</p>
        </div>
        <a
          href={homeHref.replace(/\/$/, '') + MOBILE_APP_DOWNLOAD_URL}
          download
          className="portal-primary-action"
        >
          Tải ứng dụng Android <Icon name="arrowRight" className="h-4 w-4" />
        </a>
      </div>
    </>
  );
}

export function LandingFeaturedMembers({
  members,
}: {
  members: PublicMembershipLanding['featuredMembers'];
}) {
  return (
    <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      {members.map((m) => (
        <li key={m.companyId} className="portal-member-card flex items-center gap-3 p-4">
          <span
            aria-hidden="true"
            className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary-subtle text-body font-bold text-primary"
          >
            {initials(m.displayName) || 'DN'}
          </span>
          <span className="min-w-0 truncate font-semibold text-fg">{m.displayName}</span>
        </li>
      ))}
    </ul>
  );
}

export function LandingFooter({
  site,
  contact,
}: {
  site: TenantSite;
  contact: readonly (readonly [string, string])[];
}) {
  return (
    <footer id="contact" className="portal-footer">
      <div className="portal-container">
        <div className="portal-footer-main">
          <div>
            <p className="portal-section-kicker">Liên hệ hiệp hội</p>
            <p className="portal-footer-name portal-association-name">{site.displayName}</p>
            <p className="portal-footer-description">Thông tin liên hệ do hiệp hội cung cấp.</p>
          </div>
          {contact.length ? (
            <dl>
              {contact.map(([label, value]) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd>{label === 'Email' ? <a href={`mailto:${value}`}>{value}</a> : value}</dd>
                </div>
              ))}
            </dl>
          ) : (
            <p>Hiệp hội chưa cập nhật thông tin liên hệ.</p>
          )}
        </div>
        <div className="portal-footer-bottom">
          <span>Vận hành trên BizConnect.</span>
          <a href="#about">Về đầu trang ↑</a>
        </div>
      </div>
    </footer>
  );
}
