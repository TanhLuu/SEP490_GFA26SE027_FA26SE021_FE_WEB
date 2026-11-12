import { motion } from 'framer-motion';
import { Building2, BriefcaseBusiness } from 'lucide-react';
import { LANDING_SECTIONS } from '../model/landingContent';

const AUDIENCES = [
  {
    id: LANDING_SECTIONS.association,
    icon: Building2,
    title: 'Dành cho hiệp hội',
    description:
      'Quản lý hội viên và hoạt động, tổ chức sự kiện, đồng thời tạo thêm giá trị cho cộng đồng doanh nghiệp.',
    points: ['Quản lý thành viên và nhân sự', 'Tổ chức sự kiện và theo dõi tham gia'],
  },
  {
    id: LANDING_SECTIONS.business,
    icon: BriefcaseBusiness,
    title: 'Dành cho doanh nghiệp',
    description:
      'Xây dựng hồ sơ doanh nghiệp, tìm đối tác phù hợp và theo dõi cơ hội hợp tác trong mạng lưới.',
    points: ['Khám phá đối tác và cơ hội giao thương', 'Kết nối, giới thiệu và sắp xếp cuộc gặp'],
  },
];

export function AudienceSection() {
  return (
    <section className="scroll-mt-24 bg-white px-6 py-20 sm:py-24">
      <div className="mx-auto max-w-6xl">
        <div className="mx-auto max-w-3xl text-center">
          <p className="text-sm font-semibold text-green-700">Dành cho mạng lưới của bạn</p>
          <h2 className="mt-3 text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl">
            Một nền tảng, hai nhóm cùng phát triển
          </h2>
        </div>

        <div className="mt-10 grid gap-5 md:grid-cols-2">
          {AUDIENCES.map(({ id, icon: Icon, title, description, points }, index) => (
            <motion.article
              key={id}
              id={id}
              initial={{ opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: '-40px' }}
              transition={{ duration: 0.45, delay: index * 0.08 }}
              className="rounded-2xl border border-green-100 bg-green-50/40 p-6 sm:p-8"
            >
              <span className="grid h-11 w-11 place-items-center rounded-xl bg-white text-green-700 shadow-sm shadow-green-900/5">
                <Icon aria-hidden="true" className="h-5 w-5" />
              </span>
              <h3 className="mt-5 text-xl font-semibold text-slate-900">{title}</h3>
              <p className="mt-3 text-sm leading-6 text-slate-600 sm:text-base">{description}</p>
              <ul className="mt-5 space-y-2 text-sm text-slate-700">
                {points.map((point) => (
                  <li key={point} className="flex items-start gap-2.5">
                    <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-green-600" />
                    {point}
                  </li>
                ))}
              </ul>
            </motion.article>
          ))}
        </div>
      </div>
    </section>
  );
}
