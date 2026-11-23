import {
  apiDownload,
  documentPageQuery,
  type DocumentPage,
  apiRequest,
  gatewayUrl,
  iamPath,
  type HttpMethod,
  type RequestContext,
} from '@/core/api';
import type { Row } from '@/shared/types/records';
import type { RegistrationDocumentType } from '../model/documentTypes';

const COMPANY = '/company-membership/api';
type Query = Record<string, string | number | null | undefined>;
export interface PageResult<T = Row> {
  items: T[];
  total: number;
}

const get = <T>(path: string, query?: Query, signal?: AbortSignal, authenticated = true) =>
  apiRequest<T>(`${COMPANY}${path}`, { authenticated, query, signal });
const send = <T = unknown>(
  path: string,
  method: HttpMethod,
  body: unknown,
  context: RequestContext = {},
) => apiRequest<T>(`${COMPANY}${path}`, { method, body, authenticated: true, ...context });
const file = (path: string, signal?: AbortSignal, page?: DocumentPage) =>
  apiDownload(`${COMPANY}${path}`, { authenticated: true, signal, query: documentPageQuery(page) });
const id = encodeURIComponent;
const company = (companyId: string) => `/companies/${companyId}`;

/** The signed-in owner's company profile and its directory-facing settings. */
export const companyApi = {
  /** Public logo endpoint; changing its stored reference also bypasses the previous image cache. */
  logoUrl: (companyId: string, reference: string) =>
    gatewayUrl(`${COMPANY}/companies/${id(companyId)}/logo?v=${id(reference)}`),
  get: (companyId: string, signal?: AbortSignal) => get<Row>(company(companyId), undefined, signal),
  update: (companyId: string, fields: Row, context?: RequestContext) =>
    send(company(companyId), 'PUT', fields, context),
  savePublicProfile: (companyId: string, values: Row, version: number, context?: RequestContext) =>
    send(`${company(companyId)}/public-profile-settings`, 'PUT', { ...values, version }, context),
  addIndustry: (companyId: string, industryId: string, version: number, context?: RequestContext) =>
    send(`${company(companyId)}/industries/${industryId}`, 'PUT', { version }, context),
  removeIndustry: (
    companyId: string,
    industryId: string,
    version: number,
    context?: RequestContext,
  ) => send(`${company(companyId)}/industries/${industryId}`, 'DELETE', { version }, context),
  publicProfile: (companyId: string, signal?: AbortSignal) =>
    get<Row>(`${company(companyId)}/public-profile`, undefined, signal, false),
  memberships: (companyId: string, query: Query, signal?: AbortSignal) =>
    get<PageResult>(`${company(companyId)}/memberships`, query, signal),
  applications: (companyId: string, query: Query, signal?: AbortSignal) =>
    get<PageResult>(`${company(companyId)}/membership-applications`, query, signal),
  invitations: (companyId: string, query: Query, signal?: AbortSignal) =>
    get<PageResult>(`${company(companyId)}/membership-invitations`, query, signal),
  /** Owner pickers read the public catalog; Super Admin reads the administered one. */
  industries: (admin: boolean, query: Query, signal?: AbortSignal) =>
    get<Row | Row[]>(`/${admin ? 'admin/' : ''}industries`, query, signal),
};

const ownerCase = (companyId: string, caseId: string) =>
  `${company(companyId)}/verification-cases/${caseId}`;
export type OwnerCaseAction = 'submit' | 'cancel';

/** Verified-field change requests and reverification, owner side. */
export const ownerVerificationApi = {
  cases: (companyId: string, signal?: AbortSignal) =>
    get<Row[]>(`${company(companyId)}/verification-cases`, undefined, signal),
  get: (companyId: string, caseId: string, signal?: AbortSignal) =>
    get<Row>(ownerCase(companyId, caseId), undefined, signal),
  documentTypes: <T>(companyId: string, signal?: AbortSignal) =>
    get<T>(`${company(companyId)}/change-requests/document-types`, undefined, signal),
  createChangeRequest: (companyId: string, values: Row, context?: RequestContext) =>
    send<Row>(`${company(companyId)}/change-requests`, 'POST', values, context),
  updateChangeRequest: (
    companyId: string,
    caseId: string,
    values: Row,
    version: number,
    context?: RequestContext,
  ) =>
    send(`${company(companyId)}/change-requests/${caseId}`, 'PUT', { ...values, version }, context),
  uploadDocument: (companyId: string, caseId: string, form: FormData, context?: RequestContext) =>
    send<Row>(`${ownerCase(companyId, caseId)}/documents/upload`, 'POST', form, context),
  deleteDocument: (
    companyId: string,
    caseId: string,
    documentId: string,
    version: number,
    context?: RequestContext,
  ) =>
    send(`${ownerCase(companyId, caseId)}/documents/${documentId}`, 'DELETE', { version }, context),
  viewDocument: (
    companyId: string,
    caseId: string,
    documentId: string,
    signal?: AbortSignal,
    page?: DocumentPage,
  ) => file(`${ownerCase(companyId, caseId)}/documents/${documentId}/view`, signal, page),
  act: (
    companyId: string,
    caseId: string,
    action: OwnerCaseAction,
    version: number,
    context?: RequestContext,
  ) => send(`${ownerCase(companyId, caseId)}/${action}`, 'POST', { version }, context),
  profileChanges: (companyId: string, signal?: AbortSignal) =>
    get<Row[]>(`${company(companyId)}/profile-changes`, undefined, signal),
};

const ADMIN_CASES = '/admin/verification-cases';

