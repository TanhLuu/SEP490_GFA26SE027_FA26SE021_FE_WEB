import { useState, type ReactNode } from 'react';

export interface ExpandableTextProps {
  /** The full text content to display. */
  text: string;
  /** Character threshold before truncating. Defaults to 120. */
  maxLength?: number;
  /** Optional custom class name. */
  className?: string;
}

/**
 * Renders text with an interactive "Xem thêm / Thu gọn" toggle
 * when the character count exceeds maxLength.
 */
export function ExpandableText({ text, maxLength = 120, className = '' }: ExpandableTextProps) {
  const [expanded, setExpanded] = useState(false);

  if (!text || text.length <= maxLength) {
    return <span className={className}>{text}</span>;
  }

  return (
    <span className={className}>
      {expanded ? text : `${text.slice(0, maxLength).trim()}...`}
      <button
        type="button"
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setExpanded((prev) => !prev);
        }}
        className="ml-1.5 inline-flex items-center gap-0.5 text-xs font-semibold text-primary hover:underline focus:outline-none cursor-pointer select-none"
        aria-label={expanded ? 'Thu gọn nội dung' : 'Xem thêm nội dung'}
      >
        <span>{expanded ? 'Thu gọn' : 'Xem thêm'}</span>
        <span className="text-[10px] leading-none">{expanded ? '▲' : '▼'}</span>
      </button>
    </span>
  );
}

/**
 * Renders arbitrary ReactNode or string, applying ExpandableText if it's a long string.
 */
export function SmartText({ value, maxLength = 120 }: { value: ReactNode; maxLength?: number }) {
  if (typeof value === 'string' && value.length > maxLength) {
    return <ExpandableText text={value} maxLength={maxLength} />;
  }
  return <>{value}</>;
}

