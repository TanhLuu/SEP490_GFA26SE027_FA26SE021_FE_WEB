import { loadAllPages } from '@/shared/loadAllPages';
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
  publicProfile: (companyId: string, signal?: AbortSignal) =>
    get<Row>(`${company(companyId)}/public-profile`, undefined, signal, false),
  /** Owner pickers read the public catalog; Super Admin reads the administered one. */
  industries: (admin: boolean, query: Query, signal?: AbortSignal) =>
    get<Row | Row[]>(`/${admin ? 'admin/' : ''}industries`, query, signal),
};

const ADMIN_CASES = '/admin/verification-cases';

/** Super Admin review of companies, verification cases and reverification. */
export const adminCompanyApi = {
  companies: (query: Query, signal?: AbortSignal) => get<Row>('/admin/companies', query, signal),
  company: (companyId: string, signal?: AbortSignal) =>
    get<Row>(`/admin/companies/${companyId}`, undefined, signal),
  /** The tax authority's public record for a tax ID (advisory, cached by the service). */
  taxRegistry: (taxId: string, signal?: AbortSignal) =>
    get<Row>(`/admin/companies/tax-registry/${id(taxId)}`, undefined, signal),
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
  /** submit / resubmit / cancel (owner) or approve / request-more-info / cancel (admin). */
  act: (
    registrationId: string,
    admin: boolean,
    action: string,
    body: Row,
    context?: RequestContext,
  ) => send(`${registration(registrationId, admin)}/${action}`, 'POST', body, context),
};

const DOCUMENT_TYPES = '/admin/registration-document-types';
const INDUSTRIES = '/admin/industries';

/** Platform catalogs administered by Super Admin. */
export const catalogApi = {
  documentTypes: <T>(query: Query, signal?: AbortSignal) => get<T>(DOCUMENT_TYPES, query, signal),
  /** In-use types for businesses (registration and reverification); the endpoint returns a page. */
  activeDocumentTypes: (signal?: AbortSignal) =>
    loadAllPages((page) =>
      get<{ items: RegistrationDocumentType[]; total: number }>(
        DOCUMENT_TYPES,
        { status: 'ACTIVE', audience: 'BUSINESS', page, pageSize: 100 },
        signal,
      ),
    ),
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
  deleteIndustry: (industryId: unknown, version: string, context?: RequestContext) =>
    send(
      `${INDUSTRIES}/${String(industryId)}?version=${encodeURIComponent(version)}`,
      'DELETE',
      undefined,
      context,
    ),
};
