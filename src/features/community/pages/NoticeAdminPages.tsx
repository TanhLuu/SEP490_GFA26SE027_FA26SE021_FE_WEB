import { useCallback, useId, useState, type FormEvent } from 'react';
import { ManagementWorkspace } from '@/shared/ui/ManagementWorkspace';
import { ListPanel, ListToolbar } from '@/shared/ui/ListToolbar';
import { Link, useNavigate, useParams } from 'react-router';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import { useSubmitAction } from '@/shared/hooks/useSubmitAction';
import {
  Alert,
  Button,
  buttonClassName,
  CheckboxField,
  ConfirmDialog,
  DataTable,
  DetailHeader,
  PageHeader,
  Panel,
  SelectField,
  StatusBadge,
  TextAreaField,
  TextField,
  Icon,
} from '@/shared/ui';
import { StatusTabs } from '@/shared/ui/SectionTabs';
import { noticeApi } from '../api/noticeApi';
import { communityAdminPaths } from '../communityPaths';
import {
  LifecycleActions,
  MutationError,
  PagedList,
  ResourceView,
  When,
} from '../components/CommunityUi';
import { EditorPage, EditorLayout } from '../components/EditorLayout';
import { DetailColumns, DetailFacts } from '../components/DetailFacts';
import { communityErrorMessage, type CommunityErrorCopy } from '../model/communityErrors';
import {
  NOTICE_AUDIENCES,
  NOTICE_PRIORITIES,
  type NoticeDto,
  type NoticeRecipient,
} from '../model/contracts';
import {
  NOTICE_AUDIENCE_LABELS,
  NOTICE_PRIORITY_LABELS,
  noticeStatus,
  readRate,
} from '../model/labels';
import {
  emptyNoticeDraft,
  NOTICE_LIMITS,
  noticeRequest,
  reminderBlockReason,
  validateNoticeDraft,
  type NoticeDraft,
  type NoticeDraftErrors,
} from '../model/noticeForm';
import { useCommunityAuthority } from '../model/scopeContext';
import { packageLabel, referenceLabel, useTenantCatalog } from '../model/useTenantCatalog';

const PAGE_SIZE = 20;

const NOTICE_ERRORS: CommunityErrorCopy = {
  notFound: 'Thông báo không tồn tại hoặc thuộc hiệp hội khác.',
  conflict: 'Thông báo vừa được cập nhật ở nơi khác. Dữ liệu mới nhất đã được tải lại.',
  forbidden: 'Bạn không có quyền gửi thông báo của hiệp hội.',
};

function audienceText(notice: NoticeDto, packageName: (id: string) => string): string {
  if (notice.audienceType === 'MEMBERSHIP_PACKAGE')
    return `${NOTICE_AUDIENCE_LABELS.MEMBERSHIP_PACKAGE}: ${notice.packageIds.map(packageName).join(', ')}`;
  if (notice.audienceType === 'EXPIRING_MEMBERS')
    return `Hội viên hết hạn trong ${notice.expiringWithinDays ?? '—'} ngày tới`;
  return NOTICE_AUDIENCE_LABELS.ALL_MEMBERS;
}

function PriorityBadge({ priority }: { priority: string }) {
  return priority === 'IMPORTANT' ? (
    <StatusBadge label={NOTICE_PRIORITY_LABELS.IMPORTANT} tone="danger" />
  ) : null;
}

