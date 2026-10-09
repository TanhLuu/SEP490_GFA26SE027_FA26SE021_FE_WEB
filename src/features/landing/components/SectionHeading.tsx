export interface SectionHeadingProps {
  id: string;
  eyebrow?: string;
  title: string;
  description?: string;
}

/**
 * Tiêu đề khối phong cách Executive Association:
 * Elegant deep slate blue typography, minimal champagne gold accents.
 */
export function SectionHeading({ id, eyebrow, title, description }: SectionHeadingProps) {
  return (
    <div className="mx-auto max-w-2xl text-center">
      {eyebrow && (
        <span className="mb-4 inline-flex items-center gap-2 font-sans text-[11px] font-semibold uppercase tracking-[0.25em] text-[#1A56DB]">
          <span className="h-1 w-1 bg-[#1A56DB]" aria-hidden="true" />
          {eyebrow}
        </span>
      )}
      <h2
        id={id}
        className="font-serif text-3xl font-normal tracking-tight text-[#0F1D30] sm:text-4xl lg:text-[2.75rem] lg:leading-[1.2]"
      >
        {title}
      </h2>
      {description && (
        <p className="mx-auto mt-5 max-w-xl font-sans text-sm font-light leading-[1.8] text-[#3E526A] sm:text-base">
          {description}
        </p>
      )}
    </div>
  );
}
