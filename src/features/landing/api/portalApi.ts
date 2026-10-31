import { apiRequest } from '@/core/api';
import type { PackagePromotionOffer } from '@/features/membership/model/promotionContracts';
import type { ArticleResponse, CommunityPage } from '@/features/community/model/contracts';

/** A benefit a package includes; `limit` null = unlimited. Names and units are catalog data. */
export interface PublicPackageLimit {
  name: string;
  unit: string;
  limit: number | null;
  fieldName: string;
  periodLabel: string;
}

export interface PublicPackage {
  packageId: string;
  name: string;
  description: string | null;
  price: number | null;
  billingCycle: string | null;
  limits: PublicPackageLimit[];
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
  articles: (tenantId: string, page: number, pageSize: number, signal?: AbortSignal) =>
    apiRequest<CommunityPage<PublicArticle>>(
      `/community-event/api/public/tenants/${e(tenantId)}/articles`,
      {
        query: { page, pageSize },
        signal,
      },
    ),
  article: (tenantId: string, articleId: string, signal?: AbortSignal) =>
    apiRequest<ArticleResponse>(
      `/community-event/api/public/tenants/${e(tenantId)}/articles/${e(articleId)}`,
      { signal },
    ),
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
