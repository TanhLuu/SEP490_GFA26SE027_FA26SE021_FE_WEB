# Hiển thị Markdown trong nội dung AI

Quyết định 20/10/2026: dùng `react-markdown` với `remark-gfm`, `remark-breaks` cho các câu trả lời AI, nhận xét matching và giải thích phân tích. Component `AiMarkdown` thuộc shared/ui; không đưa thư viện render vào API hoặc state model. Dùng parser CommonMark/GFM thay vì cắt dấu bằng regex để giữ đúng văn bản, danh sách lồng nhau, đoạn mã và bảng.

Không dùng raw HTML/dangerouslySetInnerHTML. Chỉ cho liên kết HTTP(S) tuyệt đối, không có thông tin đăng nhập; mở khi người dùng bấm, với noopener/noreferrer. Không tải ảnh từ nội dung AI. Bảng/đoạn mã cuộn ngang trong vùng của chúng, không đẩy rộng trang. Tin người dùng, chat giữa doanh nghiệp và nội dung bài viết giữ luồng hiện tại. Không sửa dữ liệu cũ, API, prompt hay DB.

Mobile dùng cùng phạm vi cú pháp qua `flutter_markdown_plus` trong `core/widgets/ai_markdown.dart`, giữ BLoC hiện tại. Đây là dependency hiển thị nội dung, không thay framework/kiến trúc. Quyết định tương ứng được ghi ở repo Mobile.
