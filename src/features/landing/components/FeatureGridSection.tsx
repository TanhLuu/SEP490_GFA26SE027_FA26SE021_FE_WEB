import { motion, useReducedMotion } from 'framer-motion';
import { Building, Gift, QrCode, Brain, Ship, BarChart3 } from 'lucide-react';
import { LANDING_SECTIONS } from '../model/landingContent';
import { useLandingTheme } from '../context/ThemeContext';

const FEATURES = [
  {
    icon: Building,
    title: 'Quản lý hiệp hội',
    desc: 'Vận hành chi nhánh, ủy ban và danh bạ thành viên trong một không gian làm việc đa khách thuê.',
  },
  {
    icon: Gift,
    title: 'Thành viên & quyền lợi',
    desc: 'Hạng thành viên, gia hạn và quyền lợi dành riêng cho thành viên, không cần đến bảng tính.',
  },
  {
    icon: QrCode,
    title: 'Sự kiện & check-in QR',
    desc: 'Đăng sự kiện, nhận đăng ký và cho khách vào bằng một lần quét mã.',
  },
  {
    icon: Brain,
    title: 'Ghép nối đối tác AI',
    desc: 'Gợi ý ghép thành viên với nhau theo năng lực, nhu cầu, ngành nghề và khu vực.',
  },
  {
    icon: Ship,
    title: 'Cơ hội xúc tiến thương mại',
    desc: 'Đăng và khám phá cơ hội mua, bán, xuất khẩu trong toàn mạng lưới của bạn.',
  },
  {
    icon: BarChart3,
    title: 'Giới thiệu, cuộc họp & báo cáo',
    desc: 'Theo dõi từng lời giới thiệu đến cuộc họp và kết quả với báo cáo rõ ràng.',
  },
];

/**
 * Section: NỀN TẢNG (Features Grid - Light Theme)
 */
export function FeatureGridSection() {
  const { theme } = useLandingTheme();
  const isDark = theme === 'dark';
  const headingId = `${LANDING_SECTIONS.features}-title`;
  const reduce = useReducedMotion();

  return (
    <section
      id="features"
      className={`relative scroll-mt-24 py-28 text-center overflow-hidden transition-colors duration-300 ${
        isDark
          ? 'bg-gradient-to-b from-[#080b14] via-[#0c1424] to-[#0a1020]'
          : 'bg-gradient-to-b from-white via-sky-50/30 to-slate-50/60'
      }`}
    >
      {/* Light Mesh Grid & Ambient Glow */}
      <div
        className={`absolute inset-0 bg-[linear-gradient(to_right,#e2e8f0_1px,transparent_1px),linear-gradient(to_bottom,#e2e8f0_1px,transparent_1px)] bg-[size:4rem_4rem] [mask-image:radial-gradient(ellipse_60%_50%_at_50%_50%,#000_70%,transparent_100%)] pointer-events-none ${
          isDark ? 'opacity-[0.08]' : 'opacity-40'
        }`}
        aria-hidden="true"
      />
      <div
        className={`pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 h-[450px] w-[850px] rounded-full blur-[140px] ${
          isDark ? 'bg-sky-500/10' : 'bg-sky-200/40'
        }`}
        aria-hidden="true"
      />

      <div className="relative mx-auto max-w-6xl px-6">
        {/* Eyebrow & Title */}
        <motion.p
          initial={{ opacity: 0, y: 10 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.5 }}
          className="text-xs font-bold uppercase tracking-[0.25em] text-sky-600"
        >
          Nền tảng
        </motion.p>

        <motion.h2
          id={headingId}
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6, delay: 0.1 }}
          className={`mx-auto mt-4 max-w-3xl text-3xl font-extrabold sm:text-5xl tracking-tight leading-tight ${
            isDark ? 'text-slate-100' : 'text-slate-900'
          }`}
        >
          Mọi thứ một hiệp hội cần để{' '}
          <span className="bg-gradient-to-r from-sky-500 via-blue-600 to-indigo-600 bg-clip-text text-transparent">
            tạo ra giá trị
          </span>
        </motion.h2>

        <motion.p
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6, delay: 0.2 }}
          className={`mx-auto mt-5 max-w-2xl text-base sm:text-lg leading-relaxed font-medium ${
            isDark ? 'text-slate-400' : 'text-slate-600'
          }`}
        >
          Sáu mô-đun kết nối, một nguồn dữ liệu thống nhất cho thành viên và các cơ hội của họ.
        </motion.p>

        {/* 6 Cards Grid */}
        <motion.div
          className="mt-16 grid gap-6 sm:grid-cols-2 lg:grid-cols-3 text-left"
          initial="hidden"
          whileInView="show"
          viewport={{ once: true, margin: '-80px' }}
          variants={{ hidden: {}, show: { transition: { staggerChildren: 0.08 } } }}
        >
          {FEATURES.map(({ icon: IconComp, title, desc }) => (
            <motion.article
              key={title}
              variants={
                reduce
                  ? {}
                  : {
                      hidden: { opacity: 0, y: 30 },
                      show: { opacity: 1, y: 0, transition: { duration: 0.6 } },
                    }
              }
              whileHover={reduce ? {} : { y: -6 }}
              className={`backdrop-blur-xl group rounded-2xl p-7 transition-all duration-300 relative overflow-hidden flex flex-col justify-start ${
                isDark
                  ? 'bg-[#0d1322]/90 border border-slate-700/70 hover:border-sky-500/50 shadow-xl shadow-black/20 hover:shadow-2xl hover:shadow-sky-500/10'
                  : 'bg-white/90 border border-slate-200/90 hover:border-sky-300 shadow-xl shadow-slate-200/60 hover:shadow-2xl hover:shadow-sky-500/10'
              }`}
            >
              {/* Subtle top border accent highlight */}
              <div className="absolute top-0 left-0 right-0 h-[2px] bg-gradient-to-r from-transparent via-sky-400 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300" />

              <span className="relative grid h-12 w-12 place-items-center rounded-xl bg-gradient-to-tr from-sky-500 to-blue-600 text-white shadow-md shadow-sky-500/20 transition-transform duration-300 group-hover:scale-110">
                <IconComp className="h-5 w-5" />
              </span>

              <h3
                className={`mt-5 text-lg font-bold group-hover:text-sky-500 transition-colors ${
                  isDark ? 'text-slate-100' : 'text-slate-900'
                }`}
              >
                {title}
              </h3>

              <p
                className={`mt-2 text-sm leading-relaxed font-medium ${
                  isDark ? 'text-slate-400' : 'text-slate-600'
                }`}
              >
                {desc}
              </p>
            </motion.article>
          ))}
        </motion.div>
      </div>
    </section>
  );
}
