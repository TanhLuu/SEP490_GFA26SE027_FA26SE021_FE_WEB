# Subdomain của hiệp hội — SA

Đối chiếu `AdminTenantSitesController`, `TenantSiteHandlers` và `TenantSiteStore` của Platform.
Web gọi qua Gateway với prefix `/platform-tenant` và danh tính Super Admin.

- GET `/api/admin/tenants/{tenantId}/site` trả
  `{tenantId,tenantCode,subdomain,version,shortName,suggestedSubdomain,canManageSubdomain}`.
- `canManageSubdomain` chỉ true khi hiệp hội ACTIVE và đã có cả `provisionedAt`, `activatedAt`.
  Chưa đủ điều kiện thì không trả gợi ý và Web khóa nhập/lưu subdomain.
- PUT cùng đường dẫn, body `{subdomain,expectedVersion}`. Chuỗi trống/null gỡ địa chỉ;
  nhãn DNS chữ thường 3–63 ký tự, không trùng hoặc thuộc danh sách dành riêng.
  Trả cấu hình đã cập nhật. Backend kiểm tra lại điều kiện trước mọi thao tác ghi.
- 400: nhãn sai/dành riêng. 403: không phải SA. 404: không có hiệp hội.
  409: chưa hoàn tất khởi tạo/không ACTIVE, trùng nhãn hoặc phiên bản cũ.

Cổng công khai vẫn chỉ đọc hiệp hội ACTIVE. Lưu subdomain không kích hoạt hiệp hội và không cấp quyền IAM.
