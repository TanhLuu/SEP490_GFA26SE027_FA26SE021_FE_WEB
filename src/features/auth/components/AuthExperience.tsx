import { motion, useMotionValue, useReducedMotion, useSpring, useTransform } from 'framer-motion';
import { ArrowLeft, Network, ShieldCheck, Sparkles, TrendingUp } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link, useLocation } from 'react-router';
import { authPaths } from '../authPaths';
import './AuthExperience.css';

const nodes = [
  { x: 18, y: 22 },
  { x: 46, y: 14 },
  { x: 78, y: 26 },
  { x: 30, y: 50 },
  { x: 62, y: 46 },
  { x: 86, y: 60 },
  { x: 14, y: 76 },
  { x: 48, y: 82 },
  { x: 74, y: 86 },
];

const edges: [number, number][] = [
  [0, 1],
  [1, 2],
  [0, 3],
  [1, 4],
  [2, 4],
  [3, 4],
  [4, 5],
  [3, 6],
  [3, 7],
  [4, 7],
  [7, 8],
  [5, 8],
  [2, 5],
];

const brandHighlights = [
  { label: 'Ghép nối bằng AI', icon: Sparkles, className: 'auth-chip-match', delay: 0 },
  { label: 'Mạng lưới tin cậy', icon: ShieldCheck, className: 'auth-chip-trust', delay: 1.2 },
  {
    label: 'Cơ hội mới',
    icon: TrendingUp,
    className: 'auth-chip-opportunities',
    delay: 2.4,
  },
];

function AuthLogo() {
  return (
    <span className="auth-logo">
      <span className="auth-logo-icon">
        <Network aria-hidden="true" />
      </span>
      <span className="auth-logo-name">BizConnect</span>
    </span>
  );
}

function AuthBackLink({ className = '' }: { className?: string }) {
  return (
    <Link
      to="/"
      aria-label="Quay về trang chủ"
      title="Quay về trang chủ"
      className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-green-700 transition-colors hover:bg-green-50 hover:text-green-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-green-600 ${className}`}
    >
      <ArrowLeft aria-hidden="true" className="h-5 w-5" />
    </Link>
  );
}

export function AuthExperience({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  const showBackLink = [authPaths.login, authPaths.register, authPaths.forgotPassword].some(
    (path) => pathname === path,
  );
  const reduceMotion = useReducedMotion();
  const mouseX = useMotionValue(0);
  const mouseY = useMotionValue(0);
  const springX = useSpring(mouseX, { stiffness: 40, damping: 20 });
  const springY = useSpring(mouseY, { stiffness: 40, damping: 20 });
  const illustrationX = useTransform(springX, (value) => value * 18);
  const illustrationY = useTransform(springY, (value) => value * 18);

  return (
    <div className="auth-experience" data-theme="light">
      <div className="auth-ambient" aria-hidden="true" />
      <div className="auth-experience-layout">
        <aside
          className="auth-brand-panel"
          aria-label="Giới thiệu BizConnect"
          onMouseMove={(event) => {
            if (reduceMotion) return;
            const bounds = event.currentTarget.getBoundingClientRect();
            mouseX.set((event.clientX - bounds.left) / bounds.width - 0.5);
            mouseY.set((event.clientY - bounds.top) / bounds.height - 0.5);
          }}
          onMouseLeave={() => {
            mouseX.set(0);
            mouseY.set(0);
          }}
        >
          <div className="relative w-fit">
            {showBackLink && (
              <AuthBackLink className="absolute -left-12 top-1/2 -translate-y-1/2" />
            )}
            <Link to="/" className="auth-brand-link" aria-label="BizConnect — Trang chủ">
              <AuthLogo />
              <span className="auth-brand-tagline">Kết nối doanh nghiệp. Tạo cơ hội.</span>
            </Link>
          </div>

          <motion.div
            className="auth-network"
            style={reduceMotion ? undefined : { x: illustrationX, y: illustrationY }}
            aria-hidden="true"
          >
            <svg viewBox="0 0 100 100" className="auth-network-svg">
              <defs>
                <linearGradient id="auth-network-edge" x1="0" x2="1" y1="0" y2="1">
                  <stop offset="0%" stopColor="#16a34a" />
                  <stop offset="100%" stopColor="#86efac" />
                </linearGradient>
              </defs>
              {edges.map(([from, to], index) => {
                const start = nodes[from];
                const end = nodes[to];
                if (!start || !end) return null;
                return (
                  <motion.line
                    key={`${from}-${to}`}
                    x1={start.x}
                    y1={start.y}
                    x2={end.x}
                    y2={end.y}
                    stroke="url(#auth-network-edge)"
                    strokeWidth=".35"
                    strokeOpacity=".6"
                    initial={reduceMotion ? false : { pathLength: 0 }}
                    animate={{ pathLength: 1 }}
                    transition={{ duration: 1.2, delay: index * 0.07 }}
                  />
                );
              })}
              {nodes.map((node, index) => (
                <motion.circle
                  key={`${node.x}-${node.y}`}
                  cx={node.x}
                  cy={node.y}
                  r={index === 4 ? 2.6 : 1.5}
                  fill="url(#auth-network-edge)"
                  animate={
                    reduceMotion
                      ? { opacity: 0.85 }
                      : { opacity: [0.55, 1, 0.55], scale: [0.95, 1.1, 0.95] }
                  }
                  transition={{
                    duration: 3 + (index % 3),
                    repeat: reduceMotion ? 0 : Infinity,
                    delay: index * 0.25,
                  }}
                />
              ))}
            </svg>
            <div className="auth-network-glow" />
            {brandHighlights.map(({ label, icon: HighlightIcon, className, delay }) => (
              <motion.div
                key={label}
                className={`auth-network-chip ${className}`}
                initial={{ opacity: 0, y: 10 }}
                animate={reduceMotion ? { opacity: 1 } : { opacity: 1, y: [0, -8, 0] }}
                transition={{
                  opacity: { delay: 0.5 + delay * 0.2 },
                  y: { duration: 6, repeat: reduceMotion ? 0 : Infinity, delay },
                }}
              >
                <span className="auth-network-chip-icon">
                  <HighlightIcon />
                </span>
                {label}
              </motion.div>
            ))}
          </motion.div>

          <div className="auth-brand-copy">
            <h2>
              Nơi doanh nghiệp kết nối và tạo <span>cơ hội thực tế.</span>
            </h2>
            <p>
              Một nền tảng an toàn để hiệp hội và doanh nghiệp cùng xây dựng những mối quan hệ hợp
              tác giá trị.
            </p>
          </div>
          <p className="auth-brand-caption">Kết nối hôm nay, phát triển bền vững ngày mai</p>
        </aside>

        <section className="auth-content" aria-label="Biểu mẫu xác thực">
          <div className="auth-mobile-brand flex items-center gap-3">
            {showBackLink && <AuthBackLink />}
            <Link to="/" aria-label="BizConnect — Trang chủ">
              <AuthLogo />
            </Link>
          </div>
          {children}
        </section>
      </div>
    </div>
  );
}
