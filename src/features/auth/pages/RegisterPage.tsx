import { useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import type { AppError } from '@/core/errors';
import { useSubmitAction } from '@/shared/hooks/useSubmitAction';
import {
  Alert,
  Button,
  buttonClassName,
  PasswordField,
  TEXT_LINK_CLASS,
  TextField,
} from '@/shared/ui';
import { authApi } from '../api/authApi';
import { authPaths } from '../authPaths';
import { AuthCard } from '../components/AuthCard';
import { PasswordRequirements } from '../components/PasswordRequirements';
import { ResendVerificationForm } from '../components/ResendVerificationForm';
import { fieldForErrorCode, getAuthErrorMessage, toAuthError } from '../model/authErrorMessages';
import type { RegisterRequestDto } from '../model/types';
import {
  hasErrors,
  normalizeEmail,
  validateDisplayName,
  validateEmail,
  validateNewPassword,
  validatePasswordConfirmation,
  validatePhone,
  type FieldErrors,
} from '../model/validation';

const PASSWORD_RULES_ID = 'register-password-rules';

type RegisterField = 'displayName' | 'email' | 'phone' | 'password' | 'confirmPassword';

interface RegisterValues {
  displayName: string;
  email: string;
  phone: string;
  password: string;
  confirmPassword: string;
}

const EMPTY_VALUES: RegisterValues = {
  displayName: '',
  email: '',
  phone: '',
  password: '',
  confirmPassword: '',
};

function validate(values: RegisterValues): FieldErrors<RegisterField> {
  return {
    displayName: validateDisplayName(values.displayName),
    email: validateEmail(values.email),
    phone: validatePhone(values.phone),
    password: validateNewPassword(values.password),
    confirmPassword: validatePasswordConfirmation(values.password, values.confirmPassword),
  };
}

/** confirmPassword is a client-only check; IAM rejects unknown JSON members, so it is never sent. */
function toRequest(values: RegisterValues): RegisterRequestDto {
  const phone = values.phone.trim();
  return {
    email: normalizeEmail(values.email),
    password: values.password,
    displayName: values.displayName.trim(),
    phone: phone ? phone : null,
  };
}

export function RegisterPage() {
  const [values, setValues] = useState<RegisterValues>(EMPTY_VALUES);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors<RegisterField>>({});
  const [formError, setFormError] = useState<AppError | null>(null);
  const [registeredEmail, setRegisteredEmail] = useState<string | null>(null);

  const { run, pending } = useSubmitAction((signal, request: RegisterRequestDto) =>
    authApi.register(request, signal),
  );

  function setField(field: keyof RegisterValues, value: string) {
    setValues((current) => ({ ...current, [field]: value }));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const errors = validate(values);
    setFieldErrors(errors);
    if (hasErrors(errors)) return;

    setFormError(null);
    const result = await run(toRequest(values));
    if (result.status === 'success') {
      setRegisteredEmail(result.value.email);
      setValues(EMPTY_VALUES);
      return;
    }
    if (result.status === 'error') {
      const error = toAuthError(result.error);
      const field = fieldForErrorCode(error.code);
      if (field) setFieldErrors({ [field]: getAuthErrorMessage(error) });
      else setFormError(error);
    }
  }

  if (registeredEmail) {
    return (
      <AuthCard title="Kiểm tra email của bạn">
        <div className="flex flex-col gap-4">
          <Alert tone="success" title="Tài khoản đã được tạo">
            BizConnect đã gửi mã xác minh 6 số tới <strong>{registeredEmail}</strong>. Nhập mã để
            kích hoạt tài khoản trước khi đăng nhập.
          </Alert>
          <Link
            to={authPaths.verifyEmail}
            state={{ email: registeredEmail }}
            className={buttonClassName('primary')}
          >
            Nhập mã xác minh
          </Link>
          <ResendVerificationForm initialEmail={registeredEmail} editable={false} />
          <Link
            to={authPaths.login}
            state={{ email: registeredEmail, notice: 'registered' }}
            className={TEXT_LINK_CLASS}
          >
            Đến trang đăng nhập
          </Link>
        </div>
      </AuthCard>
    );
  }

  return (
    <AuthCard
      title="Tạo tài khoản"
      description="Tạo tài khoản doanh nghiệp, xác thực email và nộp hồ sơ để quản trị nền tảng xét duyệt. Sau khi được duyệt, bạn tự chọn hiệp hội để xin gia nhập. Đăng ký tài khoản chưa tạo tư cách hội viên."
      footer={
        <>
          Đã có tài khoản?{' '}
          <Link to={authPaths.login} className={TEXT_LINK_CLASS}>
            Đăng nhập
          </Link>
        </>
      }
    >
      <form noValidate onSubmit={handleSubmit} className="flex flex-col gap-2.5 sm:gap-3">
        {formError ? (
          <Alert tone="danger" title="Không thể đăng ký">
            {getAuthErrorMessage(formError)}
          </Alert>
        ) : null}
        {/* Two columns from `sm` keep the form compact and fit within 1 screen */}
        <div className="grid gap-2.5 sm:grid-cols-2">
          <TextField
            label="Họ và tên"
            name="displayName"
            autoComplete="name"
            autoFocus
            required
            maxLength={150}
            value={values.displayName}
            onChange={(event) => setField('displayName', event.target.value)}
            error={fieldErrors.displayName}
          />
          <TextField
            label="Số điện thoại"
            type="tel"
            name="phone"
            autoComplete="tel"
            inputMode="tel"
            maxLength={10}
            placeholder="Không bắt buộc"
            value={values.phone}
            onChange={(event) => setField('phone', event.target.value)}
            error={fieldErrors.phone}
          />
          <TextField
            className="sm:col-span-2"
            label="Email"
            type="email"
            name="email"
            autoComplete="email"
            inputMode="email"
            required
            value={values.email}
            onChange={(event) => setField('email', event.target.value)}
            error={fieldErrors.email}
          />
          <PasswordField
            label="Mật khẩu"
            name="password"
            autoComplete="new-password"
            required
            maxLength={128}
            value={values.password}
            onChange={(event) => setField('password', event.target.value)}
            error={fieldErrors.password}
            aria-describedby={PASSWORD_RULES_ID}
          />
          <PasswordField
            label="Nhập lại mật khẩu"
            name="confirmPassword"
            autoComplete="new-password"
            required
            maxLength={128}
            value={values.confirmPassword}
            onChange={(event) => setField('confirmPassword', event.target.value)}
            error={fieldErrors.confirmPassword}
          />
          <div className="sm:col-span-2 -mt-0.5">
            <PasswordRequirements id={PASSWORD_RULES_ID} password={values.password} />
          </div>
        </div>
        <Button type="submit" loading={pending} fullWidth className="mt-1">
          {pending ? 'Đang tạo tài khoản…' : 'Tạo tài khoản'}
        </Button>
      </form>
    </AuthCard>
  );
}