/** Super Admin review of companies, verification cases and reverification. */
export const adminCompanyApi = {
  companies: (query: Query, signal?: AbortSignal) => get<Row>('/admin/companies', query, signal),
  company: (companyId: string, signal?: AbortSignal) =>
    get<Row>(`/admin/companies/${companyId}`, undefined, signal),
  /** suspend / restore with the platform's reason. */
  act: (
    companyId: string,
    action: string,
    reason: string,
    version: number,
    context?: RequestContext,
  ) => send(`/admin/companies/${companyId}/${action}`, 'POST', { reason, version }, context),
  requestReverification: (companyId: string, body: Row, context?: RequestContext) =>
    send(`/admin/companies/${companyId}/reverification`, 'POST', body, context),
  profileChanges: (companyId: string, signal?: AbortSignal) =>
    get<Row[]>(`/admin/companies/${companyId}/profile-changes`, undefined, signal),
  /** Owner accounts are IAM data. */
  owners: (companyId: string, signal?: AbortSignal) =>
    apiRequest<Row[]>(iamPath(`/api/admin/companies/${companyId}/owners`), {
      authenticated: true,
      signal,
    }),
  cases: (query: Query, signal?: AbortSignal) => get<Row>(ADMIN_CASES, query, signal),
  case: (caseId: string, signal?: AbortSignal) =>
    get<Row>(`${ADMIN_CASES}/${caseId}`, undefined, signal),
  decide: (caseId: string, decision: string, body: Row, context?: RequestContext) =>
    send(`${ADMIN_CASES}/${caseId}/${decision}`, 'POST', body, context),
  viewCaseDocument: (
    caseId: string,
    documentId: string,
    signal?: AbortSignal,
    page?: DocumentPage,
  ) => file(`${ADMIN_CASES}/${caseId}/documents/${documentId}/view`, signal, page),
};

const registration = (registrationId: string, admin = false) =>
  `/${admin ? 'admin/' : ''}business-registrations/${registrationId}`;

/** Business registrations: the applicant's own (owner) and Super Admin review (admin). */
export const registrationApi = {
  mine: (query: Query, signal?: AbortSignal) =>
    get<Row>('/business-registrations/mine', query, signal),
  create: (fields: Row, context?: RequestContext) =>
    send<Row>('/business-registrations', 'POST', fields, context),
  queue: (query: Query, signal?: AbortSignal) =>
    get<Row>('/admin/business-registrations', query, signal),
  get: (registrationId: string, admin: boolean, signal?: AbortSignal) =>
    get<Row>(registration(registrationId, admin), undefined, signal),
  history: (registrationId: string, admin: boolean, signal?: AbortSignal) =>
    get<Row[]>(`${registration(registrationId, admin)}/history`, undefined, signal),
  documents: (registrationId: string, admin: boolean, signal?: AbortSignal) =>
    get<Row[]>(`${registration(registrationId, admin)}/documents`, undefined, signal),
  viewDocument: (
    registrationId: string,
    admin: boolean,
    documentId: string,
    signal?: AbortSignal,
    page?: DocumentPage,
  ) =>
    file(`${registration(registrationId, admin)}/documents/${id(documentId)}/view`, signal, page),
  update: (registrationId: string, body: Row, context?: RequestContext) =>
    send(registration(registrationId), 'PUT', body, context),
  /** submit / resubmit (owner) or approve / request-more-info (admin). */
  act: (
    registrationId: string,
    admin: boolean,
    action: string,
    body: Row,
    context?: RequestContext,
  ) => send(`${registration(registrationId, admin)}/${action}`, 'POST', body, context),
  uploadDocument: (registrationId: string, form: FormData, context?: RequestContext) =>
    send<Row>(`${registration(registrationId)}/documents/upload`, 'POST', form, context),
  deleteDocument: (
    registrationId: string,
    documentId: string,
    version: number,
    context?: RequestContext,
  ) =>
    send(`${registration(registrationId)}/documents/${documentId}`, 'DELETE', { version }, context),
};

const DOCUMENT_TYPES = '/admin/registration-document-types';
const INDUSTRIES = '/admin/industries';

/** Platform catalogs administered by Super Admin. */
export const catalogApi = {
  documentTypes: <T>(query: Query, signal?: AbortSignal) => get<T>(DOCUMENT_TYPES, query, signal),
  /** In-use types for businesses (registration and reverification); the endpoint returns a page. */
  activeDocumentTypes: async (signal?: AbortSignal) =>
    (
      await get<{ items: RegistrationDocumentType[] }>(
        DOCUMENT_TYPES,
        { status: 'ACTIVE', audience: 'BUSINESS', page: 1, pageSize: 100 },
        signal,
      )
    ).items,
  saveDocumentType: (
    documentTypeId: string | undefined,
    values: unknown,
    context?: RequestContext,
  ) =>
    documentTypeId
      ? send(`${DOCUMENT_TYPES}/${documentTypeId}`, 'PUT', values, context)
      : send(DOCUMENT_TYPES, 'POST', values, context),
  deleteDocumentType: (documentTypeId: string, version: number, context?: RequestContext) =>
    send(`${DOCUMENT_TYPES}/${documentTypeId}`, 'DELETE', { version }, context),
  industries: (query: Query, signal?: AbortSignal) => get<Row>(INDUSTRIES, query, signal),
  /** Industry rows are untyped records: the id is whatever the catalog returned. */
  saveIndustry: (industryId: unknown, body: unknown, context?: RequestContext) =>
    industryId
      ? send(`${INDUSTRIES}/${String(industryId)}`, 'PUT', body, context)
      : send(INDUSTRIES, 'POST', body, context),
  deleteIndustry: (industryId: unknown, context?: RequestContext) =>
    send(`${INDUSTRIES}/${String(industryId)}`, 'DELETE', undefined, context),
};
