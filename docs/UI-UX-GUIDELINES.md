# BizConnect Web Frontend — UI/UX Guidelines

| Attribute | Value |
|-----------|-------|
| **Behavior baseline** | FROZEN |
| **Implementation** | NOT YET CREATED |

> This document is the canonical owner of: Web interface behavior, interaction
> rules, desktop data tables, loading/empty/error states, form validation
> behavior, confirmation patterns, and copy guidelines.
>
> For visual styling, see [DESIGN-SYSTEM.md](DESIGN-SYSTEM.md).
> For component rules, see [FRONTEND-CODING-CONVENTIONS.md](FRONTEND-CODING-CONVENTIONS.md).

---

## 1. Navigation

- Navigation must clearly communicate the user's active page and section.
- Sidebars and top bars in layouts (`SuperAdminLayout`, `AssociationLayout`, `BusinessLayout`) provide persistent, role-scoped navigation.
- Navigation items inaccessible under the user's effective permissions must be hidden or disabled.
- Breadcrumbs should be provided for nested administrative workflows.

---

## 2. Desktop Tables and Data Lists

BizConnect Web is a data-intensive platform for association and business
management. All data tables must adhere to these standard behaviors:

| Concern | Web Table Requirement |
|---------|-----------------------|
| **Search** | Debounced server-side search input; does not filter only client-side page rows |
| **Filter** | Server-side query parameter filtering with clear active-filter badges |
| **Sort** | Server-side column sorting with ascending/descending visual indicators |
| **Pagination** | Server-driven pagination controls (page size selector, current page, total records) |
| **Loading** | Table row skeleton placeholders during data fetching |
| **Empty State** | Explicit zero-data message explaining why no records appear and what action to take |
| **Error State** | Clear failure message with a "Retry" button |
| **Row Actions** | Inline buttons or contextual action menu per row |

> **Prohibited:** Never simulate search, filtering, or sorting on client-side
> data when only a subset/page of total records is loaded from the backend.

---

## 3. Loading States

| Scope | Preferred Web Pattern |
|-------|-----------------------|
| Initial page load | Skeleton screen matching the page structure |
| Table / list refresh | Skeleton rows or semi-transparent table overlay with spinner |
| Button submission | Button spinner state, button disabled to prevent duplicate submission |
| Section refresh | Section-level inline spinner |

**Rules:**
- Do NOT use full-screen blocking spinners for routine content updates.
- Do NOT leave the UI in a blank, unstyled state during loading.

---

## 4. Empty States

Every table, list, or dashboard widget must handle the empty state explicitly.

An empty state must clearly communicate:
1. **What is empty** — e.g., "Chưa có hội viên nào." (No members found.)
2. **Why** — e.g., "Không có hội viên nào khớp với bộ lọc hiện tại." (No members match current filters.)
3. **Next Action** — e.g., "Thêm hội viên mới" (Add new member button) or "Đặt lại bộ lọc" (Reset filters).

---

## 5. Error States

### Error Categories and UX Treatment

| Error Type | UX Presentation |
|------------|-----------------|
| Validation error (400/422) | Field-level error text below the invalid input; form-level alert if general |
| Authorization (403) | Dedicated 403 page or panel explaining insufficient permission + "Quay lại" (Back) button |
| Not found (404) | Friendly 404 page with navigation to dashboard |
| Network offline | Persistent banner: "Mất kết nối mạng. Vui lòng kiểm tra lại." |
| Server error (5xx) | Non-technical message: "Đã xảy ra lỗi hệ thống. Vui lòng thử lại sau." + Retry button |

**Rules:**
- Never display raw HTTP error codes or stack traces to end users.
- Always provide an actionable recovery path.

---

## 6. Form Rules

- **Visible labels:** Every input must have a visible label. Placeholder text is never a substitute for a label.
- **Required fields:** Clearly marked with an indicator (e.g., `*`).
- **Validation timing:** Prefer on-blur or on-submit validation. Avoid aggressive validation on every keypress unless providing real-time strength indicators.
- **Duplicate submission prevention:** Submit button is immediately disabled upon click with a loading spinner while the request is in flight.
- **Recoverable state:** Do not discard filled form state if an API error occurs. Keep input values intact so the user can correct errors.

---

## 7. Destructive Actions

For irreversible operations (deleting a member, revoking an association grant, archiving an event):

```
User clicks Delete / Revoke
           ↓
Confirmation Modal appears (names the exact item being deleted)
           ↓
User clicks confirmation button (danger variant: red)
           ↓
Mutation executes (button shows loading)
           ↓
Toast notification: "Đã xóa thành công"
           ↓
Table / list view refreshes automatically
```

Do NOT add confirmation prompts to trivial, easily reversible actions (e.g., closing a panel, toggling a filter).

---

## 8. Product Copy Guidelines

BizConnect Web UI language must be:
- **Professional:** Formal, enterprise-appropriate Vietnamese.
- **Concise & Direct:** Avoid verbose explanations.
- **Action-Oriented:** Button labels describe the precise action.

| Preferred | Avoid | Context |
|-----------|-------|---------|
| `"Lưu thay đổi"` | `"OK"` | Form save button |
| `"Xóa hội viên"` | `"Xác nhận"` | Destructive modal action |
| `"Không thể tải danh sách. Vui lòng thử lại."` | `"500 Internal Error"` | Server error |
| `"Bạn không có quyền truy cập trang này."` | `"403 Forbidden"` | Permission error |
| `"Tạo sự kiện mới"` | `"Bấm vào đây"` | Call to action |
