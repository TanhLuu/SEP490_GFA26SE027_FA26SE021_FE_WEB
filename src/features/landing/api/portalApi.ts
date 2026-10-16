import { apiRequest } from '@/core/api';
import type { PackagePromotionOffer } from '@/features/membership/model/promotionContracts';

/** A benefit a package includes; `limit` null = unlimited. Names and units are catalog data. */
export interface PublicBenefitLimit {
  name: string;
  unit: string;
  limit: number | null;
  resetPeriod: 'NONE' | 'MONTH' | 'TERM' | string;
}

export interface PublicPackage {
  packageId: string;
  name: string;
  description: string | null;
  price: number | null;
  billingCycle: string | null;
  limits: PublicBenefitLimit[];
  promotion?: PackagePromotionOffer | null;
}

export interface PublicMember {
  companyId: string;
  displayName: string;
}

export interface PublicMembershipLanding {
  tenantId: string;
  packages: PublicPackage[];
  activeMemberCount: number;
  featuredMembers: PublicMember[];
}

export interface PublicEvent {
  eventId: string;
  title: string;
  description: string | null;
  startsAt: string;
  endsAt: string;
  venueName: string | null;
  addressText: string | null;
  online: boolean;
  paymentRequired: boolean;
  registrationOpen: boolean;
}

export interface PublicArticle {
  articleId: string;
  title: string;
  summary: string | null;
  publishedAt: string;
  coverObjectKey?: string | null;
}

export interface PublicCommunityLanding {
  tenantId: string;
  events: PublicEvent[];
  articles: PublicArticle[];
}

const e = encodeURIComponent;

/** Anonymous portal reads; the services return only public offers and PUBLIC published content. */
export const portalApi = {
  membership: (tenantId: string, featuredLimit: number, signal?: AbortSignal) =>
    apiRequest<PublicMembershipLanding>(
      `/company-membership/api/public/tenants/${e(tenantId)}/landing`,
      {
        query: { featuredLimit },
        signal,
      },
    ),
  community: (
    tenantId: string,
    limits: { events: number; articles: number },
    signal?: AbortSignal,
  ) =>
    apiRequest<PublicCommunityLanding>(
      `/community-event/api/public/tenants/${e(tenantId)}/landing`,
      {
        query: limits,
        signal,
      },
    ),
};
