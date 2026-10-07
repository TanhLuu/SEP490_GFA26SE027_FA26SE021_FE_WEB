import { useCallback, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router';
import {
  billingPeriodLabel,
  platformApi,
  platformErrorMessage,
  type AssociationRegistration,
  type PlatformPlanListItem,
} from '@/features/platform';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import { useSubmitAction } from '@/shared/hooks/useSubmitAction';
import {
  Alert,
  Button,
  buttonClassName,
  ErrorBlock,
  LoadingBlock,
  PageHeader,
  Panel,
  SelectField,
  TextAreaField,
  TextField,
} from '@/shared/ui';
import { formatMoney } from '@/shared/utils/formatMoney';
import {
  applicantActions,
  EMPTY_REGISTRATION_FORM,
  formFromRegistration,
  REGISTRATION_LIMITS,
  toRegistrationFields,
  validateRegistration,
  type RegistrationFormField,
  type RegistrationFormValues,
} from '../model/registrationForm';
import { onboardingPaths } from '../onboardingPaths';

type FieldErrors = Partial<Record<RegistrationFormField, string>>;

function planOptions(plans: readonly PlatformPlanListItem[]) {
  return plans.flatMap((plan) =>
    plan.versions.map((version) => ({
      value: version.planVersionId,
      label: `${plan.name} · phiên bản ${version.versionNo} · ${formatMoney(version.priceAmount, version.currency) ?? ''} / ${billingPeriodLabel(version.billingPeriod).toLowerCase()}`,
    })),
  );
}

interface RegistrationFormProps {
  initial: RegistrationFormValues;
  existing: AssociationRegistration | null;
  plans: readonly PlatformPlanListItem[];
}

function RegistrationForm({ initial, existing, plans }: RegistrationFormProps) {
  const navigate = useNavigate();
  const [values, setValues] = useState(initial);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const save = useSubmitAction((signal, fields: ReturnType<typeof toRegistrationFields>) =>
    existing
      ? platformApi.updateRegistration(existing.associationRegistrationId, fields, signal)
      : platformApi.createRegistration(fields, signal),
  );

  const options = planOptions(plans);
  // A previously chosen version that is no longer selectable stays visible so it is not lost silently.
  const current = existing?.requestedPlanVersion;
  if (current && !options.some((option) => option.value === current.planVersionId)) {
    options.unshift({
      value: current.planVersionId,
      label: `${current.planName} · phiên bản ${current.versionNo} (đã chọn trước đó)`,
    });
  }

  function update(field: RegistrationFormField, value: string) {
    setValues((previous) => ({ ...previous, [field]: value }));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const nextErrors = validateRegistration(values);
    setErrors(nextErrors);
    if (Object.values(nextErrors).some(Boolean)) return;
    setFormError(null);
    const result = await save.run(toRegistrationFields(values));
    if (result.status === 'success') {
      await navigate(onboardingPaths.registration(result.value.associationRegistrationId), {
        replace: true,
        state: { notice: existing ? 'saved' : 'created' },
      });
    } else if (result.status === 'error') {
      setFormError(
        platformErrorMessage(result.error, {
          conflict:
            'Không thể lưu: gói đã chọn không còn hiệu lực hoặc hồ sơ không còn ở trạng thái được chỉnh sửa. Vui lòng kiểm tra lại.',
          notFound: 'Không tìm thấy hồ sơ hoặc phiên bản gói đã chọn.',
          forbidden:
            'Tài khoản chưa đủ điều kiện đăng ký (cần tài khoản đang hoạt động và đã xác thực email).',
        }),
      );
    }
  }

  return (
    <form noValidate onSubmit={handleSubmit} className="flex flex-col gap-6">
      {formError ? <Alert tone="danger">{formError}</Alert> : null}
      <Panel title="Thông tin hiệp hội">
        <div className="grid gap-4 md:grid-cols-2">
          <TextField
            label="Tên pháp lý của hiệp hội"
            name="legalName"
            required
            maxLength={REGISTRATION_LIMITS.legalName}
            value={values.legalName}
            onChange={(event) => update('legalName', event.target.value)}
            error={errors.legalName}
          />
          <TextField
            label="Tên viết tắt"
            name="shortName"
            maxLength={REGISTRATION_LIMITS.shortName}
            value={values.shortName}
            onChange={(event) => update('shortName', event.target.value)}
            error={errors.shortName}
          />
          <TextField
            label="Email liên hệ"
            name="contactEmail"
            type="email"
            autoComplete="email"
            required
            maxLength={REGISTRATION_LIMITS.contactEmail}
            value={values.contactEmail}
            onChange={(event) => update('contactEmail', event.target.value)}
            error={errors.contactEmail}
          />
          <TextField
            label="Số điện thoại liên hệ"
            name="contactPhone"
            type="tel"
            autoComplete="tel"
            maxLength={REGISTRATION_LIMITS.contactPhone}
            value={values.contactPhone}
            onChange={(event) => update('contactPhone', event.target.value)}
            error={errors.contactPhone}
          />
        </div>
        <TextAreaField
          label="Địa chỉ"
          name="addressText"
          rows={3}
          value={values.addressText}
          onChange={(event) => update('addressText', event.target.value)}
        />
      </Panel>
      <Panel
        title="Người đại diện"
        description="Người chịu trách nhiệm về hồ sơ đăng ký của hiệp hội."
      >
        <div className="grid gap-4 md:grid-cols-2">
          <TextField
            label="Họ tên người đại diện"
            name="representativeName"
            required
            maxLength={REGISTRATION_LIMITS.representativeName}
            value={values.representativeName}
            onChange={(event) => update('representativeName', event.target.value)}
            error={errors.representativeName}
          />
          <TextField
            label="Email người đại diện"
            name="representativeEmail"
            type="email"
            required
            maxLength={REGISTRATION_LIMITS.representativeEmail}
            value={values.representativeEmail}
            onChange={(event) => update('representativeEmail', event.target.value)}
            error={errors.representativeEmail}
          />
        </div>
      </Panel>
      <Panel
        title="Gói dịch vụ"
        description="Bắt buộc chọn trước khi gửi xét duyệt. Bạn có thể lưu nháp khi chưa chọn."
      >
        {options.length === 0 ? (
          <Alert tone="info">
            Hiện chưa có gói dịch vụ đang hiệu lực. Bạn vẫn có thể lưu hồ sơ nháp.
          </Alert>
        ) : (
          <SelectField
            label="Phiên bản gói"
            name="requestedPlanVersionId"
            placeholder="Chưa chọn"
            options={options}
            value={values.requestedPlanVersionId}
            onChange={(event) => update('requestedPlanVersionId', event.target.value)}
            hint={
              <Link to={onboardingPaths.plans} className="text-primary hover:underline">
                So sánh các gói dịch vụ
              </Link>
            }
          />
        )}
      </Panel>
      <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
        <Link
          to={
            existing
              ? onboardingPaths.registration(existing.associationRegistrationId)
              : onboardingPaths.registrations
          }
          className={buttonClassName('outline')}
        >
          Hủy
        </Link>
        <Button type="submit" loading={save.pending}>
          {existing ? 'Lưu thay đổi' : 'Lưu hồ sơ nháp'}
        </Button>
      </div>
    </form>
  );
}

/** `/association-registration/new` and `/association-registration/:registrationId/edit`. */
export function RegistrationFormPage() {
  const { registrationId } = useParams();
  const [searchParams] = useSearchParams();
  const plans = useAsyncResource(platformApi.listPlans);
  const loadExisting = useCallback(
    (signal: AbortSignal) =>
      registrationId
        ? platformApi.getMyRegistration(registrationId, signal)
        : Promise.resolve(null),
    [registrationId],
  );
  const existing = useAsyncResource(loadExisting);

  const title = registrationId ? 'Chỉnh sửa hồ sơ đăng ký' : 'Tạo hồ sơ đăng ký hiệp hội';
  const breadcrumbs = [
    { label: 'Đăng ký hiệp hội', to: onboardingPaths.registrations },
    { label: registrationId ? 'Chỉnh sửa' : 'Hồ sơ mới' },
  ];

  const loadError = existing.status === 'error' ? existing.error : null;
  let body;
  if (loadError) {
    body = (
      <Panel flush>
        <ErrorBlock
          error={loadError}
          message={platformErrorMessage(loadError, { notFound: 'Không tìm thấy hồ sơ.' })}
          onRetry={existing.reload}
        />
      </Panel>
    );
  } else if (existing.status === 'loading' || plans.status === 'loading') {
    body = (
      <Panel flush>
        <LoadingBlock />
      </Panel>
    );
  } else if (existing.data && !applicantActions(existing.data.status).canEdit) {
    body = (
      <Alert
        tone="warning"
        title="Hồ sơ không thể chỉnh sửa ở trạng thái hiện tại"
        action={
          <Link
            to={onboardingPaths.registration(existing.data.associationRegistrationId)}
            className={buttonClassName('outline')}
          >
            Xem hồ sơ
          </Link>
        }
      >
        Chỉ hồ sơ nháp hoặc hồ sơ đang được yêu cầu bổ sung mới có thể chỉnh sửa.
      </Alert>
    );
  } else {
    const requested = searchParams.get('planVersionId') ?? '';
    const initial = existing.data
      ? formFromRegistration(existing.data)
      : { ...EMPTY_REGISTRATION_FORM, requestedPlanVersionId: requested };
    body = (
      <>
        {plans.status === 'error' ? (
          <Alert tone="warning">
            Không tải được danh sách gói dịch vụ. Bạn vẫn có thể lưu hồ sơ và chọn gói sau.
          </Alert>
        ) : null}
        <RegistrationForm
          key={existing.data?.associationRegistrationId ?? 'new'}
          initial={initial}
          existing={existing.data}
          plans={plans.data ?? []}
        />
      </>
    );
  }

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-6">
      <PageHeader title={title} breadcrumbs={breadcrumbs} />
      {body}
    </div>
  );
}
