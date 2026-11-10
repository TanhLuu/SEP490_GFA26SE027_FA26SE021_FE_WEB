import { motion } from 'framer-motion';
import {
  ArrowUpRight,
  CalendarDays,
  ChartNoAxesCombined,
  Check,
  CircleUserRound,
  Handshake,
  MapPin,
  Sparkles,
  UsersRound,
} from 'lucide-react';
import { LANDING_SECTIONS } from '../model/landingContent';

const MATCHES = [
  {
    initials: 'NL',
    name: 'Northstar Logistics',
    field: 'Vận tải & phân phối',
    tag: 'Nhà cung cấp tiềm năng',
  },
  {
    initials: 'GP',
    name: 'Greenfield Packaging',
    field: 'Bao bì bền vững',
    tag: 'Cùng mối quan tâm',
  },
  {
    initials: 'MP',
    name: 'Meridian Produce',
    field: 'Nông nghiệp & thực phẩm',
    tag: 'Kết nối mới',
  },
];

export function WorkspaceSection() {
  return (
    <section
      id="workspace"
      aria-labelledby={`${LANDING_SECTIONS.features}-workspace-title`}
      className="scroll-mt-24 bg-green-50/60 px-6 py-20 sm:py-24"
    >
      <div className="mx-auto grid max-w-6xl items-center gap-12 lg:grid-cols-[0.8fr_1.2fr]">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-60px' }}
          transition={{ duration: 0.55 }}
        >
          <p className="landing-eyebrow">MỘT KHÔNG GIAN LÀM VIỆC</p>
          <h2
            id={`${LANDING_SECTIONS.features}-workspace-title`}
            className="mt-4 text-3xl font-semibold leading-tight tracking-tight text-slate-900 sm:text-4xl"
          >
            Quản lý mạng lưới kinh doanh đơn giản hơn
          </h2>
          <p className="mt-5 text-base leading-7 text-slate-600">
            Theo dõi hoạt động hiệp hội, kết nối doanh nghiệp và cơ hội hợp tác từ một nơi. Mỗi nhóm
            có thông tin cần thiết để phối hợp và theo sát kết quả.
          </p>
          <ul className="mt-7 space-y-3 text-sm text-slate-700">
            {[
              'Quản lý hội viên và hoạt động hiệp hội',
              'Tìm đối tác phù hợp trong mạng lưới',
              'Theo dõi sự kiện, giới thiệu và cuộc hẹn',
            ].map((item) => (
              <li key={item} className="flex items-center gap-3">
                <span className="grid h-6 w-6 place-items-center rounded-full bg-white text-green-700 shadow-sm shadow-green-900/10">
                  <Check aria-hidden="true" className="h-3.5 w-3.5" />
                </span>
                {item}
              </li>
            ))}
          </ul>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 18 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-60px' }}
          transition={{ duration: 0.6, delay: 0.08 }}
          className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-xl shadow-slate-900/5"
        >
          <div className="flex items-center justify-between gap-4 border-b border-slate-100 px-5 py-4 sm:px-6">
            <div className="flex items-center gap-3">
              <span className="grid h-10 w-10 place-items-center rounded-xl bg-green-100 text-green-800">
                <ChartNoAxesCombined aria-hidden="true" className="h-5 w-5" />
              </span>
              <div>
                <p className="text-sm font-semibold text-slate-900">Tổng quan hoạt động</p>
                <p className="mt-0.5 text-xs text-slate-500">Không gian hiệp hội</p>
              </div>
            </div>
            <button
              type="button"
              className="rounded-lg p-2 text-slate-500"
              aria-label="Mở tổng quan"
            >
              <ArrowUpRight aria-hidden="true" className="h-5 w-5" />
            </button>
          </div>

          <div className="grid gap-4 p-5 sm:p-6 md:grid-cols-[1fr_1.1fr]">
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-2xl bg-green-50 p-4">
                  <UsersRound aria-hidden="true" className="h-5 w-5 text-green-700" />
                  <p className="mt-4 text-xs text-slate-500">Doanh nghiệp thành viên</p>
                  <p className="mt-1 text-2xl font-semibold text-slate-900">248</p>
                </div>
                <div className="rounded-2xl bg-slate-50 p-4">
                  <Handshake aria-hidden="true" className="h-5 w-5 text-green-700" />
                  <p className="mt-4 text-xs text-slate-500">Kết nối tháng này</p>
                  <p className="mt-1 text-2xl font-semibold text-slate-900">36</p>
                </div>
              </div>
              <div className="rounded-2xl border border-slate-100 p-4">
                <div className="flex items-center justify-between">
                  <p className="text-sm font-semibold text-slate-800">Sự kiện sắp tới</p>
                  <CalendarDays aria-hidden="true" className="h-4 w-4 text-green-700" />
                </div>
                <div className="mt-4 flex gap-3">
                  <span className="flex h-12 w-12 shrink-0 flex-col items-center justify-center rounded-xl bg-green-50 text-green-800">
                    <span className="text-[10px] font-semibold uppercase">Thg 11</span>
                    <span className="text-base font-bold leading-none">18</span>
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-slate-900">
                      Kết nối doanh nghiệp
                    </p>
                    <p className="mt-1 inline-flex items-center gap-1 text-xs text-slate-500">
                      <MapPin aria-hidden="true" className="h-3 w-3" /> Trung tâm hội nghị
                    </p>
                  </div>
                </div>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-100 p-4">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold text-slate-900">Đối tác được gợi ý</p>
                  <p className="mt-1 text-xs text-slate-500">Dựa trên hồ sơ và nhu cầu</p>
                </div>
                <Sparkles aria-hidden="true" className="h-4 w-4 text-green-700" />
              </div>
              <div className="mt-4 space-y-3">
                {MATCHES.map((match) => (
                  <div
                    key={match.name}
                    className="flex items-center gap-3 rounded-xl bg-slate-50 p-3"
                  >
                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-white text-xs font-semibold text-green-800 shadow-sm">
                      {match.initials}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-slate-900">{match.name}</p>
                      <p className="mt-0.5 truncate text-xs text-slate-500">{match.field}</p>
                    </div>
                    <CircleUserRound
                      aria-hidden="true"
                      className="h-4 w-4 shrink-0 text-slate-400"
                    />
                  </div>
                ))}
              </div>
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
