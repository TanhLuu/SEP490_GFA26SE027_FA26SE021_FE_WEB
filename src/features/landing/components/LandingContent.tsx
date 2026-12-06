import { ArrowDown, ArrowRight, Check, Download } from 'lucide-react';
import { MOBILE_APP_DOWNLOAD_URL } from '@/shared/constants/mobileApp';
import { LANDING_FAQS } from '../model/marketingContent';

/** Public content shared with the build-time HTML renderer. No account, API or browser dependency. */
export function LandingContent() {
  return (
    <main id="main-content" tabIndex={-1}>
      <section
        className="marketing-hero marketing-section"
        id="gioi-thieu"
        aria-labelledby="landing-title"
      >
        <div className="marketing-container marketing-hero-grid">
          <div>
            <p className="marketing-eyebrow">NỀN TẢNG SAAS CHO HIỆP HỘI DOANH NGHIỆP</p>
            <h1 id="landing-title">
              Quản lý hiệp hội.
              <br />
              <span>Kết nối doanh nghiệp.</span>
            </h1>
            <p className="marketing-lead">
              Từ hồ sơ hội viên, hội phí đến những cuộc gặp hợp tác — BizConnect giúp hiệp hội và
              doanh nghiệp theo dõi công việc trên cùng một nền tảng.
            </p>
            <div className="marketing-actions">
              <a className="marketing-button primary" href="#solutions">
                Khám phá nền tảng <ArrowDown aria-hidden="true" size={18} />
              </a>
              <a className="marketing-button secondary" href={MOBILE_APP_DOWNLOAD_URL} download>
                <Download aria-hidden="true" size={18} /> Tải ứng dụng Android
              </a>
            </div>
            <p className="marketing-caption">Web cho hiệp hội · Android cho doanh nghiệp</p>
          </div>
          <div className="marketing-workflow" aria-label="Minh họa quy trình quản lý hội viên">
            <div className="marketing-workflow-heading">
              <span className="marketing-dot" /> Không gian làm việc của hiệp hội <span>WEB</span>
            </div>
            <div className="marketing-workflow-body">
              <span className="marketing-small-label">TỪ ĐĂNG KÝ ĐẾN ĐỒNG HÀNH</span>
              <h2>
                Theo dõi từng bước
                <br />
                của hội viên.
              </h2>
              <ol className="marketing-process">
                {[
                  ['01', 'Hồ sơ gia nhập', 'Tiếp nhận và xét duyệt doanh nghiệp'],
                  ['02', 'Gói hội viên & hội phí', 'Theo dõi kỳ hội viên và thanh toán'],
                  ['03', 'Hoạt động & kết nối', 'Sự kiện, giới thiệu và cuộc gặp B2B'],
                ].map(([step, title, text]) => (
                  <li key={step}>
                    <span>{step}</span>
                    <div>
                      <strong>{title}</strong>
                      <p>{text}</p>
                    </div>
                    <Check aria-hidden="true" size={17} />
                  </li>
                ))}
              </ol>
              <p className="marketing-caption">
                Minh họa luồng sử dụng · Không phải số liệu khách hàng
              </p>
            </div>
            <div className="marketing-workflow-footer">
              <span>Hiệp hội quản lý trên Web</span>
              <ArrowRight aria-hidden="true" size={17} />
              <span>Doanh nghiệp tham gia trên ứng dụng</span>
            </div>
          </div>
        </div>
      </section>

      <section className="marketing-section" id="solutions" aria-labelledby="solutions-title">
        <div className="marketing-container">
          <div className="marketing-section-heading">
            <p className="marketing-eyebrow">HAI VAI TRÒ, MỘT QUY TRÌNH CHUNG</p>
            <h2 id="solutions-title">
              Hiệp hội dễ vận hành.
              <br />
              Doanh nghiệp dễ tham gia.
            </h2>
          </div>
          <div className="marketing-audiences">
            <article id="hiep-hoi">
              <span className="marketing-small-label">01 / HIỆP HỘI</span>
              <h3>Nắm được hội viên và hoạt động đang diễn ra.</h3>
              <p>
                Quản lý hồ sơ, kỳ hội viên và phân công nhân sự. Đăng tin, tổ chức sự kiện và gửi
                thông báo đến đúng nhóm hội viên.
              </p>
              <ul>
                <li>Tiếp nhận hồ sơ, xét duyệt và theo dõi gia hạn</li>
                <li>Quản lý gói hội viên, hóa đơn và hội phí</li>
                <li>Sự kiện, điểm danh, khảo sát và biểu quyết</li>
              </ul>
              <a className="marketing-text-link" href="/login">
                Đăng nhập quản trị <ArrowRight aria-hidden="true" size={17} />
              </a>
            </article>
            <article id="doanh-nghiep">
              <span className="marketing-small-label">02 / DOANH NGHIỆP</span>
              <h3>Tham gia cộng đồng và tìm cơ hội hợp tác.</h3>
              <p>
                Hoàn thiện hồ sơ doanh nghiệp, tham gia hiệp hội và sử dụng các quyền lợi hội viên
                ngay trên ứng dụng Android.
              </p>
              <ul>
                <li>Tìm hiệp hội, nộp hồ sơ và đăng ký gói hội viên</li>
                <li>Theo dõi tin tức, thông báo và sự kiện</li>
                <li>Tìm đối tác, gửi lời giới thiệu và trao đổi</li>
              </ul>
              <a className="marketing-text-link" href={MOBILE_APP_DOWNLOAD_URL} download>
                Tải ứng dụng cho doanh nghiệp <ArrowRight aria-hidden="true" size={17} />
              </a>
            </article>
          </div>
        </div>
      </section>

      <section
        className="marketing-section marketing-soft"
        id="tinh-nang"
        aria-labelledby="features-title"
      >
        <div className="marketing-container marketing-feature-layout">
          <div className="marketing-section-heading">
            <p className="marketing-eyebrow">CÔNG VIỆC HẰNG NGÀY</p>
            <h2 id="features-title">
              Các chức năng
              <br />
              quản lý hiệp hội.
            </h2>
            <p>
              Thay vì theo dõi hồ sơ, khoản phí và hoạt động ở nhiều nơi, hiệp hội có thể xử lý các
              bước liên quan ngay trên BizConnect.
            </p>
          </div>
          <div className="marketing-feature-list">
            {[
              [
                '01',
                'Quản lý hội viên và hội phí',
                'Theo dõi đơn gia nhập, gói đã mua, kỳ hội viên, hóa đơn và trạng thái thanh toán.',
              ],
              [
                '02',
                'Truyền thông và hoạt động hiệp hội',
                'Đăng tin công khai hoặc nội bộ, gửi thông báo, tổ chức khảo sát và biểu quyết.',
              ],
              [
                '03',
                'Sự kiện và điểm danh',
                'Tạo sự kiện, theo dõi đăng ký và điểm danh bằng QR; hỗ trợ sự kiện miễn phí hoặc có phí.',
              ],
              [
                '04',
                'Kết nối và giao thương B2B',
                'Đăng nhu cầu mua bán, tìm doanh nghiệp, gửi kết nối, giới thiệu đối tác và sắp xếp cuộc gặp.',
              ],
            ].map(([number, title, description]) => (
              <article key={number}>
                <span>{number}</span>
                <div>
                  <h3>{title}</h3>
                  <p>{description}</p>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="marketing-section" id="how" aria-labelledby="how-title">
        <div className="marketing-container">
          <div className="marketing-section-heading">
            <p className="marketing-eyebrow">BẮT ĐẦU VỚI BIZCONNECT</p>
            <h2 id="how-title">Doanh nghiệp tham gia như thế nào?</h2>
          </div>
          <ol className="marketing-onboarding">
            {[
              [
                '01',
                'Hoàn thiện hồ sơ',
                'Tạo tài khoản trên ứng dụng, cung cấp thông tin và tài liệu doanh nghiệp để xét duyệt.',
              ],
              [
                '02',
                'Tham gia hiệp hội',
                'Tìm hiệp hội phù hợp, gửi đơn gia nhập; sau khi được duyệt, hoàn tất hội phí nếu có.',
              ],
              [
                '03',
                'Sử dụng quyền lợi',
                'Theo dõi hoạt động, tham gia sự kiện và kết nối với doanh nghiệp trong mạng lưới.',
              ],
            ].map(([number, title, description]) => (
              <li key={number}>
                <span>{number}</span>
                <h3>{title}</h3>
                <p>{description}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="marketing-section marketing-ai" id="ai" aria-labelledby="ai-title">
        <div className="marketing-container">
          <div className="marketing-section-heading">
            <p className="marketing-eyebrow">AI HỖ TRỢ CÔNG VIỆC CỤ THỂ</p>
            <h2 id="ai-title">
              Tìm đúng thông tin.
              <br />
              Có thêm cơ sở để kết nối.
            </h2>
            <p>
              AI là công cụ hỗ trợ. Bạn vẫn là người xem xét thông tin và quyết định bước tiếp theo.
            </p>
          </div>
          <div className="marketing-ai-grid">
            {[
              [
                'Gợi ý đối tác',
                'Hỗ trợ tìm doanh nghiệp phù hợp từ hồ sơ và nhu cầu hợp tác, để bạn xem xét trước khi gửi kết nối.',
              ],
              [
                'Trợ lý tài liệu',
                'Hỏi đáp theo tài liệu hiệp hội đã cung cấp, kèm nguồn trích dẫn để bạn kiểm tra lại nội dung.',
              ],
              [
                'Phân tích hội viên',
                'Hỗ trợ hiệp hội nhận diện hội viên cần quan tâm từ dữ liệu hoạt động và kết quả phân tích.',
              ],
            ].map(([title, description]) => (
              <article key={title}>
                <h3>{title}</h3>
                <p>{description}</p>
              </article>
            ))}
          </div>
          <p className="marketing-caption">
            Khả năng sử dụng AI và hạn mức phụ thuộc gói của hiệp hội và quyền lợi hội viên.
          </p>
        </div>
      </section>

      <section className="marketing-section" id="security" aria-labelledby="security-title">
        <div className="marketing-container marketing-feature-layout">
          <div className="marketing-section-heading">
            <p className="marketing-eyebrow">DỮ LIỆU & PHÂN QUYỀN</p>
            <h2 id="security-title">
              Dữ liệu riêng
              <br />
              cho từng hiệp hội.
            </h2>
          </div>
          <div className="marketing-feature-list">
            {[
              [
                '01',
                'Dữ liệu theo từng hiệp hội',
                'Thông tin được phân tách theo hiệp hội; dữ liệu công khai hiển thị theo chức năng và thiết lập tương ứng.',
              ],
              [
                '02',
                'Nhân sự làm việc theo quyền được cấp',
                'Quản trị viên phân quyền cho nhân sự theo nhiệm vụ. Quyền truy cập được kiểm tra tại hệ thống khi xử lý yêu cầu.',
              ],
              [
                '03',
                'Có thể đối chiếu lịch sử',
                'Các thao tác nghiệp vụ có lịch sử và trạng thái để người có quyền theo dõi, kiểm tra khi cần.',
              ],
            ].map(([number, title, description]) => (
              <article key={number}>
                <span>{number}</span>
                <div>
                  <h3>{title}</h3>
                  <p>{description}</p>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="marketing-section marketing-soft" id="faq" aria-labelledby="faq-title">
        <div className="marketing-container marketing-faq-layout">
          <div className="marketing-section-heading">
            <p className="marketing-eyebrow">TRƯỚC KHI BẮT ĐẦU</p>
            <h2 id="faq-title">
              Hỏi đáp
              <br />
              về BizConnect.
            </h2>
          </div>
          <div className="marketing-faq">
            {LANDING_FAQS.map(({ question, answer }) => (
              <details key={question}>
                <summary>
                  {question}
                  <span aria-hidden="true">+</span>
                </summary>
                <p>{answer}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      <section
        className="marketing-section marketing-final"
        id="lien-he"
        aria-labelledby="contact-title"
      >
        <div className="marketing-container">
          <p className="marketing-eyebrow">BIZCONNECT</p>
          <h2 id="contact-title">
            Bắt đầu từ công việc
            <br />
            của hiệp hội bạn.
          </h2>
          <p>
            Hiệp hội cần triển khai nền tảng? Liên hệ để trao đổi nhu cầu.
            <br />
            Doanh nghiệp đã sẵn sàng? Tải ứng dụng để tạo hồ sơ.
          </p>
          <div className="marketing-actions">
            <a className="marketing-button primary" href="mailto:bizconnect@gmail.com">
              Liên hệ BizConnect <ArrowRight aria-hidden="true" size={18} />
            </a>
            <a className="marketing-button secondary" href={MOBILE_APP_DOWNLOAD_URL} download>
              <Download aria-hidden="true" size={18} /> Tải ứng dụng Android
            </a>
          </div>
        </div>
      </section>
    </main>
  );
}
