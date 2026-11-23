# Danh mục sản phẩm B2B — 11/11/2026

Đối chiếu trực tiếp ProductCategoriesController, Contracts.cs và BusinessNeedsController của b2b-networking-service. Gateway prefix `/b2b-networking`. Bổ sung này thay yêu cầu input bài đăng ở b2b-trade-details.md: danh mục sản phẩm là bắt buộc khi tạo/sửa, khác với ngành nghề doanh nghiệp.

- SA, SUPER_ADMIN tại PLATFORM: `GET /api/admin/product-categories?search=&active=true&parentId=<uuid>&rootsOnly=true&page=1&pageSize=20`. Các bộ lọc tùy chọn; tối đa 100/trang. Response `{items,page,pageSize,totalCount}`.
- Item: `{productCategoryId,parentId,code,name,sortOrder,isActive,version,parentName,parentActive}`. `parentId`/`parentName` có thể null; `parentActive` true cho nhóm gốc.
- `POST /api/admin/product-categories`, `PUT /api/admin/product-categories/{id}`: `{code,name,parentId,sortOrder,isActive,expectedVersion?}`. PUT bắt buộc expectedVersion. POST trả 201, PUT 200.
- `DELETE /api/admin/product-categories/{id}?expectedVersion=<version>` trả 204. Có con hoặc tin tham chiếu trả 409, cần tắt thay vì xóa.
- Mọi tài khoản đăng nhập: `GET /api/product-categories` trả mảng cây `{productCategoryId,code,name,sortOrder,children:[...]}`, chỉ nhóm/lá đang bật; không yêu cầu gói B2B.
- POST/PUT `/api/companies/{companyId}/b2b/needs[/{id}]` thêm `productCategoryId` UUID lá đang bật dưới nhóm đang bật. Sửa giữ expectedVersion như cũ. Tin cũ null giữ nguyên khi đọc, cần chọn trước khi sửa/công bố.
- GET own needs, tenant needs và recommended-posts nhận thêm `productCategoryId`: chọn nhóm lấy toàn bộ lá. Kết quả và detail thêm `productCategory: {id,code,name,parentName} | null`.
- Catalog dùng tenant needs với companyId và needType=SELL; BE chỉ trả ACTIVE và tiếp tục kiểm tra phạm vi hội viên. Client nhóm theo lá, null cuối cùng “Chưa phân loại”, phân trang giữ nguyên. Guest chỉ thấy hướng dẫn đăng nhập trên hồ sơ công khai, theo quyết định người dùng giữ Q7.

Mã hợp lệ `[A-Z0-9_]{1,50}`, tên 1–150 ký tự, không trùng trong cha (không phân biệt hoa thường). Cây tối đa hai cấp. Không gán danh mục cho dữ liệu cũ.

`sortOrder` trong input, item và node là `number | null`, chỉ dành cho nhóm cấp 1 (`parentId = null`): nhóm bắt buộc có số nguyên >= 0, danh mục con luôn null. Nhóm thiếu thứ tự hoặc danh mục con gửi số khác null trả 400 `PRODUCT_CATEGORY_INVALID`. Khi đổi con thành nhóm phải nhập số; đổi nhóm thành con phải gửi null. Các ràng buộc nhóm còn con/lá đã có tin vẫn giữ nguyên.

Cây Business và danh sách SA sắp nhóm theo `sortOrder`, rồi `name`, rồi `code`; các con trong nhóm theo `name`, rồi `code`. Danh sách SA vẫn giữ nhóm trước, các con ngay sau nhóm. Client giữ thứ tự cây server trả về, không tự sắp danh mục con theo số. Migration chỉ chuyển thứ tự của con về null, giữ nguyên mọi số của nhóm đã nhập (ví dụ Logistics = 1).

Lỗi: 400 PRODUCT_CATEGORY_INVALID / REQUIRED / NOT_LEAF; 404 PRODUCT_CATEGORY_NOT_FOUND; 409 PRODUCT_CATEGORY_IN_USE / INACTIVE / VERSION_CONFLICT / SAVE_CONFLICT; 403 PRODUCT_CATEGORY_ADMIN_REQUIRED. BE là nơi kiểm quyền và ràng buộc cuối cùng.
