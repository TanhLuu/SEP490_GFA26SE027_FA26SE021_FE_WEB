/** Only working destinations; no placeholder privacy/terms links or customer claims. */
export function LandingFooter() {
  return (
    <footer className="marketing-footer">
      <div className="marketing-container">
        <p>
          <strong>BizConnect</strong> Quản lý hiệp hội và kết nối doanh nghiệp.
        </p>
        <nav aria-label="Liên kết cuối trang">
          <a href="#solutions">Giải pháp</a>
          <a href="#faq">Câu hỏi thường gặp</a>
          <a href="mailto:bizconnect@gmail.com">bizconnect@gmail.com</a>
        </nav>
      </div>
    </footer>
  );
}
