import { motion } from 'framer-motion';
import { Link } from 'react-router';
import { Layers, Users, Target, ArrowRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { authPaths } from '@/features/auth';
import { LANDING_SECTIONS } from '../model/landingContent';
import { useLandingTheme } from '../context/ThemeContext';

const SOLUTIONS = [
  {
    tag: 'Dành cho hiệp hội doanh nghiệp',
    testRole: 'Quản trị hiệp hội',
    icon: Layers,
    title: 'Tăng gắn kết và chứng minh giá trị thành viên',
    accentColor: 'sky',
    points: [
      'Quản lý nhiều chi nhánh như các khách thuê tách biệt',
      'Tự động hóa thành viên, gia hạn và quyền lợi',
      'Tổ chức sự kiện với check-in QR và dữ liệu tham dự',
      'Báo cáo giới thiệu và kết quả cho ban lãnh đạo',
    ],
  },
  {
    tag: 'Dành cho doanh nghiệp thành viên',
    testRole: 'Đại diện doanh nghiệp',
    icon: Users,
    title: 'Tìm đúng đối tác, nhanh hơn',
    accentColor: 'indigo',
    points: [
      'Duy trì hồ sơ doanh nghiệp đã được xác minh',
      'Nhận đối tác và cơ hội do AI gợi ý',
      'Gửi và theo dõi giới thiệu ở cùng một nơi',
      'Đặt lịch họp trực tiếp với thành viên phù hợp',
    ],
  },
];

/**
 * Section: GIẢI PHÁP (Solutions - Light Theme)
 */
export function SolutionsSection() {
  const { theme } = useLandingTheme();
  const isDark = theme === 'dark';
  const headingId = `${LANDING_SECTIONS.solutions}-title`;

  return (
    <section
      id="solutions"
      className={`relative scroll-mt-24 py-28 text-center overflow-hidden transition-colors duration-300 ${
        isDark ? 'bg-[#080b14]' : 'bg-white'
      }`}
    >
      <div className="relative mx-auto max-w-6xl px-6">
        {/* Eyebrow & Title */}
        <motion.p
          initial={{ opacity: 0, y: 10 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.5 }}
          className="text-xs font-bold uppercase tracking-[0.25em] text-sky-600"
        >
          Giải pháp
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
          Được xây dựng cho cả hai phía của mạng lưới
        </motion.h2>

        <h2 className="sr-only">Năng lực của nền tảng</h2>

        {/* 2 Big Cards Grid */}
        <div className="mt-16 grid gap-8 lg:grid-cols-2 text-left">
          {SOLUTIONS.map((s, i) => {
            const IconComp = s.icon;
            const isSky = s.accentColor === 'sky';

            return (
              <motion.div
                key={s.tag}
                initial={{ opacity: 0, y: 25 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: '-50px' }}
                transition={{ duration: 0.6, delay: i * 0.15 }}
                className={`border rounded-3xl p-8 sm:p-10 flex flex-col justify-between transition-all duration-300 group ${
                  isDark
                    ? 'bg-[#0d1322] border-slate-700/70 shadow-xl shadow-black/20 hover:shadow-2xl hover:border-sky-500/50'
                    : 'bg-white border-slate-200/90 shadow-xl shadow-slate-200/50 hover:shadow-2xl hover:border-sky-300'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span
                      className={`inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-bold border ${
                        isSky
                          ? 'bg-sky-50 text-sky-700 border-sky-200'
                          : 'bg-indigo-50 text-indigo-700 border-indigo-200'
                      }`}
                    >
                      <IconComp className="h-3.5 w-3.5" />
                      <span>{s.tag}</span>
                    </span>

                    <h3 className="sr-only">{s.testRole}</h3>
                  </div>

                  <h3
                    className={`mt-6 text-2xl font-extrabold tracking-tight leading-snug group-hover:text-sky-500 transition-colors ${
                      isDark ? 'text-slate-100' : 'text-slate-900'
                    }`}
                  >
                    {s.title}
                  </h3>

                  <ul className="mt-6 space-y-4 list-none p-0 m-0">
                    {s.points.map((p) => (
                      <li
                        key={p}
                        className={`flex items-start gap-3.5 text-sm font-medium leading-relaxed group/item ${
                          isDark ? 'text-slate-400' : 'text-slate-600'
                        }`}
                      >
                        <span className="mt-0.5 p-1 rounded-full bg-sky-100 text-sky-600 shrink-0">
                          <Target className="h-3.5 w-3.5" />
                        </span>
                        <span
                          className={`group-hover/item:text-sky-500 transition-colors ${
                            isDark
                              ? 'group-hover/item:text-slate-100'
                              : 'group-hover/item:text-slate-900'
                          }`}
                        >
                          {p}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div
                  className={`mt-10 pt-6 border-t ${
                    isDark ? 'border-slate-700' : 'border-slate-100'
                  }`}
                >
                  <Button
                    asChild
                    variant="ghost"
                    className={`font-semibold rounded-full px-6 transition-all duration-200 ${
                      isDark
                        ? 'bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-700'
                        : 'bg-slate-50 hover:bg-slate-100 text-slate-700 border border-slate-200'
                    }`}
                  >
                    <Link to={authPaths.register} className="flex items-center gap-2">
                      <span>Bắt đầu</span>
                      <ArrowRight className="h-4 w-4" />
                    </Link>
                  </Button>
                </div>
              </motion.div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
