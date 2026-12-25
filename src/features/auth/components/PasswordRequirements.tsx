import { Icon } from '@/shared/ui';
import { evaluatePasswordRules } from '../model/validation';

export interface PasswordRequirementsProps {
  password: string;
  /** Referenced by the password input's aria-describedby. */
  id?: string;
}

/** The IAM password rules, ticked while the user types. */
export function PasswordRequirements({ password, id }: PasswordRequirementsProps) {
  return (
    <ul id={id} aria-label="Yêu cầu mật khẩu" className="flex flex-wrap gap-1.5">
      {evaluatePasswordRules(password).map((rule) => (
        <li
          key={rule.id}
          className={[
            'inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-caption transition-colors',
            rule.met
              ? 'border-success bg-surface text-fg'
              : 'border-border bg-subtle text-fg-secondary',
          ].join(' ')}
        >
          {rule.met ? (
            <Icon name="check" className="h-3 w-3 text-success" />
          ) : (
            <span aria-hidden="true" className="h-1.5 w-1.5 rounded-pill bg-fg-muted" />
          )}
          <span>{rule.label}</span>
          <span className="sr-only">{rule.met ? '(đã đạt)' : '(chưa đạt)'}</span>
        </li>
      ))}
    </ul>
  );
}
