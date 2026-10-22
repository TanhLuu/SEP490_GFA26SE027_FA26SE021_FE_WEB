import { formatDateTime } from '@/shared/utils/formatDateTime';

export interface TrendPoint {
  at: string;
  value: number | null;
}

interface HealthTrendChartProps {
  title: string;
  points: TrendPoint[];
  threshold: number;
  format: (value: number) => string;
  thresholdLabel: string;
}

const WIDTH = 600;
const HEIGHT = 160;
const PADDING = 8;

/** Line chart for one metric over time: a dashed threshold line, gaps where no sample exists and
 * segments above the threshold drawn in the danger tone. Colours come from theme tokens via currentColor. */
export function HealthTrendChart({
  title,
  points,
  threshold,
  format,
  thresholdLabel,
}: HealthTrendChartProps) {
  const measured = points.filter(
    (point): point is { at: string; value: number } => point.value !== null,
  );
  const peak = measured.reduce<{ at: string; value: number } | null>(
    (top, point) => (top === null || point.value > top.value ? point : top),
    null,
  );
  const breaches = measured.filter((point) => point.value > threshold).length;
  const max = Math.max(threshold * 1.25, (peak?.value ?? 0) * 1.1);
  const x = (index: number) =>
    PADDING + (points.length > 1 ? (index / (points.length - 1)) * (WIDTH - 2 * PADDING) : 0);
  const y = (value: number) => HEIGHT - PADDING - (value / max) * (HEIGHT - 2 * PADDING);

  const summary =
    peak === null
      ? `${title}: chưa có số liệu trong khoảng này.`
      : `${title}: cao nhất ${format(peak.value)} lúc ${formatDateTime(peak.at)}; ${breaches} mẫu vượt ${thresholdLabel.toLowerCase()}.`;

  return (
    <figure className="space-y-2">
      <figcaption className="flex flex-wrap items-baseline justify-between gap-2">
        <span className="text-body font-semibold text-fg">{title}</span>
        <span
          className={`text-caption ${breaches > 0 ? 'font-semibold text-danger' : 'text-fg-muted'}`}
        >
          {peak === null
            ? 'Chưa có số liệu'
            : breaches > 0
              ? `${breaches} mẫu vượt ngưỡng · cao nhất ${format(peak.value)}`
              : `Trong ngưỡng · cao nhất ${format(peak.value)}`}
        </span>
      </figcaption>
      <svg
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        preserveAspectRatio="none"
        className="h-40 w-full rounded-lg border border-border bg-surface"
        role="img"
        aria-label={summary}
      >
        <line
          x1={PADDING}
          x2={WIDTH - PADDING}
          y1={y(threshold)}
          y2={y(threshold)}
          stroke="currentColor"
          strokeDasharray="6 4"
          strokeWidth={1.5}
          vectorEffect="non-scaling-stroke"
          className="text-danger"
          data-testid="threshold-line"
        />
        {points.map((point, index) => {
          const next = points[index + 1];
          if (point.value === null) return null;
          if (next?.value != null) {
            const above = point.value > threshold || next.value > threshold;
            return (
              <line
                key={index}
                x1={x(index)}
                y1={y(point.value)}
                x2={x(index + 1)}
                y2={y(next.value)}
                stroke="currentColor"
                strokeWidth={2}
                strokeLinecap="round"
                vectorEffect="non-scaling-stroke"
                className={above ? 'text-danger' : 'text-primary'}
                data-segment="true"
                data-above={above ? 'true' : undefined}
              />
            );
          }
          // A sample between two gaps has no segment: draw it as a dot (a zero-length round-capped
          // line stays round when the chart is stretched).
          return points[index - 1]?.value == null ? (
            <line
              key={index}
              x1={x(index)}
              x2={x(index)}
              y1={y(point.value)}
              y2={y(point.value)}
              stroke="currentColor"
              strokeWidth={6}
              strokeLinecap="round"
              vectorEffect="non-scaling-stroke"
              className={point.value > threshold ? 'text-danger' : 'text-primary'}
              data-point="isolated"
            />
          ) : null;
        })}
      </svg>
      <div className="flex justify-between text-caption text-fg-muted">
        <span>{points.length ? formatDateTime(points[0].at) : ''}</span>
        <span className="text-danger">{thresholdLabel}</span>
        <span>{points.length ? formatDateTime(points[points.length - 1].at) : ''}</span>
      </div>
    </figure>
  );
}
