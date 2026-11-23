import { type LifecycleAction } from '@/features/community';
import { b2bOwnerApi } from '../api/b2bApi';
import { type ConnectionCommand, type ConnectionView } from './contracts';
import { counterpartOf } from './b2bModel';

export function connectionActions(
  companyId: string,
  connection: ConnectionView,
  tenantId: string,
): LifecycleAction[] {
  const incoming = connection.requestedByCompanyId.toLowerCase() !== companyId.toLowerCase();
  const run = (command: ConnectionCommand) => (signal: AbortSignal) =>
    b2bOwnerApi.transitionConnection(
      companyId,
      connection.connectionId,
      command,
      connection.version,
      signal,
    );
  const actions: LifecycleAction[] = [];
  if (connection.status === 'PENDING' && incoming) {
    actions.push({
      key: 'accept',
      label: 'Chấp nhận kết nối',
      variant: 'primary',
      run: run('accept'),
    });
    actions.push({
      key: 'decline',
      label: 'Từ chối',
      confirm: {
        title: 'Từ chối lời mời kết nối?',
        description: 'Doanh nghiệp kia sẽ thấy lời mời bị từ chối.',
        confirmLabel: 'Từ chối',
      },
      run: run('decline'),
    });
  }
  if (connection.status === 'PENDING' && !incoming) {
    actions.push({
      key: 'withdraw',
      label: 'Rút lời mời',
      run: run('withdraw'),
      confirm: {
        title: 'Rút lời mời kết nối?',
        description: 'Đối tác sẽ không thể chấp nhận lời mời này nữa.',
        confirmLabel: 'Rút lời mời',
      },
    });
  }
  if (
    connection.status === 'BLOCKED' &&
    connection.blockedByCompanyId?.toLowerCase() === companyId.toLowerCase()
  ) {
    actions.push({ key: 'unblock', label: 'Bỏ chặn', run: run('unblock') });
  }
  if (['DECLINED', 'CLOSED', 'CANCELLED'].includes(connection.status)) {
    actions.push({
      key: 'request-again',
      label: 'Gửi lại lời mời',
      run: (signal) =>
        b2bOwnerApi.requestConnection(
          companyId,
          {
            targetCompanyId: counterpartOf(connection, companyId),
            tenantId,
            sourceType: 'DIRECT',
          },
          signal,
        ),
      confirm: {
        title: 'Gửi lại lời mời kết nối?',
        description:
          'Đối tác cần chấp nhận lời mời mới để hai bên nhắn tiếp. Người vừa chủ động bỏ chặn được gửi ngay; các trường hợp khác áp dụng thời gian chờ.',
        confirmLabel: 'Gửi lời mời',
      },
    });
  }
  if (connection.status === 'CONNECTED') {
    actions.push({
      key: 'close',
      label: 'Kết thúc kết nối',
      confirm: {
        title: 'Kết thúc kết nối?',
        description: 'Cuộc trò chuyện riêng sẽ đóng; hai bên không thể nhắn tin tiếp.',
        confirmLabel: 'Kết thúc',
        danger: true,
      },
      run: run('close'),
    });
  }
  if (connection.status === 'PENDING' || connection.status === 'CONNECTED') {
    actions.push({
      key: 'block',
      label: 'Chặn',
      variant: 'danger',
      confirm: {
        title: 'Chặn doanh nghiệp này?',
        description:
          'Hai bên không thể gửi tin nhắn. Cuộc trò chuyện vẫn được giữ. Khi bỏ chặn, kết nối sẽ kết thúc; muốn nhắn lại cần gửi và chấp nhận lời mời mới.',
        confirmLabel: 'Chặn',
        danger: true,
      },
      run: run('block'),
    });
  }
  return actions;
}