/** `/association/community/notices`: sent notices with their read rate. */
export function NoticeListPage() {
  const { tenantId } = useCommunityAuthority();
  const navigate = useNavigate();
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(PAGE_SIZE);
  const loader = useCallback(
    (signal: AbortSignal) => noticeApi.list(tenantId, { page, pageSize }, signal),
    [tenantId, page, pageSize],
  );
  const notices = useAsyncResource(loader);
  return (
    <ManagementWorkspace
      category="Cộng đồng"
      icon="bell"
      header={
        <PageHeader
          title="Thông báo từ hiệp hội"
          description="Gửi thông báo trong ứng dụng tới hội viên và theo dõi ai đã đọc."
        />
      }
    >
      <ListPanel label="Thông báo đã gửi">
        <ListToolbar>
          <p className="text-[13px] text-fg-secondary">
            Thông báo gửi ngay khi tạo; bấm một dòng để xem ai đã đọc.
          </p>
          <div className="ml-auto">
            <Link className={buttonClassName('primary')} to={communityAdminPaths.newNotice}>
              <Icon name="plus" className="h-4 w-4" />
              Gửi thông báo
            </Link>
          </div>
        </ListToolbar>
        <ResourceView resource={notices} errorCopy={NOTICE_ERRORS}>
          {(data) => (
            <PagedList
              page={data}
              loading={notices.status === 'loading'}
              onPage={setPage}
              pageSize={pageSize}
              onPageSize={(size) => {
                setPageSize(size);
                setPage(1);
              }}
              empty={{
                icon: 'bell',
                title: 'Chưa gửi thông báo nào',
                description:
                  'Thông báo giúp hội viên nắm việc cần làm: lịch họp, hạn hội phí, thay đổi quy định.',
              }}
            >
              {(items) => (
                <DataTable<NoticeDto>
                  caption="Thông báo đã gửi"
                  rows={items}
                  rowKey={(row) => row.noticeId}
                  onRowClick={(row) => navigate(communityAdminPaths.notice(row.noticeId))}
                  columns={[
                    {
                      header: 'Tiêu đề',
                      cell: (row) => (
                        <div className="flex min-w-0 flex-wrap items-center gap-2">
                          <Link
                            to={communityAdminPaths.notice(row.noticeId)}
                            className="line-clamp-1 font-semibold text-fg hover:text-primary"
                          >
                            {row.title}
                          </Link>
                          <PriorityBadge priority={row.priority} />
                        </div>
                      ),
                    },
                    {
                      header: 'Người nhận',
                      hideOnMobile: true,
                      cell: (row) => NOTICE_AUDIENCE_LABELS[row.audienceType],
                    },
                    {
                      header: 'Đã đọc',
                      cell: (row) => readRate(row.readCount, row.recipientCount),
                    },
                    {
                      header: 'Trạng thái',
                      cell: (row) => <StatusBadge {...noticeStatus(row.status)} />,
                    },
                    {
                      header: 'Gửi lúc',
                      cell: (row) => <When value={row.sentAt ?? row.createdAt} />,
                    },
                  ]}
                />
              )}
            </PagedList>
          )}
        </ResourceView>
      </ListPanel>
    </ManagementWorkspace>
  );
}

