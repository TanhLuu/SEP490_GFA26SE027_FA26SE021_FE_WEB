import { Link } from 'react-router';
import { useAuth } from '@/core/auth';
import { authPaths } from '@/features/auth/authPaths';
import { APP_ENTRY_PATH } from '@/shared/constants/appEntry';
import '@/styles/ivory-editorial.css';

const PILLARS = [
  {
    number: '01',
    title: 'Quản lý hiệp hội',
    description:
      'Tập trung thông tin hội viên, tổ chức hoạt động và duy trì kết nối trong cùng một không gian.',
  },
  {
    number: '02',
    title: 'Ghép nối đối tác bằng AI',
    description: 'Khám phá đối tác phù hợp với hồ sơ và nhu cầu kinh doanh của doanh nghiệp.',
  },
  {
    number: '03',
    title: 'Cơ hội thương mại',
    description:
      'Chia sẻ nhu cầu, mở đầu cuộc trao đổi và xây dựng những mối quan hệ hợp tác có giá trị.',
  },
];

const STEPS = [
  {
    number: 'i',
    title: 'Xác định nhu cầu',
    description: 'Hoàn thiện hồ sơ và chia sẻ điều doanh nghiệp đang tìm kiếm.',
  },
  {
    number: 'ii',
    title: 'Ghép nối AI',
    description: 'Khám phá gợi ý đối tác theo nhu cầu và năng lực phù hợp.',
  },
  {
    number: 'iii',
    title: 'Giới thiệu & gặp gỡ',
    description: 'Bắt đầu kết nối, trao đổi và sắp xếp cuộc gặp.',
  },
  {
    number: 'iv',
    title: 'Theo dõi kết quả',
    description: 'Duy trì liên hệ và theo dõi tiến trình hợp tác.',
  },
];

export function LandingPage() {
  const { status } = useAuth();
  const authenticated = status === 'authenticated';
  const startPath = authenticated ? APP_ENTRY_PATH : authPaths.register;

  return (
    <div className="ivory-editorial ivory-landing" id="top" data-theme="light">
      <a href="#main-content" className="ivory-skip">
        Bỏ qua đến nội dung chính
      </a>
      <header className="ivory-header">
        <Link to="/" className="ivory-wordmark" aria-label="Trang chủ BizConnect">
          BizConnect<span aria-hidden="true">.</span>
        </Link>
        <nav aria-label="Điều hướng chính" className="ivory-nav">
          <a href="#features">Tính năng</a>
          <a href="#how">Cách hoạt động</a>
          {!authenticated ? <Link to={authPaths.login}>Đăng nhập</Link> : null}
          <Link to={startPath} className="ivory-button">
            {authenticated ? 'Vào ứng dụng' : 'Bắt đầu'}
            <span aria-hidden="true">↗</span>
          </Link>
        </nav>
      </header>

      <main id="main-content" tabIndex={-1}>
        <section
          className="ivory-hero ivory-container"
          aria-labelledby="hero-title"
          id="gioi-thieu"
        >
          <p className="ivory-eyebrow">Hiệp hội · Doanh nghiệp · Cơ hội</p>
          <div className="ivory-hero-grid">
            <h1 id="hero-title">
              Biến kết nối kinh doanh thành <em>cơ hội thực tế.</em>
            </h1>
            <div className="ivory-hero-aside">
              <span className="ivory-section-label">Cùng nhau tiến xa hơn</span>
              <p>
                BizConnect kết nối hiệp hội và doanh nghiệp trong một nền tảng để quản lý hội viên,
                tìm đối tác và mở rộng cơ hội hợp tác.
              </p>
              <div className="ivory-hero-actions">
                <Link to={startPath} className="ivory-button">
                  {authenticated ? 'Vào ứng dụng' : 'Bắt đầu kết nối'}
                  <span aria-hidden="true">↗</span>
                </Link>
                <a href="#how" className="ivory-text-link">
                  Xem cách hoạt động <span aria-hidden="true">↓</span>
                </a>
              </div>
            </div>
          </div>
          <div className="ivory-hero-caption">
            <span>Kết nối có định hướng.</span>
            <span>Hợp tác có giá trị.</span>
          </div>
        </section>

        <section
          className="ivory-section ivory-container"
          id="features"
          aria-labelledby="features-title"
        >
          <div className="ivory-section-heading">
            <p className="ivory-eyebrow">Nền tảng kết nối</p>
            <h2 id="features-title">
              Một cộng đồng.
              <br />
              <em>Nhiều khả năng.</em>
            </h2>
          </div>
          <div className="ivory-pillars">
            {PILLARS.map((pillar) => (
              <article key={pillar.number} className="ivory-pillar">
                <span className="ivory-number">{pillar.number}</span>
                <h3>{pillar.title}</h3>
                <p>{pillar.description}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="ivory-section ivory-container" id="how" aria-labelledby="how-title">
          <div className="ivory-section-heading ivory-section-heading-wide">
            <p className="ivory-eyebrow">Cách hoạt động</p>
            <h2 id="how-title">
              Từ nhu cầu đến <em>hợp tác.</em>
            </h2>
          </div>
          <ol className="ivory-steps">
            {STEPS.map((step) => (
              <li key={step.number}>
                <span className="ivory-step-number" aria-hidden="true">
                  {step.number}.
                </span>
                <h3>{step.title}</h3>
                <p>{step.description}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className="ivory-cta" id="get-started" aria-labelledby="cta-title">
          <div className="ivory-container ivory-cta-inner">
            <div>
              <p className="ivory-eyebrow">Mở đầu một kết nối mới</p>
              <h2 id="cta-title">
                Cơ hội bắt đầu
                <br />
                từ một <em>cuộc kết nối.</em>
              </h2>
            </div>
            <div className="ivory-cta-aside">
              <p>Đưa doanh nghiệp đến gần hơn với cộng đồng hiệp hội và những đối tác phù hợp.</p>
              <Link to={startPath} className="ivory-button ivory-button-inverse">
                {authenticated ? 'Vào ứng dụng' : 'Bắt đầu với BizConnect'}
                <span aria-hidden="true">↗</span>
              </Link>
            </div>
          </div>
        </section>
      </main>

      <footer className="ivory-landing-footer ivory-container">
        <div>
          <Link to="/" className="ivory-wordmark">
            BizConnect<span aria-hidden="true">.</span>
          </Link>
          <p>Kết nối hôm nay, phát triển bền vững ngày mai.</p>
        </div>
        <div className="ivory-footer-links">
          <a href="#features">Tính năng</a>
          <a href="#how">Cách hoạt động</a>
          <Link to={startPath}>{authenticated ? 'Vào ứng dụng' : 'Đăng ký'}</Link>
        </div>
        <small>© {new Date().getFullYear()} BizConnect.</small>
      </footer>
    </div>
  );
}
