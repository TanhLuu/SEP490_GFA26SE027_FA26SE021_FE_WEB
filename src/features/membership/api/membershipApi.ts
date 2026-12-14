import {
  apiDownload,
  documentPageQuery,
  type DocumentPage,
  apiRequest,
  type HttpMethod,
  type RequestContext,
} from '@/core/api';
import type { Row } from '@/shared/types/records';
import type { AllowanceField } from '../model/allowanceContracts';
import type { PromotionPage, PromotionView } from '../model/promotionContracts';

const MEMBERSHIP = '/company-membership/api';
const id = encodeURIComponent;
type Query = Record<string, string | number | null | undefined>;

/** Who reads a membership record: the association (TENANT scope) or the member company (COMPANY scope). */
export interface MembershipScope {
  association: boolean;
  scopeId: string;
}
const association = (tenantId: string) => `${MEMBERSHIP}/association/tenants/${tenantId}`;
const owner = (companyId: string) => `${MEMBERSHIP}/companies/${companyId}`;
const scoped = (scope: MembershipScope) =>
  scope.association ? association(scope.scopeId) : owner(scope.scopeId);
/** An application is read by the association under its tenant, by the applicant directly. */
const applicationPath = (scope: MembershipScope, applicationId: string) =>
  scope.association
    ? `${association(scope.scopeId)}/membership-applications/${applicationId}`
    : `${MEMBERSHIP}/membership-applications/${applicationId}`;

const get = <T>(path: string, query?: Query, signal?: AbortSignal) =>
  apiRequest<T>(path, { authenticated: true, query, signal });
const send = <T = unknown>(
  path: string,
  method: HttpMethod,
  body: unknown,
  context: RequestContext = {},
) => apiRequest<T>(path, { method, body, authenticated: true, ...context });
const file = (path: string, signal?: AbortSignal, page?: DocumentPage) =>
  apiDownload(path, { authenticated: true, signal, query: documentPageQuery(page) });

export const membershipApi = {
  memberships: <T = Row>(scope: MembershipScope, query: Query, signal?: AbortSignal) =>
    get<T>(`${scoped(scope)}/memberships`, query, signal),
  membership: (scope: MembershipScope, membershipId: string, signal?: AbortSignal) =>
    get<Row>(`${scoped(scope)}/memberships/${membershipId}`, undefined, signal),
  /** history or package-history of one membership. */
  membershipSection: (
    scope: MembershipScope,
    membershipId: string,
    section: string,
    signal?: AbortSignal,
  ) => get<Row[]>(`${scoped(scope)}/memberships/${membershipId}/${section}`, undefined, signal),
  profile: (scope: MembershipScope, membershipId: string, signal?: AbortSignal) =>
    get<Row>(`${scoped(scope)}/memberships/${membershipId}/profile`, undefined, signal),
  viewDocument: (
    scope: MembershipScope,
    membershipId: string,
    documentId: string,
    signal?: AbortSignal,
    page?: DocumentPage,
  ) =>
    file(
      `${scoped(scope)}/memberships/${membershipId}/documents/${id(documentId)}/view`,
      signal,
      page,
    ),
  act: (
    scope: MembershipScope,
    membershipId: string,
    action: string,
    body: Row,
    context?: RequestContext,
  ) => send(`${scoped(scope)}/memberships/${membershipId}/${action}`, 'POST', body, context),
  cancelPurchase: (
    scope: MembershipScope,
    membershipId: string,
    subscriptionId: string,
    context?: RequestContext,
  ) =>
    send(
      `${scoped(scope)}/memberships/${membershipId}/package-subscriptions/${id(subscriptionId)}/cancel`,
      'POST',
      {},
      context,
    ),
  allowanceFields: (signal?: AbortSignal) =>
    get<AllowanceField[]>(`${MEMBERSHIP}/membership-allowance-fields`, undefined, signal),
};