/** `/association/community/notices/new`: notices are sent at once; there is no draft. */
export function NoticeSendPage() {
  const formId = useId();
  const { tenantId } = useCommunityAuthority();
  const navigate = useNavigate();
  const catalog = useTenantCatalog(tenantId);
  const [draft, setDraft] = useState<NoticeDraft>(emptyNoticeDraft);
  const [errors, setErrors] = useState<NoticeDraftErrors>({});
  const [failure, setFailure] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const send = useSubmitAction((signal, draftToSend: NoticeDraft) =>
    noticeApi.send(tenantId, noticeRequest(draftToSend), signal),
  );
  const set = <K extends keyof NoticeDraft>(key: K, value: NoticeDraft[K]) =>
    setDraft((current) => ({ ...current, [key]: value }));
  const togglePackage = (packageId: string, checked: boolean) =>
    set(
      'packageIds',
      checked
        ? [...draft.packageIds, packageId]
        : draft.packageIds.filter((id) => id !== packageId),
    );

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const found = validateNoticeDraft(draft);
    setErrors(found);
    setFailure(null);
    if (Object.keys(found).length === 0) setConfirming(true);
  }

  async function confirmSend() {
    const outcome = await send.run(draft);
    if (outcome.status !== 'skipped') setConfirming(false);
    if (outcome.status === 'success')
      void navigate(communityAdminPaths.notice(outcome.value.noticeId));
    else if (outcome.status === 'error')
      setFailure(communityErrorMessage(outcome.error, NOTICE_ERRORS));
  }

  const packages = (catalog.data?.packages ?? []).filter((item) => item.status === 'ACTIVE');
  const audienceText = {
    ALL_MEMBERS: 'tất cả hội viên',
    MEMBERSHIP_PACKAGE: `hội viên thuộc gói: ${packages
      .filter((item) => draft.packageIds.includes(item.packageId))
      .map(packageLabel)
      .join(', ')}`,
    EXPIRING_MEMBERS: `hội viên hết hạn trong ${draft.expiringWithinDays} ngày tới`,
  }[draft.audienceType];
  return (
    <EditorPage
      title="Gửi thông báo"
      description="Hội viên nhận trong ứng dụng BizConnect trên điện thoại. Gửi xong không thể sửa hay thu hồi."
      backTo={communityAdminPaths.notices}
      backLabel="danh sách thông báo"
    >
      <form id={formId} noValidate onSubmit={submit} className="flex flex-col gap-5">
        <EditorLayout
          actions={
            <>
              <Link className={buttonClassName('outline')} to={communityAdminPaths.notices}>
                Hủy
              </Link>
              <Button type="submit" form={formId} loading={send.pending}>
                Gửi thông báo
              </Button>
            </>
          }
          notes={failure ? <MutationError message={failure} /> : null}
          main={
            <Panel title="Nội dung">
              <TextField
                label="Tiêu đề"
                required
                maxLength={NOTICE_LIMITS.title}
                value={draft.title}
                error={errors.title}
                onChange={(event) => set('title', event.target.value)}
              />
              <TextAreaField
                label="Nội dung"
                required
                rows={6}
                maxLength={NOTICE_LIMITS.body}
                value={draft.body}
                error={errors.body}
                hint={`${draft.body.length}/${NOTICE_LIMITS.body} ký tự`}
                onChange={(event) => set('body', event.target.value)}
              />
            </Panel>
          }
          side={
            <>
              <Panel title="Mức độ">
                <SelectField
                  label="Mức độ"
                  value={draft.priority}
                  options={NOTICE_PRIORITIES.map((value) => ({
                    value,
                    label: NOTICE_PRIORITY_LABELS[value],
                  }))}
                  hint="Thông báo quan trọng được ghim đầu danh sách của hội viên."
                  onChange={(event) =>
                    set('priority', event.target.value as NoticeDraft['priority'])
                  }
                />
              </Panel>
              <Panel
                title="Người nhận"
                description="Mỗi doanh nghiệp hội viên nhận qua tài khoản chủ doanh nghiệp."
              >
                <SelectField
                  label="Gửi tới"
                  value={draft.audienceType}
                  options={NOTICE_AUDIENCES.map((value) => ({
                    value,
                    label: NOTICE_AUDIENCE_LABELS[value],
                  }))}
                  onChange={(event) =>
                    set('audienceType', event.target.value as NoticeDraft['audienceType'])
                  }
                />
                {draft.audienceType === 'MEMBERSHIP_PACKAGE' ? (
                  <fieldset className="flex flex-col gap-2 rounded-md border border-border p-4">
                    <legend className="px-1 text-body font-medium text-fg-secondary">
                      Gói hội viên
                    </legend>
                    {catalog.data?.packagesError ? (
                      <Alert tone="warning">Không tải được danh sách gói hội viên.</Alert>
                    ) : packages.length === 0 ? (
                      <p className="text-body text-fg-muted">
                        {catalog.status === 'loading'
                          ? 'Đang tải gói hội viên…'
                          : 'Chưa có gói đang bán.'}
                      </p>
                    ) : (
                      packages.map((item) => (
                        <CheckboxField
                          key={item.packageId}
                          label={packageLabel(item)}
                          checked={draft.packageIds.includes(item.packageId)}
                          onChange={(checked) => togglePackage(item.packageId, checked)}
                        />
                      ))
                    )}
                  </fieldset>
                ) : null}
                {draft.audienceType === 'EXPIRING_MEMBERS' ? (
                  <TextField
                    label="Hết hạn trong (ngày)"
                    type="number"
                    min={1}
                    max={NOTICE_LIMITS.expiringDays}
                    value={draft.expiringWithinDays}
                    hint="Hội viên còn hiệu lực và hết hạn trong số ngày này (1–90)."
                    onChange={(event) => set('expiringWithinDays', event.target.value)}
                  />
                ) : null}
                {errors.audience ? <Alert tone="danger">{errors.audience}</Alert> : null}
              </Panel>
            </>
          }
        />
      </form>
      <ConfirmDialog
        open={confirming}
        title={`Gửi thông báo “${draft.title.trim()}”?`}
        description={`Thông báo sẽ được gửi ngay đến ${audienceText}. Sau khi gửi, bạn không thể sửa hoặc thu hồi.`}
        confirmLabel="Gửi ngay"
        confirmVariant="primary"
        busy={send.pending}
        onConfirm={() => void confirmSend()}
        onCancel={() => setConfirming(false)}
      />
    </EditorPage>
  );
}

