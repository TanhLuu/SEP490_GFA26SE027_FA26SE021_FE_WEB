import { RegistrationJourney } from '../components/RegistrationJourney';
import { RegistrationApprovalProgress } from '../components/RegistrationApprovalProgress';
import { companyFailureMessage } from '../model/companyProfileValidation';

import { registrationStatusLabels, registrationDate } from '../model/registrationPresentation';
import { useState } from 'react';
import { BusinessRegistrationForm } from '../components/BusinessRegistrationForm';

import { Link, useNavigate } from 'react-router';
import { useAuth } from '@/core/auth';
import { normalizeError } from '@/core/errors';
import { useSubmitAction } from '@/shared/hooks/useSubmitAction';
import { useResource } from '@/shared/hooks/useResource';
import { row, rows, text, type Row } from '@/shared/types/records';
import { Alert, Icon, PageHeader } from '@/shared/ui';
import { RecordFacts, RecordPanel, ResourceFeedback, PageControls } from '@/shared/ui/RecordView';

import { registrationApi } from '../api/companyApi';

/** The signed-in applicant's own registrations (self-only backend list); no registration ID is typed. */
function MyRegistrationsPanel({
  resource,
  page,
  onPage,
}: {
  resource: ReturnType<typeof useResource<Row>>;
  page: number;
  onPage: (page: number) => void;
}) {
  const items = resource.data ? rows(resource.data.items) : [];
  if (resource.data && items.length === 0) return null;
  return (
    <RecordPanel title="Hồ sơ đăng ký của tôi">
      <ResourceFeedback {...resource} />
      <div className="space-y-3">
        {items.map((r) => (
          <div key={text(r, 'registrationId')} className="rounded-md border border-border p-4">
            <p className="text-body font-semibold">{text(r, 'displayName')}</p>
            <RecordFacts
              value={r}
              fields={{
                legalName: 'Tên pháp lý',
                taxId: 'Mã số thuế',
                status: 'Trạng thái',
                decisionReason: 'Lý do xét duyệt',
                submittedAt: 'Ngày gửi',
                createdAt: 'Ngày tạo',
              }}
              renderValue={(key) =>
                key === 'status'
                  ? (registrationStatusLabels[text(r, key)] ?? 'Chưa xác định')
                  : key.endsWith('At')
                    ? registrationDate(r[key])
                    : text(r, key)
              }
            />
            <Link
              className="text-primary underline"
              to={`/business-registration/${text(r, 'registrationId')}`}
            >
              Mở hồ sơ
            </Link>
          </div>
        ))}
      </div>
      {resource.data ? (
        <PageControls
          page={page}
          total={Number(resource.data.total ?? 0)}
          pageSize={10}
          disabled={resource.loading || !!resource.error}
          onPage={onPage}
        />
      ) : null}
    </RecordPanel>
  );
}

export function RegistrationStartPage() {
  const navigate = useNavigate();
  const auth = useAuth();
  const [page, setPage] = useState(1);
  const mine = useResource<Row>(
    (signal) => registrationApi.mine({ page, pageSize: 10 }, signal),
    [page],
  );
  const hasRegistration =
    Number(mine.data?.total ?? 0) > 0 || rows(mine.data?.items ?? []).length > 0;
  const [error, setError] = useState<ReturnType<typeof normalizeError>>();
  const [uncertain, setUncertain] = useState(false);
  const create = useSubmitAction((signal: AbortSignal, fields: Row) =>
    registrationApi.create(fields, { signal, replayOnUnauthorized: false }),
  );
  return (
    <div className="mx-auto w-full max-w-6xl space-y-6">
      <PageHeader
        title="Đăng ký doanh nghiệp"
        description="Hoàn thiện thông tin và giấy tờ để bắt đầu sử dụng BizConnect."
      />
      {!hasRegistration ? <RegistrationJourney active={1} /> : null}
      {!auth.account?.emailVerifiedAt ? (
        <Alert
          tone="warning"
          action={
            <Link className="font-semibold underline" to="/verify-email">
              Xác thực email
            </Link>
          }
        >
          Xác thực email trước khi tạo hồ sơ.
        </Alert>
      ) : null}
      <MyRegistrationsPanel resource={mine} page={page} onPage={setPage} />
      <RegistrationApprovalProgress
        source={mine}
        registration={
          Number(mine.data?.total ?? 0) === 1 ? rows(mine.data?.items ?? [])[0] : undefined
        }
      />
      {hasRegistration ? (
        <Alert>
          Mỗi tài khoản chỉ đăng ký một doanh nghiệp. Mở hồ sơ hiện có để theo dõi hoặc bổ sung
          thông tin.
        </Alert>
      ) : null}
      {mine.data && !mine.loading && !mine.error && !hasRegistration ? (
        <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_18rem]">
          <RecordPanel title="Thông tin hồ sơ">
            <p className="mb-6 text-body text-fg-secondary">
              Thông tin có dấu * là bắt buộc. Sau khi lưu, tải giấy đăng ký kinh doanh và gửi hồ sơ
              xét duyệt.
            </p>
            <ResourceFeedback
              loading={false}
              busy={create.pending}
              error={error}
              message={companyFailureMessage(error?.code)}
              reload={() => setError(undefined)}
            />
            {uncertain ? (
              <Alert tone="warning">
                Chưa xác nhận được kết quả tạo hồ sơ. Kiểm tra với quản trị viên trước khi tạo thêm.
              </Alert>
            ) : null}
            <BusinessRegistrationForm
              submitLabel="Lưu và tiếp tục"
              busy={create.pending || uncertain || !auth.account?.emailVerifiedAt}
              onSave={async (fields) => {
                const result = await create.run(fields);
                if (result.status === 'success')
                  void navigate(
                    `/business-registration/${text(row(result.value.registration), 'registrationId')}`,
                  );
                else if (result.status === 'error') {
                  const err = normalizeError(result.error);
                  setError(err);
                  if (err.code === 'REGISTRATION_ALREADY_EXISTS') mine.reload();
                  setUncertain(err.category === 'network' || err.category === 'server');
                }
              }}
            />
          </RecordPanel>
          <aside
            aria-label="Chuẩn bị hồ sơ"
            className="rounded-2xl border border-border bg-surface p-5 shadow-card lg:sticky lg:top-48"
          >
            <h2 className="font-semibold">Chuẩn bị trước khi bắt đầu</h2>
            <ul className="mt-4 space-y-4 text-body text-fg-secondary">
              <li className="flex gap-3">
                <Icon name="business" className="mt-1 h-4 w-4 shrink-0 text-primary" />
                Thông tin pháp lý và mã số thuế của doanh nghiệp.
              </li>
              <li className="flex gap-3">
                <Icon name="document" className="mt-1 h-4 w-4 shrink-0 text-primary" />
                Các giấy tờ theo danh mục quản trị viên yêu cầu, định dạng PDF, PNG hoặc JPEG.
              </li>
              <li className="flex gap-3">
                <Icon name="mail" className="mt-1 h-4 w-4 shrink-0 text-primary" />
                Email, số điện thoại và địa chỉ liên hệ.
              </li>
            </ul>
            <p className="mt-5 border-t border-border pt-4 text-caption text-fg-secondary">
              Lưu thông tin ở bước này chưa gửi xét duyệt. Bạn sẽ tải giấy tờ và kiểm tra hồ sơ ở
              bước tiếp theo.
            </p>
          </aside>
        </div>
      ) : null}
    </div>
  );
}
