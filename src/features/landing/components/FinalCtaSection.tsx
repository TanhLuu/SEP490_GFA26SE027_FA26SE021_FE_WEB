import { motion } from 'framer-motion';
import { Link } from 'react-router';
import { ArrowRight, Briefcase, Building2, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/core/auth';
import { authPaths } from '@/features/auth';
import { APP_ENTRY_PATH } from '@/shared/constants/appEntry';
import { LANDING_SECTIONS } from '../model/landingContent';
import { useLandingTheme } from '../context/ThemeContext';

const CTA_OPTIONS = [
  {
    icon: Building2,
    audience: 'Dành cho tổ chức',
    title: 'Bạn đại diện cho một Hiệp hội?',
    description:
      'Xây dựng cộng đồng hội viên gắn kết, tổ chức sự kiện chuyên nghiệp với QR check-in, và thúc đẩy các chương trình xúc tiến thương mại B2B thực chất. Hiệp hội và tài khoản quản trị được quản trị nền tảng tạo và cấp quyền.',
    action: 'Đăng nhập quản trị hiệp hội',
    guestDestination: authPaths.login,
    buttonClassName:
      'bg-gradient-to-r from-blue-500 to-cyan-400 text-slate-950 hover:from-blue-600 hover:to-cyan-500',
  },
  {
    icon: Briefcase,
    audience: 'Dành cho doanh nghiệp',
    title: 'Bạn là Doanh nghiệp?',
    description:
      'Tìm kiếm đối tác chuỗi cung ứng chính xác bằng AI, chia sẻ nhu cầu giao thương, và tham gia đàm phán 1-on-1 trong cộng đồng doanh nghiệp chính danh.',
    action: 'Đăng ký doanh nghiệp',
    guestDestination: authPaths.register,
    buttonClassName:
      'bg-gradient-to-r from-violet-400 to-blue-500 text-slate-950 hover:from-violet-500 hover:to-blue-600',
  },
] as const;

/**
 * Section: FINAL CALL TO ACTION
 */
export function FinalCtaSection() {
  const { theme } = useLandingTheme();
  const isDark = theme === 'dark';
  const { status } = useAuth();
  const headingId = `${LANDING_SECTIONS.cta}-title`;

  return (
    <section
      id="get-started"
      aria-labelledby={headingId}
      className={`relative scroll-mt-24 overflow-hidden py-20 transition-colors duration-300 sm:py-24 ${
        isDark ? 'text-slate-100' : 'text-slate-900'
      }`}
    >
      <div className="mx-auto max-w-screen-2xl px-6">
        <div className="mx-auto max-w-3xl text-center">
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: '-60px' }}
            transition={{ duration: 0.5 }}
            className={`mb-5 inline-flex items-center gap-2 rounded-full border px-4 py-1.5 text-xs font-semibold uppercase tracking-wide ${
              isDark ? 'border-slate-600 text-slate-200' : 'border-slate-400 text-slate-700'
            }`}
          >
            <Sparkles aria-hidden="true" className="h-3.5 w-3.5" />
            Gia nhập hệ sinh thái
          </motion.div>

          <motion.h2
            id={headingId}
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: '-60px' }}
            transition={{ duration: 0.6, delay: 0.05 }}
            className="text-4xl font-extrabold leading-tight tracking-tight sm:text-5xl"
          >
            Cơ hội kinh doanh tiếp theo
            <span className="block bg-gradient-to-r from-sky-500 via-blue-500 to-indigo-500 bg-clip-text text-transparent">
              Bắt đầu tại đây.
            </span>
          </motion.h2>

          <motion.p
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: '-60px' }}
            transition={{ duration: 0.6, delay: 0.1 }}
            className={`mx-auto mt-4 text-lg font-medium leading-relaxed ${
              isDark ? 'text-slate-300' : 'text-slate-700'
            }`}
          >
            Cùng BizConnect xây dựng cộng đồng doanh nghiệp kết nối và phát triển
          </motion.p>

          <motion.p
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: '-60px' }}
            transition={{ duration: 0.6, delay: 0.15 }}
            className={`mx-auto mt-2 max-w-3xl text-sm leading-relaxed sm:text-base ${
              isDark ? 'text-slate-400' : 'text-slate-600'
            }`}
          >
            Nền tảng giúp Hiệp hội quản lý hiệu quả và đồng hành cùng doanh nghiệp trên hành trình
            mở rộng hợp tác kinh doanh đa ngành.
          </motion.p>
        </div>

        <div className="mt-12 grid grid-cols-1 gap-6 text-left lg:mt-16 lg:grid-cols-2 lg:gap-8">
          {CTA_OPTIONS.map((option, index) => {
            const Icon = option.icon;

            return (
              <motion.article
                key={option.audience}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: '-40px' }}
                transition={{ duration: 0.5, delay: index * 0.1 }}
                className={`flex h-full flex-col rounded-3xl border p-7 sm:p-9 lg:p-10 ${
                  isDark
                    ? 'border-slate-700 bg-slate-900/80'
                    : index === 0
                      ? 'border-slate-300 bg-gradient-to-br from-white/80 via-blue-50/80 to-blue-100/70'
                      : 'border-slate-300 bg-gradient-to-br from-white/80 via-violet-50/70 to-blue-50/80'
                }`}
              >
                <div className="flex items-center justify-between gap-4">
                  <span
                    className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border ${
                      isDark ? 'border-slate-600 text-slate-100' : 'border-slate-400 text-slate-800'
                    }`}
                  >
                    <Icon aria-hidden="true" className="h-6 w-6" />
                  </span>
                  <span
                    className={`rounded-full border px-4 py-2 text-[11px] font-semibold uppercase tracking-wide sm:text-xs ${
                      isDark ? 'border-slate-600 text-slate-300' : 'border-slate-400 text-slate-700'
                    }`}
                  >
                    {option.audience}
                  </span>
                </div>

                <h3 className="mt-6 text-2xl font-bold tracking-tight sm:text-[26px]">
                  {option.title}
                </h3>
                <p
                  className={`mt-3 flex-1 text-sm leading-relaxed sm:text-base ${
                    isDark ? 'text-slate-300' : 'text-slate-600'
                  }`}
                >
                  {option.description}
                </p>

                <div
                  className={`my-6 border-t ${isDark ? 'border-slate-700' : 'border-slate-400'}`}
                />

                <Button
                  asChild
                  variant="primary"
                  size="lg"
                  className={`w-full rounded-full font-semibold shadow-md transition-all hover:-translate-y-0.5 ${option.buttonClassName}`}
                >
                  <Link
                    to={status === 'authenticated' ? APP_ENTRY_PATH : option.guestDestination}
                    className="flex items-center justify-center gap-2"
                  >
                    <span>{status === 'authenticated' ? 'Vào ứng dụng ngay' : option.action}</span>
                    <ArrowRight aria-hidden="true" className="h-4 w-4" />
                  </Link>
                </Button>
              </motion.article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
