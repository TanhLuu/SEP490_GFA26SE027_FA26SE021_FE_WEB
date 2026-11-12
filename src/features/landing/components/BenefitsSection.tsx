import { motion } from 'framer-motion';
import { BadgeCheck, LockKeyhole, Network, ShieldCheck, UserRoundCheck } from 'lucide-react';
import { SECURITY_TRUST_ITEMS } from '../model/landingContent';

const TRUST_ICONS = [Network, LockKeyhole, UserRoundCheck, ShieldCheck];

export function BenefitsSection() {
  return (
    <section id="security" className="scroll-mt-24 bg-green-50/50 px-6 py-20 sm:py-24">
      <div className="mx-auto max-w-6xl">
        <div className="mx-auto max-w-3xl text-center">
          <span className="inline-flex items-center gap-2 text-sm font-semibold text-green-800">
            <BadgeCheck aria-hidden="true" className="h-4 w-4" />
            Bảo mật và tin cậy
          </span>
          <h2 className="mt-3 text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl">
            Kết nối an toàn, với sự tin cậy làm nền tảng
          </h2>
          <p className="mt-4 text-base leading-7 text-slate-600 sm:text-lg">
            Quyền truy cập, hồ sơ doanh nghiệp và gợi ý kết nối được quản lý có trách nhiệm.
          </p>
        </div>

        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {SECURITY_TRUST_ITEMS.map(({ title, desc }, index) => {
            const Icon = TRUST_ICONS[index] ?? ShieldCheck;
            return (
              <motion.article
                key={title}
                initial={{ opacity: 0, y: 14 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: '-40px' }}
                transition={{ duration: 0.4, delay: index * 0.07 }}
                className="rounded-2xl border border-green-100 bg-white p-5 shadow-sm shadow-green-900/5"
              >
                <span className="grid h-10 w-10 place-items-center rounded-xl bg-green-50 text-green-700">
                  <Icon aria-hidden="true" className="h-5 w-5" />
                </span>
                <h3 className="mt-4 text-base font-semibold leading-6 text-slate-900">{title}</h3>
                <p className="mt-2 text-sm leading-6 text-slate-600">{desc}</p>
              </motion.article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
