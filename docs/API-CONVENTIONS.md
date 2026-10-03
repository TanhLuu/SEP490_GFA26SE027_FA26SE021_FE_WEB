# BizConnect Web Frontend — API Conventions

| Attribute | Value |
|-----------|-------|
| **API client convention** | DEFINED |
| **Runtime API client** | NOT YET IMPLEMENTED |

> This document is the canonical owner of: Web backend communication
> conventions, API Gateway rule, DTO/contract handling, error mapping, and
> pagination.
>
> For authentication token handling, see [AUTH-FLOW.md](AUTH-FLOW.md).
> For role and permission context, see [ROLE-PERMISSION-MATRIX.md](ROLE-PERMISSION-MATRIX.md).

---

## 1. Communication Architecture

All Web frontend API communication flows through the **API Gateway**:

```
Web Frontend (src/core/api/)
            ↓
       API Gateway
            ↓
     Backend Services
```

**Rules:**
- Do NOT hard-code direct microservice URLs inside features.
- Do NOT construct backend URLs from individual microservice hostnames within feature code.
- Do NOT assume any specific microservice deployment address in code.

**Environment-specific gateway base URLs** must be centralized in the
application configuration layer (`src/app/config/`) using environment variables
(e.g., `VITE_API_GATEWAY_URL` when initialized). They are not hard-coded values
in documentation or feature modules.

> During local development, the API Gateway is accessible via local environment
> configuration (conventionally around port 5000). Treat all deployment URLs
> as **environment configuration**, not canonical documentation constants.

---

## 2. Inspect Contract Before Integrating

> **STOP RULE:** Before implementing any API integration, a coding agent
> **must** inspect the real backend service contract.

Contract sources (in priority order):

1. `contracts/openapi/` — OpenAPI/Swagger specifications
2. Backend service FE integration documents
3. Backend controller and DTO source

**If no contract exists** for the required service endpoint:

```
STOP — report the missing contract dependency.
Do NOT guess endpoint paths, request shapes, or response shapes.
```

This rule applies to:
- Endpoint paths
- Query parameter names
- Request body structure
- Response body structure
- Error response structure
- Pagination envelope structure
- IAM/auth field names

---

## 3. Request Conventions

### Data Format

- Request and response bodies use **JSON**.
- JSON property names use **camelCase**.

### Authorization

- Authenticated requests carry a **Bearer access token** in the `Authorization` header.
- The **refresh token** must NOT be sent as a Bearer access token. It is used only for the token refresh flow.
- See [AUTH-FLOW.md](AUTH-FLOW.md) for the token lifecycle.

---

## 4. Central HTTP Client (Planned — Not Yet Implemented)

The future Web application must centralize all HTTP access in `src/core/api/`.

When the HTTP client is implemented, it should handle:

| Concern | Description |
|---------|-------------|
| **Authorization injection** | Automatically attach the access token to authenticated requests |
| **Request correlation** | Attach correlation/trace identifiers for debugging |
| **Error normalization** | Convert HTTP error responses into a consistent application error model |
| **Token refresh** | Transparently handle access token expiry and refresh |
| **DTO validation** | Validate or narrow response shapes before passing to the application layer |

Business feature code (`src/features/`) must NOT implement these concerns independently. They
belong strictly in the centralized client layer (`src/core/api/`).

---

## 5. Error Handling

### Error Categories

The Web frontend must differentiate error categories and handle each appropriately:

| Category | HTTP Status Range | UI Behavior |
|----------|-------------------|-------------|
| Validation error | 400 / 422 | Show field-level or form-level error messages |
| Authentication error | 401 | Redirect to login or trigger silent token refresh |
| Authorization error | 403 | Show 403 unauthorized state; do not expose internal details |
| Not found | 404 | Show 404 not found state |
| Server error | 5xx | Show generic error message; offer retry where appropriate |
| Network error | No response | Show offline/network error message |
| Configuration error | — | Show configuration problem message; do not expose stack traces |

**Rules:**
- Never expose raw HTTP status codes as the only user message.
- Never expose stack traces to end users.
- See [UI-UX-GUIDELINES.md](UI-UX-GUIDELINES.md) for the required error UX patterns.

### Error Normalization Flow

```
HTTP error response (from API Gateway)
             ↓
    src/core/api/ (central client)
             ↓
    Application error model (src/core/errors/)
             ↓
 Feature error handler / UI error state
```

The application error model is defined once in `src/core/errors/` and used consistently. Features
do NOT each implement their own HTTP error parsing.

---

## 6. DTO and Domain Model Mapping

### Complex Features

For features with complex business rules or multi-source data, use an explicit
mapper/adapter:

```
Backend response DTO
        ↓
   Mapper / Adapter
        ↓
Frontend / domain model
        ↓
Application / presentation layer
```

This decouples the frontend domain model from backend response shape changes.

### Simple Features

For simple, read-only display cases, lightweight direct mapping is acceptable
without a formal mapper. Apply judgment: do not create mapping layers purely
for ceremony.

### Rules

- Do NOT invent DTO property names. Use actual names from the inspected contract.
- Do NOT assume the backend response shape matches the frontend model shape.
- Do NOT import or couple backend DTO types directly into domain or presentation
  layers of complex features.

---

## 7. Pagination

When the backend provides paginated responses, the pagination envelope structure
(page number, page size, total count, data array) must come from the **actual
backend contract**. Do NOT invent a pagination DTO schema.

**Client-side pagination must NOT be performed on incomplete server-side
page data.** If the server returns page 1 of 10 pages, sorting or filtering
that data on the client produces incorrect results. See
[UI-UX-GUIDELINES.md](UI-UX-GUIDELINES.md) for table and pagination UX rules.

---

## 8. Optimistic Concurrency

When the backend requires optimistic concurrency control (e.g., version fields
or ETags), the frontend must pass the correct version information as specified
by the real backend contract. Implement idempotent UI behavior where mutations
may be retried.

---

## 9. Dependency Governance

Before adding any HTTP-related library, verify:

1. Can the planned stack solve the problem cleanly?
2. Is the package actively maintained?
3. Does it duplicate an existing utility?
4. Does it introduce unwanted architecture coupling?
5. Is it justified beyond a minor convenience?

See [FRONTEND-CODING-CONVENTIONS.md](FRONTEND-CODING-CONVENTIONS.md) for the
full dependency governance policy.
