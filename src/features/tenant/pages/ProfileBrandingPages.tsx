import { useRefreshTenantColors } from '../model/tenantColorContext';
import { useTenantDisplayName, useTenantHomeHref } from '../model/tenantHome';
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
  Button,
  Icon,
  LoadingBlock,
  PageHeader,
  Panel,
  TextAreaField,
  TextField,
} from '@/shared/ui';
import { formatDateTime } from '@/shared/utils/formatDateTime';
import { LandingSettingsPanel } from '../components/LandingSettingsPanel';
import { WithTenant, WorkspaceError } from '../components/WorkspaceStates';
import { WORKSPACE_ERRORS } from '../model/tenantScope';
import { portalUrls } from '@/core/tenantSite';

const optional = (value: string) => (value.trim() ? value.trim() : null);

/** The association's page on BizConnect (`<subdomain>.<base domain>`); Super Admin assigns the subdomain. */
function PortalAddress({ subdomain }: { subdomain: string | null }) {
  const url = subdomain ? portalUrls(subdomain)[0] : undefined;
  return (
    <div className="rounded-lg border border-border bg-subtle/30 p-4">
      <p className="text-caption font-semibold tracking-wide text-fg-muted uppercase">
        Trang giới thiệu trên BizConnect
      </p>
      {subdomain ? (
        url ? (
          <a
            href={url}
            target="_blank"
            rel="noreferrer"
            className="font-medium text-primary underline break-all"
          >
            {url.replace(/^https?:\/\//, '')}
          </a>
        ) : (
          <p className="font-medium text-fg">{subdomain}</p>
        )
      ) : (
        <p className="text-body text-fg-secondary">
          Hiệp hội chưa được cấp địa chỉ riêng. Super Admin cấp địa chỉ này cho hiệp hội.
        </p>
      )}
    </div>
  );
}

type ProfileValues = Record<
  'displayName' | 'shortName' | 'description' | 'contactEmail' | 'contactPhone' | 'addressText',
  string
>;

function toValues(profile: TenantProfile): ProfileValues {
  return {
    displayName: profile.displayName,
    shortName: profile.shortName ?? '',
    description: profile.description ?? '',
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
    contactEmail:
      values.contactEmail.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.contactEmail.trim())
        ? 'Email không hợp lệ.'
        : values.contactEmail.trim().length > 320
          ? 'Email tối đa 320 ký tự.'
          : undefined,
    contactPhone:
      values.contactPhone.trim() && !/^0[0-9]{9}$/.test(values.contactPhone.trim())
        ? 'Số điện thoại phải gồm đúng 10 chữ số và bắt đầu bằng 0.'
        : undefined,
    description:
      values.description.trim().length > 4000 ? 'Giới thiệu tối đa 4.000 ký tự.' : undefined,
    addressText: values.addressText.trim().length > 500 ? 'Địa chỉ tối đa 500 ký tự.' : undefined,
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
    const expectedUpdatedAt = profile.data?.updatedAt;
    if (!canEdit || !expectedUpdatedAt) return;
    const next = validateProfile(current);
    setErrors(next);
    if (Object.values(next).some(Boolean)) return;
    await action.execute(
      (signal) =>
        platformApi.updateTenantProfile(
          tenantId,
          {
            expectedUpdatedAt,
            displayName: current.displayName.trim(),
            shortName: optional(current.shortName),
            description: optional(current.description),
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
      <PortalAddress subdomain={profile.data.subdomain} />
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
            label="Email liên hệ"
            name="contactEmail"
            type="email"
            maxLength={320}
            value={current.contactEmail}
            onChange={(event) => set('contactEmail', event.target.value)}
            error={errors.contactEmail}
          />
          <TextField
            label="Số điện thoại hiệp hội"
            name="contactPhone"
            type="tel"
            maxLength={10}
            value={current.contactPhone}
            onChange={(event) => set('contactPhone', event.target.value)}
            error={errors.contactPhone}
          />
        </div>
        <TextAreaField
          label="Giới thiệu"
          name="description"
          maxLength={4000}
          error={errors.description}
          rows={4}
          value={current.description}
          onChange={(event) => set('description', event.target.value)}
        />
        <TextAreaField
          label="Địa chỉ"
          name="addressText"
          maxLength={500}
          error={errors.addressText}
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
    const expectedUpdatedAt = branding.data?.updatedAt;
    if (!canEdit || !expectedUpdatedAt) return;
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
            expectedUpdatedAt,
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
        <p className="text-caption text-fg-secondary">
          Để trống để dùng màu BizConnect. Màu áp dụng cho không gian hiệp hội và trang doanh nghiệp
          đang xem hiệp hội này. Hệ thống điều chỉnh sắc độ để chữ và nút dễ đọc; màu cảnh báo, lỗi
          và thành công giữ nguyên.
        </p>
        <div style={tenantColorStyle(current)} className="rounded-md border border-border p-4">
          <p className="mb-3 font-semibold text-primary">Xem trước màu sắc</p>
          <div className="flex flex-wrap gap-3">
            <Button type="button">Nút chính</Button>
            <Button type="button" variant="secondary">
              Nút phụ
            </Button>
          </div>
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

/** `/association/profile`: everything the association shows publicly — profile, branding and its landing page. */
const PROFILE_SECTIONS = [
  { id: 'thong-tin', label: 'Thông tin hiệp hội' },
  { id: 'nhan-dien', label: 'Nhận diện thương hiệu' },
  { id: 'trang-gioi-thieu', label: 'Trang giới thiệu' },
] as const;

/** Side card: how the public page looks with the saved colors, plus jumps to each section. */
function PublicPagePreview() {
  const name = useTenantDisplayName();
  const homeHref = useTenantHomeHref();
  return (
    <aside aria-label="Trang giới thiệu" className="flex flex-col gap-4 lg:sticky lg:top-0">
      <div className="overflow-hidden rounded-2xl border border-border bg-surface shadow-card">
        <div className="flex items-center gap-1.5 bg-subtle px-3 py-2.5" aria-hidden="true">
          <span className="h-2 w-2 rounded-full bg-border-strong" />
          <span className="h-2 w-2 rounded-full bg-border-strong" />
          <span className="h-2 w-2 rounded-full bg-border-strong" />
        </div>
        <div className="relative overflow-hidden bg-[color-mix(in_srgb,var(--bc-color-action-primary)_78%,#050b18)] px-5 py-6 text-white">
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -right-16 -top-20 h-48 w-48 rounded-full border border-white/15"
          />
          <p className="relative text-[0.625rem] font-semibold uppercase tracking-[0.2em] text-white/70">
            Trang giới thiệu
          </p>
          <p className="relative mt-2 font-serif text-xl leading-snug">
            {name ?? 'Hiệp hội của bạn'}
          </p>
          <span className="relative mt-4 inline-flex h-8 items-center rounded-lg bg-white px-3 text-caption font-semibold text-primary">
            Đăng ký gia nhập
          </span>
        </div>
        <div className="flex flex-col gap-3 p-4">
          <p className="text-caption text-fg-muted">
            Xem trước theo màu đã lưu; nội dung đổi sau khi bạn lưu từng phần.
          </p>
          <a
            href={homeHref}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 text-body font-semibold text-primary hover:underline"
          >
            Mở trang giới thiệu
            <Icon name="arrowRight" className="h-4 w-4 -rotate-45" />
          </a>
        </div>
      </div>
      <nav aria-label="Các phần hồ sơ" className="rounded-2xl border border-border bg-surface p-2">
        {PROFILE_SECTIONS.map((section) => (
          <a
            key={section.id}
            href={`#${section.id}`}
            className="flex items-center justify-between rounded-xl px-3 py-2.5 text-body font-medium text-fg-secondary transition-colors hover:bg-subtle hover:text-fg"
          >
            {section.label}
            <Icon name="chevron" className="h-4 w-4 -rotate-90 text-fg-muted" />
          </a>
        ))}
      </nav>
    </aside>
  );
}

export function TenantProfilePage() {
  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6">
      <PageHeader
        title="Hồ sơ & trang giới thiệu"
        description="Thông tin liên hệ, nhận diện thương hiệu và nội dung trang giới thiệu công khai của hiệp hội."
      />
      <WithTenant>
        {(tenantId) => (
          <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
            <div className="flex min-w-0 flex-col gap-6">
              <div id="thong-tin" className="scroll-mt-6">
                <Panel title="Thông tin hiệp hội">
                  <ProfileForm tenantId={tenantId} />
                </Panel>
              </div>
              <div id="nhan-dien" className="scroll-mt-6">
                <Panel title="Nhận diện thương hiệu">
                  <BrandingForm tenantId={tenantId} />
                </Panel>
              </div>
              <div id="trang-gioi-thieu" className="scroll-mt-6">
                <LandingSettingsPanel tenantId={tenantId} />
              </div>
            </div>
            <PublicPagePreview />
          </div>
        )}
      </WithTenant>
    </div>
  );
}
