# Super Admin AI administration

Web calls the existing Gateway `/platform-tenant` route. Platform authenticates the real
IAM token and live session/PLATFORM authority through its existing SuperAdminOnly policy.
Controller -> MediatR -> application authorization/tenant existence -> typed AI HTTP client.
AI private `/internal/ai/admin/**` routes remain blocked by Gateway. Browser headers and
tokens are never forwarded to AI. Platform signs a 120-second RS256 service JWT with its
existing dedicated AiServiceAuthentication key. AI must allow `platform-tenant-service`
in AI_ADMIN_SERVICE_SUBJECTS and pins this subject to AI_PLATFORM_ENTITLEMENT_KEY_ID.

## Browser contract

Token counter reset (SA only): `POST /tenants/{tenantId}/token-usage/reset` for one association,
or `POST /token-usage/reset` for all associations, regardless of list filters/page. Body:
`{periodKind: "DAILY" | "MONTHLY" | "BOTH", requestId: UUID}`. Response:
`{requestId, tenantId, periodKind, affectedTenants, clearedTokens, resetAt, duplicate}`.
The actor comes from the live authenticated SA account, never the browser body. Same operation ID
retries do not reset again; conflicting reuse returns `409 AI_TOKEN_RESET_CONFLICT`.
Only current selected UTC period counters are cleared. Preserve reservations in flight, historical
usage and package limits. Running completions are charged after reset. AI migration `d8a1f203b467`
adds the transactional audit table. Reset does not change entitlement or grant AI access.

All responses are camelCase. All routes below start with `/platform-tenant/api/admin/platform/ai`.
GET providers/models return complete arrays; no invented pagination. PUT is create-or-update.

| Method | Path | Body / response |
| --- | --- | --- |
| GET | /adapters | AiAdapterResponse[] {code, displayName, defaultBaseUrl, requiresApiKey, supportsStructuredOutput, supportsModelList} |
| POST | /entitlements/sync?tenantId= | {sent, failed}; pushes current AI entitlements now (one tenant, or all when omitted) |
| GET | /providers | AiProviderResponse[] (credentialConfigured, credentialUpdatedAt; never the key) |
| PUT | /providers/{code} | displayName, providerKind (LOCAL/REMOTE), adapterType (code from /adapters), baseUrl, apiKey (write-only; null keeps the stored key), clearApiKey, isEnabled |
| GET | /models | AiModelResponse[] |
| PUT | /models/{code} | providerCode, displayName, providerModelName, modelKind (CHAT/EMBEDDING), contextWindow?, maxOutputTokens?, isEnabled |
| GET | /statistics | models[] {providerCode, modelCode, displayName, requests, succeeded, failed, inputTokens, outputTokens, totalTokens}, accountedTokensAllTime |
| GET | /tenants/{tenantId}/model-policy | tenantId, aiModels, aiTokenPolicy, sourcePlanVersionId, effectiveUntil |
| GET | /tenants/{tenantId}/token-usage | tenantId, policyConfigured, daily/monthly {periodStart, periodEnd, budget, usedTokens, reservedTokens, remainingTokens, unlimited, resetAt}, models[], accountedTokensAllTime |

Provider response additionally contains id, code, createdAt, updatedAt. Model response contains
id, providerId, code, createdAt, updatedAt (no providerCode; Web joins the provider list).
Optional numeric limits are null for no configured ceiling; positive integers otherwise.
Output-token/context-window limits are at most int32. Web accepts safe integers only.
Periods/reset are UTC. Editing budgets preserves usage and reservations; it never resets counts.
Existing historical provider/model identity conflicts return 409. Per-Tenant configuration GET/PUT have been removed (404). Validation returns 400/422. Downstream authentication,
transport/configuration failure maps to safe 503 (not a browser-session 401). Other 404/409 and safe
AI codes are preserved. Browser responses exclude unexpected downstream properties.

No actual credential/key/token is returned; providers report only `credentialConfigured`. The API key
is write-only, sealed by the AI Service and effective on the next call without a restart. Codes:
`AI_ADMIN_API_KEY_REQUIRED` (400), `AI_CREDENTIAL_ENCRYPTION_UNAVAILABLE` (503). REMOTE requires HTTPS; AI's existing destination
validation remains authoritative. Platform-to-AI uses existing AiEntitlement BaseUrl/AllowedAuthority:
HTTPS in Production, explicit Development loopback HTTP only; no redirects, cookies or automatic retry.

Model/provider metadata remains global SuperAdmin administration. AI model selection and limits are
owned by the purchased package; there is no Tenant-specific configuration form or write API.
The Web route `/admin/ai/statistics` shows all-time model execution statistics and links to
`/admin/ai/statistics/:tenantId` for purchased models and current UTC day/month counters.
Old `/admin/ai/tenants` links lead to statistics, never to editable operational configuration.

