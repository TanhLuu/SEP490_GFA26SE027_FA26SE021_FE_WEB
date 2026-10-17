import { useState, type FormEvent } from 'react';
import { Button, Icon, type IconName } from '@/shared/ui';
import type { ReportCode } from '../model/contracts';
import { defaultPeriodDays, toPeriod } from '../model/insightsModel';

interface ReportOption {
  code: ReportCode;
  title: string;
  badge: string;
  description: string;
  icon: IconName;
}

const REPORT_OPTIONS: readonly ReportOption[] = [
  {
    code: 'PLATFORM',
    title: 'Tổng quan nền tảng',
    badge: 'Toàn hệ thống',
    description: 'Chỉ số hiệp hội thành viên, gói thuê bao và trạng thái hoạt động.',
    icon: 'platform',
  },
  {
    code: 'MEMBERSHIP',
    title: 'Hội viên & Tài khoản',
    badge: 'Hội viên & Doanh nghiệp',
    description: 'Quy mô hội đồng, tài khoản doanh nghiệp mới và biến động trong kỳ.',
    icon: 'members',
  },
  {
    code: 'EVENT_AND_COMMUNICATION',
    title: 'Sự kiện & Truyền thông',
    badge: 'Hoạt động & Tương tác',
    description: 'Sự kiện được tổ chức, lượt tham gia, điểm danh và khảo sát ý kiến.',
    icon: 'events',
  },
  {
    code: 'TRADE_PROMOTION',
    title: 'Giao thương & Kết nối',
    badge: 'Xúc tiến B2B',
    description: 'Bài đăng B2B, kết nối giữa doanh nghiệp và kết quả hợp tác.',
    icon: 'business',
  },
];

export interface ReportFilterBarProps {
  selectedCode: ReportCode;
  onSelectCode: (code: ReportCode) => void;
  from: string;
  to: string;
  onApplyPeriod: (from: string, to: string) => void;
  busy?: boolean;
}

