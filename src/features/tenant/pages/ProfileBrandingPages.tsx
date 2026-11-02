import { ReportSupportProblem } from '@/features/platform/components/ReportSupportProblem';
import { useRefreshTenantColors, useSavedTenantColors } from '../model/tenantColorContext';
import { useTenantDisplayName, useTenantHomeHref } from '../model/tenantHome';
import { tenantColorStyle } from '../model/tenantColors';
import { useTenantPermission } from '../model/useTenantPermission';
import { useCallback, useState, type FormEvent, type ReactNode } from 'react';
import {
  ActionFeedbackAlert,
  platformApi,
  useResourceAction,
  type TenantBranding,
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
import { TenantVerifiedInfoPanel } from '../components/TenantChangeRequestsPanel';
import { WithTenant, WorkspaceError } from '../components/WorkspaceStates';
import { WORKSPACE_ERRORS } from '../model/tenantScope';
import { portalUrls } from '@/core/tenantSite';
import { ConfirmDialog } from '@/shared/ui';
import { BrandingImageField } from '../components/BrandingImageField';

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

/**
 * The association's profile: verified identity and contact values are read-only and change through
 * a request that Super Admin approves; only the description is edited freely here.
 */
function ProfileForm({ tenantId }: { tenantId: string }) {
  const canEdit = useTenantPermission('TENANT_PROFILE_UPDATE');
  const loader = useCallback(
    (signal: AbortSignal) => platformApi.tenantProfile(tenantId, signal),
    [tenantId],
  );
  const profile = useAsyncResource(loader);
  const action = useResourceAction(profile.reload);
  const [description, setDescription] = useState<string | null>(null);
  const [error, setError] = useState<string | undefined>();

  if (profile.status === 'error' && !profile.data) {
    return <WorkspaceError error={profile.error} onRetry={profile.reload} />;
  }
  if (!profile.data) return <LoadingBlock />;

  const current = description ?? profile.data.description ?? '';

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const expectedUpdatedAt = profile.data?.updatedAt;
    if (!canEdit || !expectedUpdatedAt) return;
    const next = current.trim().length > 4000 ? 'Giới thiệu tối đa 4.000 ký tự.' : undefined;
    setError(next);
    if (next) return;
    await action.execute(
      (signal) =>
        platformApi.updateTenantProfile(
          tenantId,
          { expectedUpdatedAt, description: optional(current) },
          signal,
        ),
      {
        success: 'Đã lưu phần giới thiệu.',
        onSuccess: (value) => {
          profile.setData(() => value);
          setDescription(null);
        },
        reloadOnSuccess: false,
        errors: WORKSPACE_ERRORS,
      },
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <PortalAddress subdomain={profile.data.subdomain} />
      <TenantVerifiedInfoPanel tenantId={tenantId} profile={profile.data} />
      <form
        noValidate
        onSubmit={handleSubmit}
        data-profile-save-form
        data-dirty={current !== (profile.data.description ?? '')}
        className="flex flex-col gap-4"
      >
        <ActionFeedbackAlert feedback={action.feedback} />
        <fieldset disabled={!canEdit || action.pending} className="flex flex-col gap-4">
          <TextAreaField
            label="Giới thiệu"
            name="description"
            hint="Phần giới thiệu được tự cập nhật và ghi vào lịch sử thay đổi."
            maxLength={4000}
            error={error}
            rows={4}
            value={current}
            onChange={(event) => setDescription(event.target.value)}
          />
          <p className="text-caption text-fg-muted">
            Cập nhật lần cuối: {formatDateTime(profile.data.updatedAt)}
          </p>
        </fieldset>
      </form>
    </div>
  );
}

const COLOR = /^#[0-9a-fA-F]{6}$/;

type BrandingValues = Record<'primaryColor' | 'secondaryColor', string>;

function toBranding(branding: TenantBranding): BrandingValues {
  return {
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
  const [removing, setRemoving] = useState<'logo' | 'favicon' | null>(null);
  const [imagePending, setImagePending] = useState<'logo' | 'favicon' | null>(null);

  if (branding.status === 'error' && !branding.data) {
    return <WorkspaceError error={branding.error} onRetry={branding.reload} />;
  }
  if (!branding.data) return <LoadingBlock />;

  const savedBranding = branding.data;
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
          window.dispatchEvent(new Event('tenant-branding-changed'));
          setValues(null);
        },
        reloadOnSuccess: false,
      },
    );
  }

  async function changeImage(kind: 'logo' | 'favicon', file?: File) {
    if (!canEdit || action.pending || !branding.data) return;
    setImagePending(kind);
    const expected = branding.data.updatedAt;
    try {
      await action.execute(
        (signal) =>
          file
            ? kind === 'logo'
              ? platformApi.uploadTenantLogo(tenantId, file, expected, signal)
              : platformApi.uploadTenantFavicon(tenantId, file, expected, signal)
            : kind === 'logo'
              ? platformApi.deleteTenantLogo(tenantId, expected, signal)
              : platformApi.deleteTenantFavicon(tenantId, expected, signal),
        {
          success: file ? 'Đã cập nhật ảnh hiệp hội.' : 'Đã xóa ảnh hiệp hội.',
          errors: WORKSPACE_ERRORS,
          reloadOnSuccess: false,
          onSuccess: (value) => {
            branding.setData(() => value);
            refreshColors?.();
            window.dispatchEvent(new Event('tenant-branding-changed'));
            setRemoving(null);
          },
        },
      );
    } finally {
      setImagePending(null);
    }
  }

  return (
    <>
      <form
        noValidate
        onSubmit={handleSubmit}
        data-profile-save-form
        data-dirty={current.primaryColor !== (savedBranding.primaryColor ?? '') || current.secondaryColor !== (savedBranding.secondaryColor ?? '')}
        className="flex flex-col gap-5"
      >
        <ActionFeedbackAlert feedback={action.feedback} />
        <fieldset disabled={!canEdit || action.pending} className="flex flex-col gap-5">
          <div className="grid grid-cols-2 gap-4">
            {(['logo', 'favicon'] as const).map((kind) => (
              <BrandingImageField
                key={kind}
                favicon={kind === 'favicon'}
                url={
                  (kind === 'favicon' ? savedBranding.faviconUrl : savedBranding.logoUrl) ?? null
                }
                disabled={!canEdit || action.pending}
                pending={imagePending === kind && action.pending}
                onUpload={(file) => void changeImage(kind, file)}
                onDelete={() => setRemoving(kind)}
                onInvalid={(message) => action.setFeedback({ tone: 'danger', message })}
              />
            ))}
          </div>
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
            Màu chỉ áp dụng trên các trang thuộc tên miền riêng của hiệp hội. Các trang ở tên miền
            chính dùng màu mặc định BizConnect. Để trống để dùng màu BizConnect; hệ thống điều chỉnh
            sắc độ để chữ và nút dễ đọc.
          </p>
          <p className="text-caption text-fg-muted">
            Cập nhật lần cuối: {formatDateTime(branding.data.updatedAt)}
          </p>
        </fieldset>
      </form>
      <ConfirmDialog
        open={removing !== null}
        title={removing === 'favicon' ? 'Xóa biểu tượng trang?' : 'Xóa logo hiệp hội?'}
        description="Ảnh hiện tại sẽ được gỡ. Bạn có thể tải ảnh mới sau đó."
        confirmLabel="Xóa ảnh"
        busy={action.pending}
        onCancel={() => setRemoving(null)}
        onConfirm={() => {
          if (removing) void changeImage(removing);
        }}
      />
    </>
  );
}

