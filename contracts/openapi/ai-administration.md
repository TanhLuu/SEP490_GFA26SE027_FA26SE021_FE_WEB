# Quản trị AI của SA

SA quản lý provider/model tự host, chọn một CHAT và một EMBEDDING dùng chung. Mặc định là Ollama; vẫn hỗ trợ provider khác có API tương thích OpenAI. Gói chỉ cấp quyền và lượt, không chọn model.

Các API dưới `/platform-tenant/api/admin/platform/ai` yêu cầu SUPER_ADMIN được IAM xác nhận hiện thời.

- GET runtime trả `{configured,configurationSource,code,version,chat,embedding,defaultProviderBaseUrl}`; source là DEPLOYMENT hoặc ADMIN_CONFIGURATION. Model là `{providerCode,modelCode,displayName}` hoặc null. configured xác nhận metadata, không thay cho probe.
- PUT runtime nhận `{chat:{providerCode,modelCode},embedding:{providerCode,modelCode},expectedVersion,embeddingReindexConfirmed}`. Phiên bản cũ trả 409 AI_ADMIN_CONFIGURATION_CONFLICT. Backend probe model trước khi lưu; kết nối lỗi trả 422 AI_RUNTIME_CONNECTION_FAILED. Đổi embedding yêu cầu xác nhận, nếu thiếu trả 409 AI_EMBEDDING_REINDEX_CONFIRMATION_REQUIRED.
- GET providers và PUT providers/{code}: PUT body `{displayName,baseUrl,isEnabled,maxConcurrency}` (1–16, mặc định 1). GET danh sách dùng providers. Thông tin model dùng GET models và PUT models/{code} với `{providerCode,displayName,providerModelName,modelKind,contextWindow,maxOutputTokens,isEnabled}`.
- DELETE providers/{code} và models/{code}?providerCode=... chỉ cho cấu hình không còn dùng. Model/provider đang chọn trả 409 AI_RUNTIME_RESOURCE_IN_USE; danh tính đã có vector/lịch sử không được sửa để tái sử dụng cho một model khác. Provider còn model không xóa được.
- GET providers/{code}/available-models; POST providers/{code}/test; POST models/{code}/test với providerCode.
- GET statistics và tenant-usage giữ thống kê. Huấn luyện LR/RF giữ hợp đồng riêng.

Cặp model lưu trong ai_runtime_models bằng hai khóa ngoại đến ai_models. Chính sách sử dụng và API usage-policy đã bỏ; cách trả lời STANDARD, câu hỏi 2000 ký tự, cache 86400 giây và B2B 10 lần/phút là mặc định máy chủ. Có tối đa một lần thử lại cùng model cho lỗi kết nối an toàn trước khi phát nội dung, không đổi model tự động. Migration giữ lựa chọn cũ trước khi xóa bảng ai_usage_policy; dữ liệu gói giữ nguyên. Khi đổi embedding, vector cũ giữ riêng theo model/identity; tác vụ nền xây dựng vector mới theo tenant và quyền AI, ưu tiên thấp hơn chat. Trong lúc tái lập chỉ mục, tìm từ khóa và đọc tài liệu vẫn hoạt động; không dùng vector của model cũ cho model mới.
