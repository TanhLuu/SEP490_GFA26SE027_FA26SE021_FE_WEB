export interface SectionHeadingProps {
  id: string;
  eyebrow?: string;
  title: string;
  description?: string;
}

/**
 * Standardized Section Heading with square corners and #1A56D8 branding
 */
export function SectionHeading({ id, eyebrow, title, description }: SectionHeadingProps) {
  return (
    <div className="mx-auto max-w-2xl text-center font-sans">
      {eyebrow && (
        <span className="mb-4 inline-flex items-center gap-2 rounded-none border border-[#1A56D8]/30 bg-[#1A56D8]/10 px-3.5 py-1 text-[11px] font-semibold uppercase tracking-wider text-[#1A56D8] dark:text-[#60A5FA]">
          <span className="h-1.5 w-1.5 rounded-none bg-current" aria-hidden="true" />
          {eyebrow}
        </span>
      )}
      <h2
        id={id}
        className="text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-4xl lg:text-[2.75rem] lg:leading-[1.2]"
      >
        {title}
      </h2>
      {description && (
        <p className="mx-auto mt-4 max-w-xl text-sm font-normal leading-relaxed text-slate-600 dark:text-slate-300 sm:text-base">
          {description}
        </p>
      )}
    </div>
  );
}
