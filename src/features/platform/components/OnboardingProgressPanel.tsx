import type { ReactNode } from 'react';
import { Icon, Panel, StatusBadge } from '@/shared/ui';
import type { OnboardingProgress } from '../model/contracts';
import { ONBOARDING_STAGES, onboardingStep, type OnboardingViewer } from '../model/onboarding';

/** Where an association's setup stands, who acts next and why, in the words of the person reading. */
export function OnboardingProgressPanel({
  progress,
  viewer,
  action,
}: {
  progress: OnboardingProgress;
  viewer: OnboardingViewer;
  /** The way to the task of this step, when the reader has one. */
  action?: ReactNode;
}) {
  const step = onboardingStep(progress);
  return (
    <Panel
      title="Tiến trình khởi tạo"
      actions={<StatusBadge label={step.label} tone={step.tone} />}
    >
      <ol aria-label="Các bước khởi tạo hiệp hội" className="grid gap-2 sm:grid-cols-5 sm:gap-3">
        {ONBOARDING_STAGES.map((stage, index) => {
          const done = index < step.stage;
          const current = index === step.stage;
          return (
            <li
              key={stage}
              aria-current={current ? 'step' : undefined}
              className={`flex items-center gap-2 border-l-4 pl-3 sm:border-t-4 sm:border-l-0 sm:pt-2 sm:pl-0 ${
                done ? 'border-success' : current ? 'border-primary' : 'border-border'
              }`}
            >
              <span
                aria-hidden="true"
                className={`grid size-5 shrink-0 place-items-center rounded-pill text-xs font-semibold ${
                  done
                    ? 'bg-success text-fg-on-action'
                    : current
                      ? 'bg-primary text-fg-on-action'
                      : 'bg-subtle text-fg-secondary'
                }`}
              >
                {done ? <Icon name="check" className="size-3" /> : index + 1}
              </span>
              <span
                className={`text-sm ${current ? 'font-semibold text-fg' : 'text-fg-secondary'}`}
              >
                {stage}
                {done ? <span className="sr-only"> (đã xong)</span> : null}
              </span>
            </li>
          );
        })}
      </ol>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0 flex-1 basis-72 space-y-1 text-body">
          <p className="text-fg-secondary">
            Đang chờ: <span className="font-semibold text-fg">{step.waitingFor}</span>
          </p>
          <p className="text-fg">{step.text[viewer]}</p>
          {progress.reason ? (
            <p className="break-words text-fg">
              <span className="font-semibold">Lý do:</span> {progress.reason}
            </p>
          ) : null}
        </div>
        {action}
      </div>
    </Panel>
  );
}
