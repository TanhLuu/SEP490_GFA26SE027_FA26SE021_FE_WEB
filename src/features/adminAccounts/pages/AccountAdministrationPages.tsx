import { ManagementWorkspace } from '@/shared/ui/ManagementWorkspace';
import { useEffect, useState } from 'react';
import { useParams } from 'react-router';

import { Alert, PageHeader, TextField } from '@/shared/ui';

import { usePlatformAuthority } from '@/features/accessControl';

import { AccountTable } from '../components/AccountTable';
import { AccountDetail } from '../components/AccountDetail';

export function AccountListPage() {
  const [search, setSearch] = useState('');
  const [debounced, setDebounced] = useState('');
  const [status, setStatus] = useState('');
  const [source, setSource] = useState('');
  const [verified, setVerified] = useState('');
  const [page, setPage] = useState(1);
  const [size, setSize] = useState(20);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebounced(search.trim());
      setPage(1);
    }, 350);
    return () => clearTimeout(timer);
  }, [search]);

  const authority = usePlatformAuthority();
  const query = {
    search: debounced || null,
    status: status || null,
    creationSource: source || null,
    emailVerified: verified || null,
    page,
    pageSize: size,
  };

  if (!authority?.permissions.includes('iam.accounts.read'))
    return <Alert tone="danger">Không có quyền đọc tài khoản.</Alert>;

  return (
    <ManagementWorkspace
      className="sa-account-list"
      category="Tài khoản & bảo mật"
      icon="shield"
      header={
        <>
          <PageHeader
            title="Quản lý tài khoản"
            description="Quản trị tài khoản người dùng trên toàn hệ thống BizConnect, kiểm soát bảo mật, phiên làm việc và bàn giao quyền hạn."
          />
        </>
      }
      toolbar={
        <>
          <div className="rounded-xl border border-border bg-surface p-4 shadow-xs">
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <TextField
                label="Tìm email / họ tên"
                value={search}
                maxLength={320}
                onChange={(e) => setSearch(e.target.value)}
              />

              <label className="flex flex-col gap-1.5 text-xs font-semibold text-slate-700">
                Trạng thái
                <select
                  className="min-h-10 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 font-normal hover:border-slate-300 focus:border-blue-500 focus:outline-none focus:ring-4 focus:ring-blue-500/10 shadow-xs transition"
                  value={status}
                  onChange={(e) => {
                    setStatus(e.target.value);
                    setPage(1);
                  }}
                >
                  <option value="">Tất cả trạng thái</option>
                  <option value="ACTIVE">Đang hoạt động</option>
                  <option value="PENDING_VERIFICATION">Chờ xác minh email</option>
                  <option value="SUSPENDED">Đang bị khóa</option>
                  <option value="DEACTIVATED">Đã vô hiệu hóa</option>
                </select>
              </label>

              <label className="flex flex-col gap-1.5 text-xs font-semibold text-slate-700">
                Nguồn tạo
                <select
                  className="min-h-10 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 font-normal hover:border-slate-300 focus:border-blue-500 focus:outline-none focus:ring-4 focus:ring-blue-500/10 shadow-xs transition"
                  value={source}
                  onChange={(e) => {
                    setSource(e.target.value);
                    setPage(1);
                  }}
                >
                  <option value="">Tất cả nguồn</option>
                  <option value="SELF_REGISTRATION">Tự đăng ký</option>
                  <option value="INVITATION">Thư mời</option>
                  <option value="BOOTSTRAP">Hệ thống khởi tạo</option>
                </select>
              </label>

              <label className="flex flex-col gap-1.5 text-xs font-semibold text-slate-700">
                Xác minh email
                <select
                  className="min-h-10 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 font-normal hover:border-slate-300 focus:border-blue-500 focus:outline-none focus:ring-4 focus:ring-blue-500/10 shadow-xs transition"
                  value={verified}
                  onChange={(e) => {
                    setVerified(e.target.value);
                    setPage(1);
                  }}
                >
                  <option value="">Tất cả</option>
                  <option value="true">Đã xác minh</option>
                  <option value="false">Chưa xác minh</option>
                </select>
              </label>
            </div>
          </div>
        </>
      }
    >
      <AccountTable
        key={JSON.stringify(query)}
        query={query}
        page={page}
        size={size}
        onPage={setPage}
        onSize={(n) => {
          setSize(n);
          setPage(1);
        }}
      />
    </ManagementWorkspace>
  );
}

export function AccountDetailPage() {
  const { accountId = '' } = useParams();
  return <AccountDetail key={accountId} id={accountId} />;
}