/** `/association/profile`: everything the association shows publicly — profile, branding and its landing page. */
const PROFILE_SECTIONS = [
  { id: 'thong-tin', label: 'Thông tin hiệp hội' },
  { id: 'nhan-dien', label: 'Nhận diện thương hiệu' },
  { id: 'trang-gioi-thieu', label: 'Trang giới thiệu' },
] as const;

/** Side card: how the public page looks with the saved colors, plus jumps to each section. */
function PublicPagePreview({ actions }: { actions: ReactNode }) {
  const name = useTenantDisplayName();
  const homeHref = useTenantHomeHref();
  const colors = useSavedTenantColors();
  return (
    <aside aria-label="Trang giới thiệu" className="flex flex-col gap-4 lg:sticky lg:top-0">
      <div className="overflow-hidden rounded-2xl border border-border bg-surface shadow-card">
        <div className="flex items-center gap-1.5 bg-subtle px-3 py-2.5" aria-hidden="true">
          <span className="h-2 w-2 rounded-full bg-border-strong" />
          <span className="h-2 w-2 rounded-full bg-border-strong" />
          <span className="h-2 w-2 rounded-full bg-border-strong" />
        </div>
        <div
          role="region"
          aria-label="Xem trước màu trang giới thiệu"
          style={tenantColorStyle(colors)}
          className="relative overflow-hidden bg-[color-mix(in_srgb,var(--bc-color-action-primary)_78%,#050b18)] px-5 py-6 text-white"
        >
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
          <div className="relative mt-4 flex flex-wrap gap-2">
            <span className="inline-flex h-8 items-center rounded-lg bg-white px-3 text-caption font-semibold text-primary">
              Đăng ký gia nhập
            </span>
            <span className="inline-flex h-8 items-center rounded-lg bg-secondary px-3 text-caption font-semibold text-secondary-foreground">
              Xem gói hội viên
            </span>
          </div>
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
      {actions}
    </aside>
  );
}

export function TenantProfilePage() {
  const canEditProfile = useTenantPermission('TENANT_PROFILE_UPDATE');
  const canEditBranding = useTenantPermission('TENANT_BRANDING_UPDATE');
  const saveChanges = () => {
    document
      .querySelectorAll<HTMLFormElement>('[data-profile-save-form][data-dirty="true"]')
      .forEach((form) => form.requestSubmit());
  };
  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6">
      <PageHeader
        title="Hồ sơ & trang giới thiệu"
        description="Thông tin đã xác minh, nhận diện thương hiệu và nội dung trang giới thiệu công khai của hiệp hội."
      />
      <WithTenant>
        {(tenantId) => (
          <>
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
              <PublicPagePreview
                actions={
                  <div className="flex flex-wrap justify-end gap-3">
                    {canEditProfile || canEditBranding ? (
                      <Button onClick={saveChanges}>Lưu thay đổi</Button>
                    ) : null}
                    <ReportSupportProblem area="association" />
                  </div>
                }
              />
            </div>
          </>
        )}
      </WithTenant>
    </div>
  );
}
