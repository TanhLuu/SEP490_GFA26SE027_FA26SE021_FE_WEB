import { motion } from 'framer-motion';
import { Building2, BrainCircuit, Network } from 'lucide-react';
import { AudienceSection } from './AudienceSection';
import { useLandingReveal } from '../model/useLandingReveal';

const CONNECTED_AREAS = [
  {
    icon: Building2,
    title: 'Quản lý hiệp hội',
    description: 'Quản lý hội viên, sự kiện và hoạt động của hiệp hội trong cùng một không gian.',
  },
  {
    icon: BrainCircuit,
    title: 'Ghép nối bằng AI',
    description: 'Tìm doanh nghiệp phù hợp dựa trên hồ sơ, năng lực và nhu cầu hợp tác.',
  },
  {
    icon: Network,
    title: 'Cơ hội kết nối',
    description: 'Theo dõi lời giới thiệu, cuộc gặp và cơ hội giao thương xuyên suốt mạng lưới.',
    id: 'xuc-tien-b2b',
  },
];

export function SolutionsSection() {
  const reveal = useLandingReveal();
  return (
    <section id="solutions" className="scroll-mt-24 overflow-hidden bg-white px-6 py-20 sm:py-24">
      <div className="mx-auto max-w-6xl">
        <motion.div {...reveal(0, 'left')} className="mx-auto max-w-5xl text-center">
          <p className="text-sm font-semibold text-green-700">BizConnect</p>
          <h2 className="mt-3 text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl">
            Mọi kết nối kinh doanh, ở cùng một nơi
          </h2>
          <p className="mt-4 text-base leading-7 text-slate-600 sm:text-lg">
            Công cụ dành cho hiệp hội và doanh nghiệp được kết nối trong một nền tảng thống nhất.
          </p>
        </motion.div>

        <div className="mt-12 grid gap-5 md:grid-cols-3">
          {CONNECTED_AREAS.map(({ icon: Icon, title, description, id }, index) => (
            <motion.article
              key={title}
              id={id}
              {...reveal(index * 0.14, 'left')}
              className="landing-motion-card rounded-2xl border border-green-100 bg-white p-6 shadow-sm shadow-green-900/5"
            >
              <span className="grid h-11 w-11 place-items-center rounded-xl bg-green-50 text-green-700">
                <Icon aria-hidden="true" className="h-5 w-5" />
              </span>
              <h3 className="mt-5 text-lg font-semibold text-slate-900">{title}</h3>
              <p className="mt-2 text-sm leading-6 text-slate-600">{description}</p>
            </motion.article>
          ))}
        </div>
      </div>
      <AudienceSection />
    </section>
  );
}