/** `/association/community/notices/:noticeId`: read rate, who has not read it, reminders. */
export function NoticeDetailPage() {
  const { noticeId = '' } = useParams();
  const { tenantId } = useCommunityAuthority();
  const catalog = useTenantCatalog(tenantId);
  const loader = useCallback(
    (signal: AbortSignal) => noticeApi.get(tenantId, noticeId, signal),
    [tenantId, noticeId],
  );
  const notice = useAsyncResource(loader);
  const packageName = (id: string) => referenceLabel('MEMBERSHIP_PACKAGE', id, catalog.data);

  return (
    <div className="flex w-full flex-col gap-6">
      <ResourceView resource={notice} errorCopy={NOTICE_ERRORS}>
        {(data) => {
          const blocked = reminderBlockReason(data.reminderBlockedBy);
          const unread = Math.max(data.recipientCount - data.readCount, 0);
          return (
            <>
              <DetailHeader
                back={{ to: communityAdminPaths.notices, label: 'Quay lại danh sách thông báo' }}
                title={data.title}
                wrapTitle
                status={
                  <span className="flex flex-wrap items-center gap-2">
                    <StatusBadge {...noticeStatus(data.status)} />
                    <PriorityBadge priority={data.priority} />
                  </span>
                }
                meta={
                  <span>
                    Gửi lúc: <When value={data.sentAt ?? data.createdAt} />
                  </span>
                }
                actions={
                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      variant="outline"
                      loading={notice.status === 'loading'}
                      onClick={notice.reload}
                    >
                      Làm mới
                    </Button>
                    <LifecycleActions
                      errorCopy={NOTICE_ERRORS}
                      actions={
                        blocked
                          ? []
                          : [
                              {
                                key: 'remind',
                                label: 'Nhắc lại người chưa đọc',
                                variant: 'primary',
                                confirm: {
                                  title: 'Nhắc lại người chưa đọc?',
                                  description: `${unread.toLocaleString('vi-VN')} hội viên chưa đọc sẽ nhận lại thông báo. Mỗi thông báo nhắc tối đa ${NOTICE_LIMITS.reminders} lần, cách nhau 24 giờ.`,
                                  confirmLabel: 'Nhắc lại',
                                },
                                run: (signal) =>
                                  noticeApi.remind(tenantId, data.noticeId, data.version, signal),
                              },
                            ]
                      }
                      onDone={(_, result) => notice.setData(() => result as NoticeDto)}
                    />
                  </div>
                }
              />
              <DetailColumns
                asideLabel="Theo dõi đọc thông báo"
                main={
                  <>
                    <Panel
                      title="Nội dung thông báo"
                      className="[&>div:first-child]:py-2.5! [&>div:last-child]:py-4!"
                    >
                      <p className="whitespace-pre-line text-body text-fg">{data.body}</p>
                    </Panel>
                    <NoticeRecipientsPanel
                      tenantId={tenantId}
                      noticeId={data.noticeId}
                      revision={data.readCount + data.recipientCount}
                    />
                  </>
                }
                aside={
                  <Panel title="Theo dõi đọc">
                    <ReadSummary read={data.readCount} total={data.recipientCount} />
                    <DetailFacts
                      items={[
                        { label: 'Người nhận', value: audienceText(data, packageName) },
                        { label: 'Gửi lúc', value: <When value={data.sentAt ?? data.createdAt} /> },
                        {
                          label: 'Đã nhắc lại',
                          value:
                            data.reminderCount === 0 ? (
                              'Chưa nhắc'
                            ) : (
                              <>
                                {data.reminderCount}/{NOTICE_LIMITS.reminders} lần ·{' '}
                                <When value={data.lastRemindedAt} />
                              </>
                            ),
                        },
                      ]}
                    />
                    <p className="text-caption text-fg-secondary">
                      Chỉ tính đã đọc khi hội viên mở thông báo này. Bấm Đọc tất cả ở chuông không
                      được tính.
                    </p>
                    <p className="text-caption text-fg-secondary">
                      {blocked ?? 'Thông báo đã gửi không thể chỉnh sửa hoặc thu hồi.'}
                    </p>
                  </Panel>
                }
              />
            </>
          );
        }}
      </ResourceView>
    </div>
  );
}

