import { Icon } from '@/shared/ui';
import { FAQ_ITEMS, LANDING_SECTIONS } from '../model/landingContent';
import { SectionHeading } from './SectionHeading';

/**
 * FAQ section addressing common questions about multi-tenancy, IAM roles, and AI capabilities.
 * Accessible native disclosure pattern using <details> and <summary>.
 */
export function FaqSection() {
  const headingId = `${LANDING_SECTIONS.faq}-title`;
  return (
    <section
      id={LANDING_SECTIONS.faq}
      aria-labelledby={headingId}
      className="scroll-mt-20 border-t border-border bg-subtle/30 px-4 py-20 md:px-6 md:py-24 lg:px-8"
    >
      <div className="mx-auto w-full max-w-4xl">
        <SectionHeading
          id={headingId}
          eyebrow="Giải đáp thắc mắc"
          title="Câu hỏi thường gặp"
          description="Những thông tin chi tiết về cơ chế vận hành, tính bảo mật dữ liệu và lộ trình ứng dụng BizConnect."
        />
        <div className="mt-12 flex flex-col gap-4">
          {FAQ_ITEMS.map((item, index) => (
            <details
              key={item.question}
              open={index === 0}
              className="group rounded-xl border border-border bg-surface p-5 shadow-card transition-all open:border-primary/40 open:shadow-overlay"
            >
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-body font-semibold text-fg hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus">
                <span>{item.question}</span>
                <span className="shrink-0 text-fg-muted transition-transform duration-200 group-open:rotate-180 group-hover:text-primary">
                  <Icon name="chevron" className="h-5 w-5" />
                </span>
              </summary>
              <div className="mt-3.5 border-t border-border pt-3.5 text-body text-fg-secondary leading-relaxed">
                <p>{item.answer}</p>
              </div>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
