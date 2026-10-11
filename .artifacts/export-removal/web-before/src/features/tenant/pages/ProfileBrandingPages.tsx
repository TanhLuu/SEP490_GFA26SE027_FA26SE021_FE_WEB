import { useRefreshTenantColors } from '../model/tenantColorContext';
import { tenantColorStyle } from '../model/tenantColors';
import { useTenantPermission } from '../model/useTenantPermission';
import { useCallback, useState, type FormEvent } from 'react';
import {
  ActionFeedbackAlert,
  platformApi,
  useResourceAction,
  type TenantBranding,
  type TenantProfile,
} from '@/features/platform';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import {
  Alert,
  Button,
  LoadingBlock,
  PageHeader,
  Panel,
  TextAreaField,
  TextField,
} from '@/shared/ui';
import { formatDateTime } from '@/shared/utils/formatDateTime';
import { WithTenant, WorkspaceError } from '../components/WorkspaceStates';
import { WORKSPACE_ERRORS } from '../model/tenantScope';

const optional = (value: string) => (value.trim() ? value.trim() : null);

type ProfileValues = Record<
  | 'displayName'
  | 'shortName'
  | 'description'
  | 'websiteUrl'
  | 'contactEmail'
  | 'contactPhone'
  | 'addressText',
  string
>;

function toValues(profile: TenantProfile): ProfileValues {
  return {
    displayName: profile.displayName,
    shortName: profile.shortName ?? '',
    description: profile.description ?? '',
    websiteUrl: profile.websiteUrl ?? '',
    contactEmail: profile.contactEmail ?? '',
    contactPhone: profile.contactPhone ?? '',
    addressText: profile.addressText ?? '',
  };
}

function validateProfile(values: ProfileValues) {
  return {
    displayName: !values.displayName.trim()
      ? 'Vui lòng nhập tên hiển thị.'
      : values.displayName.trim().length > 255
        ? 'Tên hiển thị tối đa 255 ký tự.'
        : undefined,
    shortName: values.shortName.trim().length > 100 ? 'Tên viết tắt tối đa 100 ký tự.' : undefined,
    websiteUrl: values.websiteUrl.trim().length > 500 ? 'Website tối đa 500 ký tự.' : undefined,
    contactEmail:
      values.contactEmail.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.contactEmail.trim())
        ? 'Email không hợp lệ.'
        : values.contactEmail.trim().length > 320
          ? 'Email tối đa 320 ký tự.'
          : undefined,
    contactPhone:
      values.contactPhone.trim().length > 30 ? 'Số điện thoại tối đa 30 ký tự.' : undefined,
  };
}