Package quotas use the existing PlanVersionQuota schema: AI_OUTPUT_TOKENS,
AI_TOKENS_PER_DAY and AI_TOKENS_PER_MONTH under AI_ACCESS. Omitted limits are unlimited at the
package layer; zero prevents further usage. Model/request output ceilings still apply.
The signed projection adds ai_token_policy, requiring AI migration f30b98e176a4 after e91ac042f773.
It is immutable for a purchased PlanVersion, including during a newer sync revision.
No existing Tenant configuration row is read to select a model or admit/reserve tokens.
Historical rows remain stored; no table/data is deleted. A missing model/token policy denies
provider execution until a valid purchased package policy is synced.

Usage APIs are read-only and work after entitlement expiry or when no legacy configuration
exists. They do not grant AI access. Model statistics count executions, not provider attempts,
and sum the final execution's recorded input/output/total tokens. AccountedTokensAllTime includes
conservative failed-attempt estimates from reservations; these unknown tokens are not incorrectly
assigned to the final model. Usage/reservations are preserved on package change. No API keys,
prompts or generated responses are returned. All statistics retain SuperAdminOnly live IAM checks
and the dedicated authenticated Platform-to-AI boundary.


## Ordered package models and connection probes

Only Super Admin may call POST /providers/{code}/test (empty body) and
POST /models/{code}/test ({providerCode}). Response: success, code, providerCode,
modelCode (nullable), modelAvailable (nullable), modelKindSupported (nullable), checkedAt. The AI service probes
GET /v1/models with stored provider credentials, bounded timeout and response size,
no redirects and no completion. This is not a generation-quality or embedding test.

PlanConfigurationRequest/CreatePlanVersionRequest and PlanVersionResponse add
aiModels: ordered array of {providerCode, modelCode}, at most 8 distinct references.
Explicit AI_ACCESS configurations require enabled CHAT models and enabled providers.
The order selects the first eligible model, then the next package model on provider
availability failure. Each model is attempted once; authorization, quota, invalid output
or business validation never trigger failover. Uncertain failed attempts consume a
conservative token estimate; another attempt requires enough budget.
Purchased PlanVersions are immutable. New policy applies to new purchases/renewals.
NULL or an explicit empty list on old versions denies model execution. Metadata-only edits preserve a legacy policy; a new AI configuration
must choose models. Policy is synced with the existing signed entitlement revision,
lease, REST and gRPC. No public/private auth boundary changes.

GET /tenants/{tenantId}/model-policy reads the signed purchased model/token policy without creating
any operational configuration. REST and gRPC carry the same ai_token_policy object; gRPC requires
both model_policy_applied and token_policy_applied acknowledgements where applicable. A missing
acknowledgement triggers secure REST fallback, never silent loss of model/budget constraints.

## Provider and model deletion

SUPER_ADMIN uses DELETE /providers/{code} and DELETE /models/{code}?providerCode={providerCode}.
Both return 200 {deleted:true}. The provider query is required for models because model codes are provider-scoped.
Platform blocks deletion if any package version references the provider/model. AI also blocks existing
models, execution history, legacy configuration or entitlement policy references (409 with
AI_ADMIN_PROVIDER_HAS_MODELS, AI_ADMIN_RESOURCE_IN_USE or AI_ADMIN_PACKAGE_REFERENCE).
No cascade deletion, usage/history removal, schema change or migration. Missing resources return 404.
The Web lists providers at /admin/ai/providers; /admin/ai/models redirects there.
Opening a provider navigates to /admin/ai/providers/:providerCode, showing provider details
and only its models. Model creation, edits, tests and deletion use that provider code.


## Shared provider model for Chat and Embedding

The same providerModelName may have one CHAT configuration and one EMBEDDING configuration
under the same provider. Use a distinct generated code for each configuration; the model
binary at the provider is not duplicated. Each configuration keeps its own limits, history
and package references. Execution selects the matching kind and its correct protocol endpoint.
The same provider/name/kind remains unique (409 AI_ADMIN_MODEL_KIND_ALREADY_CONFIGURED).
An existing configuration with execution history cannot be repurposed by changing name/kind.

AI migration e41a2c7b9506 changes only the ai_models unique constraint from
(provider_id, provider_model_name) to (provider_id, provider_model_name, model_kind).
It adds/removes no tables, columns or rows.

For LOCAL OpenAI-compatible providers rooted at / or /v1, AI additionally attempts the
read-only Ollama POST /api/show metadata endpoint. completion declares CHAT support;
embedding declares EMBEDDING support. Explicitly incompatible kinds fail save with
400 AI_ADMIN_MODEL_KIND_UNSUPPORTED or return AI_CONNECTION_MODEL_KIND_UNSUPPORTED on a test.
No inference is performed. Metadata resolves Ollama aliases such as name:latest.
modelKindSupported is true/false only when capabilities are known; null means unverified.
Unknown/unavailable metadata does not prevent manual configuration, nor imply dual support.
Adapter support for embeddings remains mandatory. No additional SA endpoints or Mobile
administration screens are introduced.
