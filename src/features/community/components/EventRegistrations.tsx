import { useCallback, useState } from 'react';

import { RevokeCheckIn } from './RevokeCheckIn';
import { LifecycleActions, PagedList, ResourceView, When } from './CommunityUi';

import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import { DataTable, Panel, SelectField, StatusBadge } from '@/shared/ui';
import { checkInApi, eventApi } from '../api/eventApi';

import {
  REGISTRATION_STATUSES,
  type EventRegistrationDto,
  type RegistrationCheckInDto,
  type RegistrationStatus,
} from '../model/eventContracts';
import { CHECK_IN_METHOD_LABELS, registrationStatus } from '../model/eventModel';
import { EVENT_ERRORS } from '../model/eventLabels';

/** Rows of one page: with the panel header they fit a laptop screen. */
const ATTENDEES_PAGE_SIZE = 5;
const SEAT_RULE =
  'Mỗi đăng ký chiếm một chỗ; chờ thanh toán cũng giữ chỗ, danh sách chờ được đôn theo thứ tự.';

export function RegistrationList({ tenantId, eventId }: { tenantId: string; eventId: string }) {
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState<RegistrationStatus | ''>('');
  const loader = useCallback(
    (signal: AbortSignal) =>
      eventApi.registrations(
        tenantId,
        eventId,
        { page, pageSize: ATTENDEES_PAGE_SIZE, status: status || undefined },
        signal,
      ),
    [tenantId, eventId, page, status],
  );
  const registrations = useAsyncResource(loader);
  return (
    <Panel
      title="Đăng ký"
      description={SEAT_RULE}
      flush
      actions={
        <div className="w-48">
          <SelectField
            label="Trạng thái"
            placeholder="Tất cả"
            value={status}
            options={REGISTRATION_STATUSES.map((value) => ({
              value,
              label: registrationStatus(value).label,
            }))}
            onChange={(changeEvent) => {
              setPage(1);
              setStatus(changeEvent.target.value as RegistrationStatus | '');
            }}
          />
        </div>
      }
    >
      <ResourceView resource={registrations} errorCopy={EVENT_ERRORS}>
        {(data) => (
          <PagedList
            page={data}
            controlsBesideSummary
            loading={registrations.status === 'loading'}
            onPage={setPage}
            empty={{
              icon: 'members',
              title: status ? 'Không có đăng ký ở trạng thái này' : 'Chưa có đăng ký',
            }}
          >
            {(items) => (
              <DataTable<EventRegistrationDto>
                caption="Đăng ký"
                rows={items}
                rowKey={(row) => row.registrationId}
                columns={[
                  {
                    header: 'Người tham dự',
                    cell: (row) => row.accountName ?? 'Chưa có tên người đăng ký',
                  },
                  {
                    header: 'Doanh nghiệp',
                    hideOnMobile: true,
                    cell: (row) => row.companyName ?? 'Không còn trong danh bạ',
                  },
                  {
                    header: 'Trạng thái',
                    cell: (row) => <StatusBadge {...registrationStatus(row.status)} />,
                  },
                  {
                    header: 'Đăng ký lúc',
                    hideOnMobile: true,
                    cell: (row) => <When value={row.registeredAt} />,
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

export function CheckInRegistrations({
  tenantId,
  eventId,
  canCheckIn,
  isAdmin,
}: {
  tenantId: string;
  eventId: string;
  canCheckIn: boolean;
  isAdmin: boolean;
}) {
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState<RegistrationStatus | ''>('');
  const [checkedIn, setCheckedIn] = useState<'' | 'true' | 'false'>('');
  const loader = useCallback(
    (signal: AbortSignal) =>
      checkInApi.registrations(
        tenantId,
        eventId,
        {
          page,
          pageSize: ATTENDEES_PAGE_SIZE,
          status: status || undefined,
          checkedIn: checkedIn === '' ? undefined : checkedIn === 'true',
        },
        signal,
      ),
    [tenantId, eventId, page, status, checkedIn],
  );
  const registrations = useAsyncResource(loader);
  return (
    <Panel
      title="Đăng ký và điểm danh"
      description={SEAT_RULE}
      flush
      actions={
        <div className="flex flex-wrap gap-3">
          <div className="w-44">
            <SelectField
              label="Đăng ký"
              placeholder="Tất cả"
              value={status}
              options={REGISTRATION_STATUSES.map((value) => ({
                value,
                label: registrationStatus(value).label,
              }))}
              onChange={(changeEvent) => {
                setPage(1);
                setStatus(changeEvent.target.value as RegistrationStatus | '');
              }}
            />
          </div>
          <div className="w-44">
            <SelectField
              label="Điểm danh"
              placeholder="Tất cả"
              value={checkedIn}
              options={[
                { value: 'true', label: 'Đã điểm danh' },
                { value: 'false', label: 'Chưa điểm danh' },
              ]}
              onChange={(changeEvent) => {
                setPage(1);
                setCheckedIn(changeEvent.target.value as '' | 'true' | 'false');
              }}
            />
          </div>
        </div>
      }
    >
      <ResourceView resource={registrations} errorCopy={EVENT_ERRORS}>
        {(data) => (
          <PagedList
            page={data}
            controlsBesideSummary
            loading={registrations.status === 'loading'}
            onPage={setPage}
            empty={{
              icon: 'members',
              title: status || checkedIn ? 'Không có đăng ký khớp bộ lọc' : 'Chưa có đăng ký',
            }}
          >
            {(items) => (
              <DataTable<RegistrationCheckInDto>
                caption="Điểm danh"
                rows={items}
                rowKey={(row) => row.registrationId}
                columns={[
                  {
                    header: 'Người tham dự',
                    cell: (row) => row.accountName ?? 'Chưa có tên người đăng ký',
                  },
                  {
                    header: 'Doanh nghiệp',
                    hideOnMobile: true,
                    cell: (row) => row.companyName ?? 'Không còn trong danh bạ',
                  },
                  {
                    header: 'Trạng thái',
                    cell: (row) => <StatusBadge {...registrationStatus(row.registrationStatus)} />,
                  },
                  {
                    header: 'Điểm danh',
                    cell: (row) => (
                      <>
                        {row.checkedIn ? (
                          <span>
                            Đã điểm danh <When value={row.checkedInAt} />
                            {row.method
                              ? ` · ${CHECK_IN_METHOD_LABELS[row.method] ?? row.method}`
                              : ''}
                          </span>
                        ) : (
                          <span className="text-fg-secondary">Chưa điểm danh</span>
                        )}
                        {isAdmin && row.revocations?.length ? (
                          <details className="mt-1 text-sm text-fg-secondary">
                            <summary className="cursor-pointer">
                              Lịch sử hủy ({row.revocations.length})
                            </summary>
                            {row.revocations.map((item) => (
                              <p
                                className="mt-1 max-w-xs whitespace-normal break-words"
                                key={item.revokedAt}
                              >
                                Điểm danh <When value={item.checkedInAt} /> · Hủy{' '}
                                <When value={item.revokedAt} /> · {item.reason}
                              </p>
                            ))}
                          </details>
                        ) : null}
                      </>
                    ),
                  },
                  {
                    header: 'Thao tác',
                    align: 'right',
                    cell: (row) =>
                      !canCheckIn ||
                      row.registrationStatus !== 'CONFIRMED' ? null : !row.checkedIn ? (
                        <LifecycleActions
                          actions={[
                            {
                              key: 'manual',
                              label: 'Điểm danh thủ công',
                              confirm: {
                                title: 'Điểm danh đăng ký này?',
                                description:
                                  'Chỉ thực hiện khi đã xác minh người tham dự tại sự kiện.',
                                confirmLabel: 'Điểm danh',
                              },
                              run: (signal) =>
                                checkInApi.manual(tenantId, eventId, row.registrationId, signal),
                            },
                          ]}
                          errorCopy={{
                            conflict:
                              'Chưa đến giờ sự kiện hoặc đăng ký không đủ điều kiện điểm danh.',
                          }}
                          onDone={registrations.reload}
                        />
                      ) : isAdmin && row.method === 'MANUAL' && row.attendanceId ? (
                        <RevokeCheckIn
                          key={row.attendanceId}
                          tenantId={tenantId}
                          eventId={eventId}
                          registrationId={row.registrationId}
                          attendanceId={row.attendanceId}
                          participant={row.companyName ?? row.accountName ?? 'người tham dự này'}
                          onDone={registrations.reload}
                        />
                      ) : null,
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