function ProfileForm({ tenantId }: { tenantId: string }) {
  const canEdit = useTenantPermission('TENANT_PROFILE_UPDATE');
  const loader = useCallback(
    (signal: AbortSignal) => platformApi.tenantProfile(tenantId, signal),
    [tenantId],
  );
  const profile = useAsyncResource(loader);
  const action = useResourceAction(profile.reload);
  const [values, setValues] = useState<ProfileValues | null>(null);
  const [errors, setErrors] = useState<Partial<Record<keyof ProfileValues, string>>>({});

  if (profile.status === 'error' && !profile.data) {
    return <WorkspaceError error={profile.error} onRetry={profile.reload} />;
  }
  if (!profile.data) return <LoadingBlock />;

  const current = values ?? toValues(profile.data);
  const set = (field: keyof ProfileValues, value: string) =>
    setValues({ ...current, [field]: value });

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canEdit) return;
    const next = validateProfile(current);
    setErrors(next);
    if (Object.values(next).some(Boolean)) return;
    await action.execute(
      (signal) =>
        platformApi.updateTenantProfile(
          tenantId,
          {
            displayName: current.displayName.trim(),
            shortName: optional(current.shortName),
            description: optional(current.description),
            websiteUrl: optional(current.websiteUrl),
            contactEmail: optional(current.contactEmail),
            contactPhone: optional(current.contactPhone),
            addressText: optional(current.addressText),
          },
          signal,
        ),
      {
        success: 'Đã lưu hồ sơ hiệp hội.',
        onSuccess: (value) => {
          profile.setData(() => value);
          setValues(null);
        },
        reloadOnSuccess: false,
        errors: WORKSPACE_ERRORS,
      },
    );
  }

  return (
    <form noValidate onSubmit={handleSubmit} className="flex flex-col gap-5">
      <ActionFeedbackAlert feedback={action.feedback} />
      <fieldset disabled={!canEdit || action.pending} className="flex flex-col gap-5">
        <div className="grid gap-4 md:grid-cols-2">
          <TextField
            label="Tên hiển thị"
            name="displayName"
            required
            maxLength={255}
            value={current.displayName}
            onChange={(event) => set('displayName', event.target.value)}
            error={errors.displayName}
          />
          <TextField
            label="Tên viết tắt"
            name="shortName"
            maxLength={100}
            value={current.shortName}
            onChange={(event) => set('shortName', event.target.value)}
            error={errors.shortName}
          />
          <TextField
            label="Website"
            name="websiteUrl"
            type="url"
            maxLength={500}
            value={current.websiteUrl}
            onChange={(event) => set('websiteUrl', event.target.value)}
            error={errors.websiteUrl}
          />
          <TextField
            label="Email liên hệ"
            name="contactEmail"
            type="email"
            maxLength={320}
            value={current.contactEmail}
            onChange={(event) => set('contactEmail', event.target.value)}
            error={errors.contactEmail}
          />
          <TextField
            label="Số điện thoại"
            name="contactPhone"
            type="tel"
            maxLength={30}
            value={current.contactPhone}
            onChange={(event) => set('contactPhone', event.target.value)}
            error={errors.contactPhone}
          />
        </div>
        <TextAreaField
          label="Giới thiệu"
          name="description"
          rows={4}
          value={current.description}
          onChange={(event) => set('description', event.target.value)}
        />
        <TextAreaField
          label="Địa chỉ"
          name="addressText"
          rows={2}
          value={current.addressText}
          onChange={(event) => set('addressText', event.target.value)}
        />
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-caption text-fg-muted">
            Cập nhật lần cuối: {formatDateTime(profile.data.updatedAt)}
          </p>
          {canEdit ? (
            <Button type="submit" loading={action.pending}>
              Lưu hồ sơ
            </Button>
          ) : null}
        </div>
      </fieldset>
    </form>
  );
}

/** `/association/profile`. */
export function TenantProfilePage() {
  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-6">
      <PageHeader
        title="Hồ sơ hiệp hội"
        description="Thông tin giới thiệu và liên hệ của hiệp hội."
      />
      <Panel>
        <WithTenant>{(tenantId) => <ProfileForm tenantId={tenantId} />}</WithTenant>
      </Panel>
    </div>
  );
}

const COLOR = /^#[0-9a-fA-F]{6}$/;

type BrandingValues = Record<
  'logoObjectKey' | 'faviconObjectKey' | 'primaryColor' | 'secondaryColor',
  string
>;

function toBranding(branding: TenantBranding): BrandingValues {
  return {
    logoObjectKey: branding.logoObjectKey ?? '',
    faviconObjectKey: branding.faviconObjectKey ?? '',
    primaryColor: branding.primaryColor ?? '',
    secondaryColor: branding.secondaryColor ?? '',
  };
}

function ColorField({
  label,
  name,
  value,
  error,
  onChange,
}: {
  label: string;
  name: string;
  value: string;
  error?: string;
  onChange: (value: string) => void;
}) {
  return (
    <div className="flex items-end gap-3">
      <div className="min-w-0 flex-1">
        <TextField
          label={label}
          name={name}
          maxLength={20}
          placeholder="#2563EB"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          error={error}
        />
      </div>
      <input
        type="color"
        aria-label={`Chọn ${label.toLowerCase()}`}
        value={COLOR.test(value) ? value : '#ffffff'}
        onChange={(event) => onChange(event.target.value.toUpperCase())}
        className="mb-0.5 h-11 w-12 shrink-0 cursor-pointer rounded-sm border border-border-strong bg-surface"
      />
    </div>
  );
}