export function ReportFilterBar({
  selectedCode,
  onSelectCode,
  from,
  to,
  onApplyPeriod,
  busy,
}: ReportFilterBarProps) {
  const [draftFrom, setDraftFrom] = useState(from);
  const [draftTo, setDraftTo] = useState(to);
  const [showCustom, setShowCustom] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Sync draft when external props change
  if (from !== draftFrom && !showCustom) {
    setDraftFrom(from);
  }
  if (to !== draftTo && !showCustom) {
    setDraftTo(to);
  }

  const today = defaultPeriodDays(1);
  const presets = [
    { label: '7 ngày qua', range: defaultPeriodDays(7) },
    { label: '30 ngày qua', range: defaultPeriodDays(30) },
    {
      label: 'Tháng này',
      range: { from: `${today.to.slice(0, 7)}-01`, to: today.to },
    },
  ];

  const isPresetActive = (range: { from: string; to: string }) =>
    from === range.from && to === range.to;

  const handleApplyPreset = (range: { from: string; to: string }) => {
    setDraftFrom(range.from);
    setDraftTo(range.to);
    setError(null);
    setShowCustom(false);
    onApplyPeriod(range.from, range.to);
  };

  const handleCustomSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!toPeriod(draftFrom, draftTo)) {
      setError('Khoảng ngày không hợp lệ (tối đa 366 ngày, ngày bắt đầu không sau ngày kết thúc).');
      return;
    }
    setError(null);
    onApplyPeriod(draftFrom, draftTo);
  };

  const formatDateDisplay = (val: string) => {
    try {
      const parts = val.split('-');
      if (parts.length === 3) return `${parts[2]}/${parts[1]}/${parts[0]}`;
      return val;
    } catch {
      return val;
    }
  };

  return (
    <div className="flex flex-col gap-5 rounded-2xl border border-border bg-surface p-5 sm:p-6 shadow-xs">
      {/* 1. Report Category Cards */}
      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-primary/10 text-primary">
              <Icon name="compass" className="h-3.5 w-3.5" />
            </span>
            <span className="text-xs font-semibold uppercase tracking-wider text-fg-secondary">
              Chủ đề báo cáo thống kê
            </span>
          </div>
          <span className="text-caption text-fg-muted">
            Chọn chủ đề để cập nhật số liệu bảng điều khiển
          </span>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {REPORT_OPTIONS.map((item) => {
            const isSelected = selectedCode === item.code;
            return (
              <button
                key={item.code}
                type="button"
                onClick={() => onSelectCode(item.code)}
                className={[
                  'group relative flex flex-col items-start gap-2 rounded-xl border p-4 text-left transition-all cursor-pointer',
                  isSelected
                    ? 'border-primary bg-primary-subtle/50 shadow-xs ring-1 ring-primary'
                    : 'border-border bg-surface hover:border-primary/50 hover:bg-subtle/60 hover:shadow-2xs',
                ].join(' ')}
              >
                <div className="flex w-full items-center justify-between gap-2">
                  <div
                    className={[
                      'flex h-9 w-9 items-center justify-center rounded-lg transition-colors',
                      isSelected
                        ? 'bg-primary text-fg-on-action shadow-2xs'
                        : 'bg-subtle text-fg-secondary group-hover:bg-primary/10 group-hover:text-primary',
                    ].join(' ')}
                  >
                    <Icon name={item.icon} className="h-5 w-5" />
                  </div>
                  <span
                    className={[
                      'rounded-full px-2 py-0.5 text-[11px] font-medium transition-colors',
                      isSelected
                        ? 'bg-primary/15 text-primary font-semibold'
                        : 'bg-subtle text-fg-muted group-hover:text-fg-secondary',
                    ].join(' ')}
                  >
                    {item.badge}
                  </span>
                </div>

                <div className="mt-1 flex flex-col">
                  <span
                    className={[
                      'text-sm font-semibold transition-colors',
                      isSelected ? 'text-primary' : 'text-fg group-hover:text-primary',
                    ].join(' ')}
                  >
                    {item.title}
                  </span>
                  <span className="mt-0.5 line-clamp-2 text-xs text-fg-muted">
                    {item.description}
                  </span>
                </div>

                {isSelected && (
                  <span className="mt-1 inline-flex items-center gap-1 text-[11px] font-medium text-primary">
                    <Icon name="check" className="h-3 w-3" />
                    <span>Đang hiển thị</span>
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      <div className="h-px bg-border" />

      {/* 2. Period & Date Range Filter Bar */}
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-fg-secondary">
              Khoảng thời gian:
            </span>

            {/* Presets */}
            <div className="flex flex-wrap items-center gap-1.5" role="group">
              {presets.map((preset) => {
                const active = !showCustom && isPresetActive(preset.range);
                return (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => handleApplyPreset(preset.range)}
                    className={[
                      'inline-flex items-center rounded-lg px-3 py-1.5 text-xs font-medium transition-all cursor-pointer',
                      active
                        ? 'bg-primary text-fg-on-action shadow-2xs'
                        : 'bg-subtle text-fg-secondary hover:bg-subtle/80 hover:text-fg border border-border/60',
                    ].join(' ')}
                  >
                    {preset.label}
                  </button>
                );
              })}

              <button
                type="button"
                onClick={() => setShowCustom((prev) => !prev)}
                className={[
                  'inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-medium transition-all cursor-pointer',
                  showCustom
                    ? 'border border-primary bg-primary-subtle text-primary'
                    : 'border border-border/60 bg-subtle text-fg-secondary hover:bg-subtle/80 hover:text-fg',
                ].join(' ')}
              >
                <span>Tùy chỉnh ngày</span>
                <Icon
                  name="chevron"
                  className={`h-3 w-3 transition-transform ${showCustom ? 'rotate-180' : ''}`}
                />
              </button>
            </div>
          </div>

          {/* Active Period Display Badge */}
          <div className="inline-flex items-center gap-2 rounded-lg border border-border/70 bg-page px-3 py-1.5 text-xs text-fg-secondary shadow-2xs">
            <span className="h-2 w-2 rounded-full bg-primary" />
            <span>Kỳ đang áp dụng:</span>
            <span className="font-semibold text-fg">
              {formatDateDisplay(from)} – {formatDateDisplay(to)}
            </span>
          </div>
        </div>

        {/* Custom Date Pickers Drawer (when showCustom is active) */}
        {showCustom && (
          <form
            onSubmit={handleCustomSubmit}
            className="flex flex-wrap items-end gap-3 rounded-xl border border-primary/20 bg-primary-subtle/20 p-4 transition-all"
          >
            <div className="flex flex-col gap-1">
              <label htmlFor="report-filter-from" className="text-xs font-medium text-fg-secondary">
                Từ ngày (UTC)
              </label>
              <input
                id="report-filter-from"
                type="date"
                value={draftFrom}
                onChange={(e) => {
                  setDraftFrom(e.target.value);
                  setError(null);
                }}
                className="h-9 rounded-xl border border-slate-200 bg-white px-3 text-xs text-slate-800 shadow-xs hover:border-slate-300 focus:border-blue-500 focus:outline-none focus:ring-4 focus:ring-blue-500/10 transition"
              />
            </div>

            <div className="flex flex-col gap-1">
              <label htmlFor="report-filter-to" className="text-xs font-medium text-fg-secondary">
                Đến ngày (UTC)
              </label>
              <input
                id="report-filter-to"
                type="date"
                value={draftTo}
                onChange={(e) => {
                  setDraftTo(e.target.value);
                  setError(null);
                }}
                className="h-9 rounded-xl border border-slate-200 bg-white px-3 text-xs text-slate-800 shadow-xs hover:border-slate-300 focus:border-blue-500 focus:outline-none focus:ring-4 focus:ring-blue-500/10 transition"
              />
            </div>

            <Button type="submit" variant="primary" loading={busy} className="h-9 text-xs">
              Áp dụng ngày
            </Button>

            <Button
              type="button"
              variant="ghost"
              onClick={() => {
                setDraftFrom(from);
                setDraftTo(to);
                setShowCustom(false);
                setError(null);
              }}
              className="h-9 text-xs"
            >
              Hủy
            </Button>

            <span className="text-[11px] text-fg-muted self-center ml-auto">
              Khoảng ngày tính theo giờ UTC, tối đa 366 ngày.
            </span>
          </form>
        )}

        {error && <p className="text-xs font-medium text-danger">{error}</p>}
      </div>
    </div>
  );
}
