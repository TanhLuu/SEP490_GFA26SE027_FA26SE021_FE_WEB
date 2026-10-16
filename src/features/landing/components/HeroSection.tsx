import { motion, useReducedMotion, useScroll, useTransform } from 'framer-motion';
import { Sparkles, Building2, Globe2, TrendingUp, CalendarClock } from 'lucide-react';
import { LANDING_SECTIONS } from '../model/landingContent';
import { LandingActions } from './LandingActions';
import { useLandingTheme } from '../context/ThemeContext';

const ease = [0.22, 1, 0.36, 1] as const;

function Float({
  children,
  className,
  delay = 0,
  y = 10,
}: {
  children: React.ReactNode;
  className?: string;
  delay?: number;
  y?: number;
}) {
  const reduce = useReducedMotion();
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y: 30 }}
      animate={reduce ? { opacity: 1, y: 0 } : { opacity: 1, y: [0, -y, 0] }}
      transition={
        reduce
          ? { duration: 0.6, delay }
          : {
              opacity: { duration: 0.8, delay },
              y: { duration: 6, repeat: Infinity, ease: 'easeInOut', delay },
            }
      }
    >
      {children}
    </motion.div>
  );
}

function Network() {
  const nodes: [number, number][] = [
    [40, 60],
    [140, 30],
    [230, 80],
    [90, 140],
    [200, 160],
    [300, 40],
    [320, 140],
  ];
  const edges: [number, number][] = [
    [0, 1],
    [1, 2],
    [0, 3],
    [3, 4],
    [2, 4],
    [2, 5],
    [4, 6],
    [5, 6],
    [1, 3],
  ];
  return (
    <svg viewBox="0 0 360 190" className="h-full w-full" aria-hidden="true">
      <defs>
        <linearGradient id="edge-light" x1="0" x2="1">
          <stop offset="0" stopColor="#0284c7" />
          <stop offset="1" stopColor="#6366f1" />
        </linearGradient>
      </defs>
      {edges.map(([a, b], i) => {
        const p = nodes[a];
        const q = nodes[b];
        if (!p || !q) return null;
        return (
          <line
            key={i}
            x1={p[0]}
            y1={p[1]}
            x2={q[0]}
            y2={q[1]}
            stroke="url(#edge-light)"
            strokeWidth="1.5"
            strokeOpacity="0.5"
          />
        );
      })}
      {nodes.map(([x, y], i) => (
        <g key={i}>
          <circle cx={x} cy={y} r="10" fill="#0284c7" opacity="0.15" className="animate-pulse" />
          <circle cx={x} cy={y} r="4" fill={i % 2 ? '#6366f1' : '#0284c7'} />
        </g>
      ))}
    </svg>
  );
}

/**
 * Section 2: HERO SECTION (Light Theme Crisp Design)
 */