function BrandingForm({ tenantId }: { tenantId: string }) {
  const canEdit = useTenantPermission('TENANT_BRANDING_UPDATE');
  const refreshColors = useRefreshTenantColors();
  const loader = useCallback(
    (signal: AbortSignal) => platformApi.tenantBranding(tenantId, signal),
    [tenantId],
  );
  const branding = useAsyncResource(loader);
  const action = useResourceAction(branding.reload);
  const [values, setValues] = useState<BrandingValues | null>(null);
  const [errors, setErrors] = useState<Partial<Record<keyof BrandingValues, string>>>({});

  if (branding.status === 'error' && !branding.data) {
    return <WorkspaceError error={branding.error} onRetry={branding.reload} />;
  }
  if (!branding.data) return <LoadingBlock />;

  const current = values ?? toBranding(branding.data);
  const set = (field: keyof BrandingValues, value: string) =>
    setValues({ ...current, [field]: value });

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canEdit) return;
    const color = (value: string) =>
      value.trim() && !COLOR.test(value.trim()) ? 'Nhập mã màu dạng #RRGGBB.' : undefined;
    const next = {
      primaryColor: color(current.primaryColor),
      secondaryColor: color(current.secondaryColor),
    };
    setErrors(next);
    if (Object.values(next).some(Boolean)) return;
    await action.execute(
      (signal) =>
        platformApi.updateTenantBranding(
          tenantId,
          {
            logoObjectKey: optional(current.logoObjectKey),
            faviconObjectKey: optional(current.faviconObjectKey),
            primaryColor: optional(current.primaryColor),
            secondaryColor: optional(current.secondaryColor),
          },
          signal,
        ),
      {
        success: 'Đã lưu nhận diện thương hiệu.',
        errors: WORKSPACE_ERRORS,
        onSuccess: (value) => {
          branding.setData(() => value);
          refreshColors?.();
          setValues(null);
        },
        reloadOnSuccess: false,
      },
    );
  }

  return (
    <form noValidate onSubmit={handleSubmit} className="flex flex-col gap-5">
      <ActionFeedbackAlert feedback={action.feedback} />
      <fieldset disabled={!canEdit || action.pending} className="flex flex-col gap-5">
        <div className="grid gap-4 md:grid-cols-2">
          <ColorField
            label="Màu chủ đạo"
            name="primaryColor"
            value={current.primaryColor}
            error={errors.primaryColor}
            onChange={(value) => set('primaryColor', value)}
          />
          <ColorField
            label="Màu phụ"
            name="secondaryColor"
            value={current.secondaryColor}
            error={errors.secondaryColor}
            onChange={(value) => set('secondaryColor', value)}
          />
        </div>
        <Alert tone="info">
          BizConnect chưa hỗ trợ tải ảnh logo/biểu tượng lên. Các trường dưới đây chỉ lưu mã tham
          chiếu tệp do kho lưu trữ cấp; hệ thống không kiểm tra hay hiển thị ảnh từ mã này.
        </Alert>
        <div className="grid gap-4 md:grid-cols-2">
          <TextField
            label="Mã tham chiếu logo"
            name="logoObjectKey"
            maxLength={500}
            value={current.logoObjectKey}
            onChange={(event) => set('logoObjectKey', event.target.value)}
          />
          <TextField
            label="Mã tham chiếu biểu tượng (favicon)"
            name="faviconObjectKey"
            maxLength={500}
            value={current.faviconObjectKey}
            onChange={(event) => set('faviconObjectKey', event.target.value)}
          />
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-caption text-fg-muted">
            Cập nhật lần cuối: {formatDateTime(branding.data.updatedAt)}
          </p>
          {canEdit ? (
            <Button type="submit" loading={action.pending}>
              Lưu nhận diện
            </Button>
          ) : null}
        </div>
      </fieldset>
    </form>
  );
}

/** `/association/branding`. */
export function TenantBrandingPage() {
  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-6">
      <PageHeader
        title="Nhận diện thương hiệu"
        description="Màu sắc và tham chiếu logo của hiệp hội."
      />
      <Panel>
        <WithTenant>{(tenantId) => <BrandingForm tenantId={tenantId} />}</WithTenant>
      </Panel>
    </div>
  );
}