/** Recipients, read and unread, with the read rate as a bar. */
function ReadSummary({ read, total }: { read: number; total: number }) {
  const percent = total > 0 ? Math.round((read / total) * 100) : 0;
  return (
    <div className="flex flex-col gap-2">
      <div className="grid grid-cols-3 gap-2 text-center">
        {(
          [
            ['Tổng', total],
            ['Đã đọc', read],
            ['Chưa đọc', Math.max(total - read, 0)],
          ] as const
        ).map(([label, value]) => (
          <p key={label} className="flex flex-col rounded-lg bg-subtle/60 px-2 py-2">
            <span className="text-caption text-fg-secondary">{label}</span>
            <strong className="text-title font-semibold tabular-nums text-fg">
              {value.toLocaleString('vi-VN')}
            </strong>
          </p>
        ))}
      </div>
      <div className="flex items-center gap-3">
        <progress
          aria-label="Tỷ lệ đã đọc"
          max={100}
          value={percent}
          className="h-2 min-w-0 flex-1 overflow-hidden rounded-pill accent-primary"
        />
        <span className="text-caption font-medium tabular-nums text-fg-secondary">{percent}%</span>
      </div>
    </div>
  );
}

/** Keep the recipients list compact beneath the notice content. */
const RECIPIENTS_PAGE_SIZE = 5;

function NoticeRecipientsPanel({
  tenantId,
  noticeId,
  revision,
}: {
  tenantId: string;
  noticeId: string;
  /** Changes when the notice statistics change, so the list follows a refresh. */
  revision: number;
}) {
  const [unreadOnly, setUnreadOnly] = useState(true);
  const [page, setPage] = useState(1);
  const loader = useCallback(
    (signal: AbortSignal) =>
      noticeApi.recipients(
        tenantId,
        noticeId,
        { page, pageSize: RECIPIENTS_PAGE_SIZE, unreadOnly },
        signal,
      ),
    [tenantId, noticeId, page, unreadOnly],
  );
  const recipients = useAsyncResource(loader, revision);
  return (
    <Panel
      flush
      title={unreadOnly ? 'Người nhận chưa đọc' : 'Tất cả người nhận'}
      className="[&>div:first-child]:py-2.5! [&_td]:py-2.5! [&_nav]:py-2.5!"
      actions={
        <StatusTabs<'unread' | 'all'>
          label="Lọc người nhận"
          value={unreadOnly ? 'unread' : 'all'}
          options={[
            { value: 'unread', label: 'Chưa đọc' },
            { value: 'all', label: 'Tất cả' },
          ]}
          onChange={(value) => {
            setPage(1);
            setUnreadOnly(value === 'unread');
          }}
        />
      }
    >
      <ResourceView resource={recipients} errorCopy={NOTICE_ERRORS}>
        {(data) => (
          <PagedList
            page={data}
            controlsBesideSummary
            loading={recipients.status === 'loading'}
            onPage={setPage}
            empty={{
              icon: 'check',
              title: unreadOnly ? 'Mọi người nhận đã đọc' : 'Chưa có người nhận',
            }}
          >
            {(items) => (
              <DataTable<NoticeRecipient>
                caption="Người nhận thông báo"
                rows={items}
                rowKey={(row) => row.accountId}
                columns={[
                  {
                    header: 'Doanh nghiệp',
                    cell: (row) => row.companyName ?? 'Không tải được tên doanh nghiệp',
                  },
                  { header: 'Nhận lúc', cell: (row) => <When value={row.deliveredAt} /> },
                  {
                    header: 'Đọc lúc',
                    cell: (row) => (row.readAt ? <When value={row.readAt} /> : 'Chưa đọc'),
                  },
                ]}
              />
            )}
          </PagedList>
        )}
      </ResourceView>
    </Panel>
  );
}
