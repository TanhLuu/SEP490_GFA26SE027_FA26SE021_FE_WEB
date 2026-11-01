import { Icon } from '@/shared/ui';
import { evaluatePasswordRules } from '../model/validation';

export interface PasswordRequirementsProps {
  password: string;
  /** Referenced by the password input's aria-describedby. */
  id?: string;
}

/**
 * Danh sách tiêu chí mật khẩu IAM theo phong cách Executive Association.
 */
export function PasswordRequirements({ password, id }: PasswordRequirementsProps) {
  return (
    <ul id={id} aria-label="Yêu cầu mật khẩu" className="ivory-password-rules flex flex-wrap gap-1">
      {evaluatePasswordRules(password).map((rule) => (
        <li
          key={rule.id}
          data-met={rule.met}
          className={[
            'inline-flex items-center gap-1 rounded-none border px-2 py-0.5 text-[10px] font-sans transition-colors',
            rule.met
              ? 'border-success bg-[#FFFFFF] text-[#0F1D30]'
              : 'border-[#E2E7ED] bg-[#F1F4F8] text-[#3E526A]',
          ].join(' ')}
        >
          {rule.met ? (
            <Icon name="check" className="h-2.5 w-2.5 text-success" />
          ) : (
            <span aria-hidden="true" className="h-1 w-1 rounded-none bg-[#8E9FAA]" />
          )}
          <span>{rule.label}</span>
          <span className="sr-only">{rule.met ? '(đã đạt)' : '(chưa đạt)'}</span>
        </li>
      ))}
    </ul>
  );
}
