import { Icon } from '@/shared/ui';
import { evaluatePasswordRules } from '../model/validation';

export interface PasswordRequirementsProps {
  password: string;
  /** Referenced by the password input's aria-describedby. */
  id?: string;
}

/**
 * Live IAM password-policy checklist as compact chips. Text stays in body color (AA contrast); a met
 * rule is marked by the check icon, the tinted chip and the screen-reader suffix, not color alone.
 */
export function PasswordRequirements({ password, id }: PasswordRequirementsProps) {
  return (
    <ul id={id} aria-label="Yêu cầu mật khẩu" className="flex flex-wrap gap-1.5">
      {evaluatePasswordRules(password).map((rule) => (
        <li
          key={rule.id}
          className={[
            'inline-flex items-center gap-1 rounded-pill border px-2 py-0.5 text-caption transition-colors',
            rule.met
              ? 'border-success bg-surface text-fg'
              : 'border-border bg-subtle text-fg-secondary',
          ].join(' ')}
        >
          {rule.met ? (
            <Icon name="check" className="h-3.5 w-3.5 text-success" />
          ) : (
            <span aria-hidden="true" className="h-1 w-1 rounded-pill bg-fg-muted" />
          )}
          <span>{rule.label}</span>
          <span className="sr-only">{rule.met ? '(đã đạt)' : '(chưa đạt)'}</span>
        </li>
      ))}
    </ul>
  );
}
