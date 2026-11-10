# Association logo and favicon

All calls go through the Gateway prefix `/platform-tenant`.

- `POST /api/tenants/{tenantId}/branding/logo`: multipart `file`, `expectedUpdatedAt`; PNG/JPEG/WebP, at most 2 MB.
- `POST /api/tenants/{tenantId}/branding/favicon`: same fields; PNG/ICO, at most 512 KB.
- `DELETE` either path: JSON `{expectedUpdatedAt}`. Clears the image and its metadata.
- Upload/delete require the same tenant policy, `TENANT_BRANDING_UPDATE`, ACTIVE status and effective subscription as PUT branding.
- Backend checks magic bytes, never the file extension or the submitted MIME type. SVG is refused.
- All four mutations return `TenantBrandingResponse`, including nullable `logoUrl`, `faviconUrl` and authoritative `updatedAt`.
- URLs in that response point to the public subdomain endpoints for ACTIVE associations with a subdomain. Otherwise they use authenticated `/api/tenants/{tenantId}/branding/logo/view` and `/favicon/view` through the Gateway. Every image URL has a checksum query parameter. Private preview requires branding-read permission in the tenant or SA. Use authenticated blob previews, never tokens in URLs.
- PUT branding accepts only `primaryColor`, `secondaryColor`, `expectedUpdatedAt`; existing image keys are preserved. Images change through their dedicated upload/delete endpoints.
- Missing/stale `expectedUpdatedAt` is rejected; reload on conflict, never automatically replay an image mutation.
- Public GET `/api/public/tenant-sites/{subdomain}` adds nullable Gateway-relative `logoUrl`, `faviconUrl`.
- Anonymous `/api/public/tenant-sites/{subdomain}/logo` and `/favicon` only serve ACTIVE associations, with detected Content-Type, `nosniff`, `Cache-Control: public, max-age=3600`, SHA-256 ETag and conditional 304. Absent images/non-ACTIVE tenants return 404.
- Association colors response adds an authenticated `logoUrl` for the workspace sidebar.
- Errors use ProblemDetails. Image validation codes: `BRANDING_IMAGE_SIZE_INVALID`, `BRANDING_IMAGE_TYPE_INVALID`; version codes: `BRANDING_VERSION_REQUIRED`, `BRANDING_VERSION_CONFLICT`; non-ACTIVE writes: `BRANDING_TENANT_NOT_ACTIVE`.

Deploy backend migration `20261031134008_AddTenantBrandingImages` before using these endpoints. It adds six nullable metadata columns; existing object-key columns remain unchanged.
