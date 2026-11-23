import { apiRequest, type RequestContext } from '@/core/api';

const ADMIN = '/notification/api/admin';
const CONFIGURATION = `${ADMIN}/email-configuration`;
const TEMPLATES = `${ADMIN}/email-templates`;
const post = (path: string, body: unknown, context: RequestContext = {}) =>
  apiRequest(path, { method: 'POST', body, authenticated: true, ...context });

/** Platform e-mail delivery (SMTP) and system e-mail templates, managed by Super Admin. */
export const notificationAdminApi = {
  emailConfiguration: <T>(signal?: AbortSignal) =>
    apiRequest<T>(CONFIGURATION, { authenticated: true, signal }),
  saveEmailConfiguration: (body: Record<string, unknown>, context: RequestContext = {}) =>
    apiRequest(CONFIGURATION, { method: 'PUT', body, authenticated: true, ...context }),
  setEmailConfigurationActive: (active: boolean, version: number, context?: RequestContext) =>
    post(`${CONFIGURATION}/${active ? 'activate' : 'deactivate'}`, { version }, context),
  /** Checks the saved SMTP settings without sending mail. */
  testEmailConfiguration: (context?: RequestContext) =>
    post(`${CONFIGURATION}/test`, undefined, context),
  templates: <T>(signal?: AbortSignal) => apiRequest<T>(TEMPLATES, { authenticated: true, signal }),
  template: <T>(templateId: string, signal?: AbortSignal) =>
    apiRequest<T>(`${TEMPLATES}/${templateId}`, { authenticated: true, signal }),
  createTemplateVersion: (templateId: string, payload: unknown, context?: RequestContext) =>
    post(`${TEMPLATES}/${templateId}/versions`, payload, context),
  activateTemplateVersion: (
    templateId: string,
    versionId: string,
    expectedActiveVersionId: string | null,
    context?: RequestContext,
  ) =>
    post(
      `${TEMPLATES}/${templateId}/versions/${versionId}/activate`,
      { expectedActiveVersionId },
      context,
    ),
};