export const applicationApi = {
  list: <T = Row>(scope: MembershipScope, query: Query, signal?: AbortSignal) =>
    get<T>(`${scoped(scope)}/membership-applications`, query, signal),
  get: (scope: MembershipScope, applicationId: string, signal?: AbortSignal) =>
    get<Row>(applicationPath(scope, applicationId), undefined, signal),
  /** approve / reject (association); a request is sent when it is created. */
  act: (
    scope: MembershipScope,
    applicationId: string,
    action: string,
    body: Row,
    context?: RequestContext,
  ) => send(`${applicationPath(scope, applicationId)}/${action}`, 'POST', body, context),
  viewApprovedDocument: (
    scope: MembershipScope,
    applicationId: string,
    documentId: string,
    signal?: AbortSignal,
    page?: DocumentPage,
  ) =>
    file(
      `${applicationPath(scope, applicationId)}/approved-business-documents/${id(documentId)}/view`,
      signal,
      page,
    ),
};

export const invitationApi = {
  list: <T = Row>(scope: MembershipScope, query: Query, signal?: AbortSignal) =>
    get<T>(`${scoped(scope)}/membership-invitations`, query, signal),
  /** cancel (association) or accept / decline (company). */
  respond: (
    scope: MembershipScope,
    invitationId: string,
    action: string,
    context?: RequestContext,
  ) =>
    send(`${scoped(scope)}/membership-invitations/${invitationId}/${action}`, 'POST', {}, context),
  invite: (tenantId: string, body: Record<string, unknown>, context?: RequestContext) =>
    send(`${association(tenantId)}/membership-invitations`, 'POST', body, context),
  /** Invitable ACTIVE companies; requires a search term. */
  companyLookup: <T>(tenantId: string, query: Query, signal?: AbortSignal) =>
    get<T>(`${association(tenantId)}/company-lookup`, query, signal),
};

/** Membership plans, promotions and renewal reminders of one association. */
export const packageApi = {
  list: <T = Row>(tenantId: string, query: Query, signal?: AbortSignal) =>
    get<T>(`${association(tenantId)}/membership-packages`, query, signal),
  save: (tenantId: string, packageId: string | null, fields: Row, context?: RequestContext) =>
    packageId
      ? send(`${association(tenantId)}/membership-packages/${packageId}`, 'PUT', fields, context)
      : send(`${association(tenantId)}/membership-packages`, 'POST', fields, context),
  setActive: (tenantId: string, packageId: string, active: boolean, context?: RequestContext) =>
    send(
      `${association(tenantId)}/membership-packages/${packageId}/${active ? 'activate' : 'deactivate'}`,
      'POST',
      {},
      context,
    ),
  promotions: (tenantId: string, query: Query, signal?: AbortSignal) =>
    get<PromotionPage>(`${association(tenantId)}/membership-promotions`, query, signal),
  savePromotion: (
    tenantId: string,
    promotionId: string | undefined,
    body: unknown,
    context?: RequestContext,
  ) =>
    send<PromotionView>(
      `${association(tenantId)}/membership-promotions${promotionId ? `/${promotionId}` : ''}`,
      promotionId ? 'PUT' : 'POST',
      body,
      context,
    ),
  endPromotion: (tenantId: string, promotionId: string, context?: RequestContext) =>
    send(
      `${association(tenantId)}/membership-promotions/${promotionId}/end`,
      'POST',
      undefined,
      context,
    ),
  deletePromotion: (tenantId: string, promotionId: string, context?: RequestContext) =>
    send(
      `${association(tenantId)}/membership-promotions/${promotionId}`,
      'DELETE',
      undefined,
      context,
    ),
  reminderPolicy: <T>(tenantId: string, signal?: AbortSignal) =>
    get<T>(
      `${MEMBERSHIP}/association/tenants/${id(tenantId)}/membership-reminder-policy`,
      undefined,
      signal,
    ),
  saveReminderPolicy: (
    tenantId: string,
    daysBefore: number[],
    version: number,
    context?: RequestContext,
  ) =>
    send(
      `${MEMBERSHIP}/association/tenants/${id(tenantId)}/membership-reminder-policy`,
      'PUT',
      { daysBefore, version },
      context,
    ),
  aiQuestionLimit: (tenantId: string, signal?: AbortSignal) =>
    get<{ maxQuestionsPerMemberMonth: number }>(
      `${MEMBERSHIP}/association/tenants/${id(tenantId)}/ai-question-limit`,
      undefined,
      signal,
    ),
};
