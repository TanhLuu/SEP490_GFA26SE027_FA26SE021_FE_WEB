# Platform-Tenant association names

Verified owner contract: `AdminTenantsController.Names` → `GetTenantNamesQuery`.

`GET /platform-tenant/api/admin/tenants/names?tenantIds=<uuid>&tenantIds=<uuid>`

Requires the existing IAM-confirmed SYSTEM SUPER_ADMIN in PLATFORM scope.
Supply 1–100 non-empty UUIDs; invalid input returns 400. Duplicate IDs are
deduplicated and unknown IDs are omitted. Response:

```json
[{ "tenantId": "00000000-0000-0000-0000-000000000001", "displayName": "Association name" }]
```

The owner uses the profile display name with a legal-name fallback. The Web name
resolver batches labels into at most 100 IDs per GET and caches within the current
authenticated account/scope only. Failed lookups remain retryable. AA/business
name lookups continue using their existing authorized endpoints.
