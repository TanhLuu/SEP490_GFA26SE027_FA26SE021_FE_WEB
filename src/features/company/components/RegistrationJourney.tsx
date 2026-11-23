const STEPS = [
  { title: 'Thông tin doanh nghiệp', hint: 'Điền theo giấy đăng ký kinh doanh' },
  { title: 'Giấy tờ xác minh', hint: 'Tải giấy chứng nhận của doanh nghiệp' },
  { title: 'Kiểm tra và gửi', hint: 'Xem lại trước khi gửi xét duyệt' },
];

export function RegistrationJourney({
  active,
  onSelect,
  disabled = false,
  canReview = true,
}: {
  active: number;
  onSelect?: (step: number) => void;
  disabled?: boolean;
  canReview?: boolean;
}) {
  return (
    <ol aria-label="Các bước đăng ký doanh nghiệp" className="grid gap-2 sm:grid-cols-3">
      {STEPS.map((step, index) => (
        <li key={step.title}>
          <button
            type="button"
            disabled={!onSelect || disabled || (index === 2 && !canReview)}
            onClick={() => onSelect?.(index + 1)}
            aria-current={active === index + 1 ? 'step' : undefined}
            aria-label={`Bước ${index + 1}: ${step.title}`}
            className={`flex h-full w-full items-center gap-3 rounded-xl border p-4 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus disabled:cursor-default ${active === index + 1 ? 'border-primary bg-primary-subtle' : 'border-border bg-surface'}`}
          >
            <span
              className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-body font-semibold ${active === index + 1 ? 'bg-primary text-white' : 'bg-subtle text-fg-secondary'}`}
            >
              {index + 1}
            </span>
            <span>
              <span className="block text-body font-semibold text-fg">{step.title}</span>
              <span className="mt-1 hidden text-caption text-fg-secondary sm:block">
                {step.hint}
              </span>
            </span>
          </button>
        </li>
      ))}
    </ol>
  );
}
