import { evaluatePasswordRules } from '../model/validation';

export interface PasswordRequirementsProps {
  password: string;
}

/** Live checklist of the IAM password policy. Status is shown with text, not color alone. */
export function PasswordRequirements({ password }: PasswordRequirementsProps) {
  return (
    <ul className="mt-1 grid gap-1 sm:grid-cols-2">
      {evaluatePasswordRules(password).map((rule) => (
        <li
          key={rule.id}
          className={`flex items-center gap-1.5 text-caption ${rule.met ? 'text-success' : 'text-fg-muted'}`}
        >
          <span aria-hidden="true">{rule.met ? '✓' : '•'}</span>
          <span>{rule.label}</span>
          <span className="sr-only">{rule.met ? '(đã đạt)' : '(chưa đạt)'}</span>
        </li>
      ))}
    </ul>
  );
}
