import { motion } from 'framer-motion';
import { Link } from 'react-router';
import { ArrowRight, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/core/auth';
import { authPaths } from '@/features/auth';
import { APP_ENTRY_PATH } from '@/shared/constants/appEntry';
import { LANDING_SECTIONS } from '../model/landingContent';
import { useLandingTheme } from '../context/ThemeContext';

/**
 * Section: FINAL CALL TO ACTION (Light Theme)
 */
export function FinalCtaSection() {
  const { theme } = useLandingTheme();
  const isDark = theme === 'dark';
  const { status } = useAuth();
  const headingId = `${LANDING_SECTIONS.cta}-title`;

  return (
    <section
      id="get-started"
      className={`relative scroll-mt-24 py-28 text-center overflow-hidden transition-colors duration-300 ${
        isDark ? 'bg-[#080b14]' : 'bg-white'
      }`}
    >
      <div className="mx-auto max-w-5xl px-6">
        <motion.div
          initial={{ opacity: 0, y: 28 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-60px' }}
          transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
          className={`border relative overflow-hidden rounded-[2.5rem] px-6 py-16 sm:px-12 sm:py-20 ${
            isDark
              ? 'bg-[#0d1322] border-slate-700/70 shadow-2xl shadow-black/30'
              : 'bg-white border-slate-200/90 shadow-2xl shadow-slate-200/80'
          }`}
        >
          {/* Light Grid Pattern */}
          <div
            className={`absolute inset-0 bg-[linear-gradient(to_right,#e2e8f0_1px,transparent_1px),linear-gradient(to_bottom,#e2e8f0_1px,transparent_1px)] bg-[size:4rem_4rem] pointer-events-none ${
              isDark ? 'opacity-[0.07]' : 'opacity-30'
            }`}
            aria-hidden="true"
          />

          <div className="relative z-10">
            <div
              className={`inline-flex items-center gap-2 rounded-full border px-4 py-1.5 text-xs font-bold uppercase tracking-wider mb-6 shadow-sm ${
                isDark
                  ? 'border-sky-900 bg-sky-950/50 text-sky-400'
                  : 'border-sky-200 bg-sky-50 text-sky-700'
              }`}
            >
              <Sparkles className="h-3.5 w-3.5 text-sky-600 animate-pulse" />
              Sẵn sàng tăng trưởng cùng BizConnect
            </div>

            <h2
              id={headingId}
              className={`mx-auto max-w-3xl text-3xl font-extrabold sm:text-5xl tracking-tight leading-[1.15] ${
                isDark ? 'text-slate-100' : 'text-slate-900'
              }`}
            >
              Cơ Hội Kinh Doanh Tiếp Theo <br className="hidden sm:inline" />
              <span className="bg-gradient-to-r from-sky-500 via-blue-600 to-indigo-600 bg-clip-text text-transparent">
                Bắt Đầu Từ Đây.
              </span>
            </h2>

            <p
              className={`mx-auto mt-5 max-w-xl text-base sm:text-lg font-medium leading-relaxed ${
                isDark ? 'text-slate-400' : 'text-slate-600'
              }`}
            >
              Đưa hiệp hội của bạn lên BizConnect và biến mạng lưới thành những kết quả đo lường
              được.
            </p>

            <div className="mt-9 flex flex-wrap justify-center items-center gap-3.5">
              {status === 'authenticated' ? (
                <Button
                  asChild
                  variant="primary"
                  size="lg"
                  className="bg-gradient-to-r from-sky-500 to-blue-600 hover:from-sky-600 hover:to-blue-700 text-white font-bold rounded-full px-8 shadow-lg shadow-sky-500/20 hover:scale-[1.02] transition-all"
                >
                  <Link to={APP_ENTRY_PATH} className="flex items-center gap-2.5">
                    <span>Vào ứng dụng ngay</span>
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </Button>
              ) : (
                <Button
                  asChild
                  variant="primary"
                  size="lg"
                  className="bg-gradient-to-r from-sky-500 to-blue-600 hover:from-sky-600 hover:to-blue-700 text-white font-bold rounded-full px-8 shadow-lg shadow-sky-500/20 hover:scale-[1.02] transition-all"
                >
                  <Link to={authPaths.register} className="flex items-center gap-2.5">
                    <span>Đặt lịch demo</span>
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </Button>
              )}

              <Button
                asChild
                variant="ghost"
                size="lg"
                className={`font-semibold rounded-full px-7 shadow-sm transition-all ${
                  isDark
                    ? 'bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-700'
                    : 'bg-white hover:bg-slate-50 text-slate-700 border border-slate-200/90'
                }`}
              >
                <a href="#features">Khám phá nền tảng</a>
              </Button>
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