export function HeroSection() {
  const { theme } = useLandingTheme();
  const isDark = theme === 'dark';
  const headingId = `${LANDING_SECTIONS.about}-title`;
  const { scrollY } = useScroll();
  const py = useTransform(scrollY, [0, 600], [0, -60]);
  const reduce = useReducedMotion();

  return (
    <section
      id={LANDING_SECTIONS.about}
      role="region"
      aria-label="Kết nối doanh nghiệp — BizConnect"
      aria-labelledby={headingId}
      className={`relative overflow-hidden pt-36 pb-24 sm:pt-44 text-center transition-colors duration-300 ${
        isDark
          ? 'bg-gradient-to-b from-[#080b14] via-[#0b1424] to-[#080b14]'
          : 'bg-gradient-to-b from-slate-50/80 via-sky-50/30 to-white'
      }`}
    >
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-[820px]"
        style={{
          backgroundImage: isDark
            ? 'radial-gradient(ellipse 48% 82% at 32% 0%, rgba(14, 165, 233, 0.24), transparent 100%), radial-gradient(ellipse 48% 78% at 68% 0%, rgba(99, 102, 241, 0.24), transparent 100%)'
            : 'radial-gradient(ellipse 52% 88% at 30% 0%, rgba(56, 189, 248, 0.32), transparent 100%), radial-gradient(ellipse 52% 84% at 68% 0%, rgba(129, 140, 248, 0.28), transparent 100%)',
        }}
        aria-hidden="true"
      />

      {/* Light Mesh/Grid Background */}
      <div
        className={`absolute inset-0 bg-[linear-gradient(to_right,#e2e8f0_1px,transparent_1px),linear-gradient(to_bottom,#e2e8f0_1px,transparent_1px)] bg-[size:4rem_4rem] [mask-image:radial-gradient(ellipse_60%_50%_at_50%_0%,#000_70%,transparent_100%)] pointer-events-none ${
          isDark ? 'opacity-[0.08]' : 'opacity-40'
        }`}
        aria-hidden="true"
      />

      <div className="relative mx-auto max-w-6xl px-6">
        {/* Eyebrow Pill */}
        <motion.a
          href="#features"
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, ease }}
          className={`mx-auto inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-xs font-semibold backdrop-blur-md transition-all hover:scale-105 active:scale-95 ${
            isDark
              ? 'bg-slate-900/80 border border-slate-700/80 text-slate-300 shadow-sm hover:border-cyan-500/60'
              : 'bg-white/80 border border-sky-200/80 text-sky-800 shadow-sm hover:shadow-md hover:border-sky-300'
          }`}
        >
          <Sparkles className="h-3.5 w-3.5 text-sky-600 animate-pulse" />
          <span>Ghép nối đối tác bằng AI dành cho hiệp hội</span>
        </motion.a>

        {/* Main Title - Dark Crisp Text */}
        <motion.h1
          id={headingId}
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, delay: 0.1, ease }}
          className={`mx-auto mt-7 max-w-4xl text-4xl font-extrabold leading-[1.1] sm:text-6xl lg:text-7xl tracking-tight ${
            isDark ? 'text-slate-100' : 'text-slate-900'
          }`}
        >
          Biến Kết Nối Kinh Doanh <br className="hidden sm:inline" />
          Thành{' '}
          <span className="bg-gradient-to-r from-sky-500 via-blue-600 to-indigo-600 bg-clip-text text-transparent">
            Cơ Hội Thực Tế.
          </span>
          <span className="sr-only">Kết nối doanh nghiệp</span>
        </motion.h1>

        {/* Description - Slate Dark Subtext */}
        <motion.p
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, delay: 0.2, ease }}
          className={`mx-auto mt-6 max-w-2xl text-base sm:text-lg leading-relaxed font-medium ${
            isDark ? 'text-slate-400' : 'text-slate-600'
          }`}
        >
          BizConnect mang đến cho hiệp hội doanh nghiệp một nền tảng bảo mật duy nhất để quản lý
          thành viên, tổ chức sự kiện và để AI gợi mở những đối tác, lời giới thiệu cùng cơ hội giao
          thương thực sự quan trọng.
        </motion.p>

        {/* CTA Buttons */}
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, delay: 0.3, ease }}
          className="mt-9"
        >
          <LandingActions startLabel="Bắt đầu với BizConnect" />
        </motion.div>

        {/* 3D dashboard preview adapts to the selected theme. */}
        <motion.div
          style={reduce ? {} : { y: py }}
          className="relative mx-auto mt-20 max-w-5xl [perspective:1600px]"
        >
          <motion.div
            initial={{ opacity: 0, rotateX: 18, y: 60 }}
            animate={{ opacity: 1, rotateX: 8, y: 0 }}
            transition={{ duration: 1.2, delay: 0.35, ease }}
            className={`backdrop-blur-2xl rounded-3xl p-4 text-left sm:p-6 relative group transition-all duration-500 ${
              isDark
                ? 'bg-[#0d1322]/90 border border-slate-700/70 shadow-2xl shadow-black/40 hover:border-cyan-500/50'
                : 'bg-white/80 border border-slate-200/90 shadow-2xl shadow-slate-300/50 hover:border-sky-300/80'
            }`}
          >
            {/* Top Mac-style dots & Window title */}
            <div className="mb-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span
                  className={`h-3 w-3 rounded-full ${isDark ? 'bg-slate-700' : 'bg-slate-300'}`}
                />
                <span
                  className={`h-3 w-3 rounded-full ${isDark ? 'bg-slate-700' : 'bg-slate-300'}`}
                />
                <span
                  className={`h-3 w-3 rounded-full ${isDark ? 'bg-slate-700' : 'bg-slate-300'}`}
                />
                <span
                  className={`ml-3 text-xs font-semibold tracking-wide ${isDark ? 'text-slate-400' : 'text-slate-500'}`}
                >
                  Không gian cơ hội
                </span>
              </div>
            </div>

            <div className="grid gap-4 md:grid-cols-3">
              {/* Left Graph Card */}
              <div
                className={`rounded-2xl border p-4 md:col-span-2 backdrop-blur-md relative overflow-hidden ${
                  isDark
                    ? 'border-slate-700/80 bg-slate-900/70'
                    : 'border-slate-200/80 bg-slate-50/80'
                }`}
              >
                <div className="flex items-center justify-between mb-2">
                  <p
                    className={`text-sm font-bold flex items-center gap-2 ${isDark ? 'text-slate-100' : 'text-slate-800'}`}
                  >
                    <Sparkles className="h-4 w-4 text-sky-500" />
                    Ghép nối AI
                  </p>
                  <span className="rounded-full bg-sky-100 border border-sky-200 px-2.5 py-0.5 text-[11px] font-bold text-sky-600 flex items-center gap-1.5">
                    <span className="h-1.5 w-1.5 rounded-full bg-sky-500 animate-ping" />
                    Trực tiếp
                  </span>
                </div>
                <div className="h-44">
                  <Network />
                </div>
              </div>

              {/* Right Side Cards */}
              <div className="space-y-3">
                {[
                  {
                    i: Building2,
                    t: 'Hồ sơ doanh nghiệp',
                    s: 'Đã xác minh · Sản xuất',
                  },
                  {
                    i: Globe2,
                    t: 'Cơ hội giao thương',
                    s: 'Đang tìm đối tác xuất khẩu',
                  },
                  {
                    i: TrendingUp,
                    t: 'Đã gửi giới thiệu',
                    s: 'Đang chờ phản hồi',
                  },
                ].map(({ i: IconComp, t, s }) => (
                  <div
                    key={t}
                    className={`flex items-center gap-3 rounded-xl border p-3 transition-all cursor-pointer group/item ${
                      isDark
                        ? 'border-slate-700/80 bg-slate-800/70 hover:border-cyan-500/50 hover:shadow-sm'
                        : 'border-slate-200/80 bg-white hover:border-sky-300 hover:shadow-sm'
                    }`}
                  >
                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-sky-50 text-sky-600 group-hover/item:bg-sky-100 transition-colors">
                      <IconComp className="h-4 w-4" />
                    </span>
                    <div>
                      <p
                        className={`text-sm font-bold group-hover/item:text-sky-500 transition-colors ${isDark ? 'text-slate-100' : 'text-slate-900'}`}
                      >
                        {t}
                      </p>
                      <p
                        className={`text-xs font-medium ${isDark ? 'text-slate-400' : 'text-slate-500'}`}
                      >
                        {s}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </motion.div>

          {/* Floating Pill Left */}
          <Float
            delay={0.9}
            className={`backdrop-blur-xl absolute -left-4 top-24 hidden w-64 rounded-2xl p-4 text-left lg:-left-4 lg:block xl:-left-20 z-20 ${
              isDark
                ? 'bg-[#0d1322]/95 border border-slate-700/80 shadow-xl shadow-black/40'
                : 'bg-white/90 border border-slate-200/90 shadow-xl shadow-slate-200/60'
            }`}
          >
            <p className="flex items-center gap-2 text-xs font-bold text-sky-600 tracking-wide uppercase">
              <Sparkles className="h-3.5 w-3.5" /> Gợi ý ghép nối
            </p>
            <p
              className={`mt-2 text-sm font-bold leading-snug ${isDark ? 'text-slate-100' : 'text-slate-900'}`}
            >
              Nhà cung cấp bao bì ↔ Nhà xuất khẩu thực phẩm
            </p>
            <p
              className={`mt-1 text-xs font-medium ${isDark ? 'text-slate-400' : 'text-slate-500'}`}
            >
              Năng lực và khu vực bổ trợ cho nhau
            </p>
          </Float>

          {/* Floating Pill Right */}
          <Float
            delay={1.2}
            y={14}
            className={`backdrop-blur-xl absolute -right-6 bottom-10 hidden w-64 rounded-2xl p-4 text-left lg:-right-6 lg:block xl:-right-20 z-20 ${
              isDark
                ? 'bg-[#0d1322]/95 border border-slate-700/80 shadow-xl shadow-black/40'
                : 'bg-white/90 border border-slate-200/90 shadow-xl shadow-slate-200/60'
            }`}
          >
            <p className="flex items-center gap-2 text-xs font-bold text-indigo-600 tracking-wide uppercase">
              <CalendarClock className="h-3.5 w-3.5" /> Cuộc họp sắp tới
            </p>
            <p
              className={`mt-2 text-sm font-bold leading-snug ${isDark ? 'text-slate-100' : 'text-slate-900'}`}
            >
              Cuộc gọi giới thiệu hợp tác
            </p>
            <p
              className={`mt-1 text-xs font-medium ${isDark ? 'text-slate-400' : 'text-slate-500'}`}
            >
              Thứ Năm · 10:00 · 30 phút
            </p>
          </Float>
        </motion.div>
      </div>
    </section>
  );
}
