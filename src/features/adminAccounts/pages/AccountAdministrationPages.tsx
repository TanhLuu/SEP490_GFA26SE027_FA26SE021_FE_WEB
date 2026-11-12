import { ManagementWorkspace } from '@/shared/ui/ManagementWorkspace';
import { useEffect, useState } from 'react';
import { useParams } from 'react-router';

import { Alert, PageHeader } from '@/shared/ui';
import {
  ClearFiltersButton,
  FilterSelect,
  ListPanel,
  ListToolbar,
  SearchInput,
} from '@/shared/ui/ListToolbar';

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

  const filtered = Boolean(search || status || source || verified);
  const filter = (set: (value: string) => void) => (value: string) => {
    set(value);
    setPage(1);
  };

  return (
    <ManagementWorkspace
      className="sa-account-list"
      category="Tài khoản & bảo mật"
      icon="shield"
      header={
        <PageHeader
          title="Tài khoản"
          description="Tài khoản người dùng trên toàn hệ thống: bảo mật, phiên làm việc và bàn giao."
        />
      }
    >
      <ListPanel label="Danh sách tài khoản">
        <ListToolbar>
          <SearchInput
            label="Tìm theo email hoặc họ tên"
            value={search}
            maxLength={320}
            onChange={setSearch}
          />
          <FilterSelect
            label="Trạng thái"
            value={status}
            onChange={filter(setStatus)}
            options={[
              ['', 'Tất cả'],
              ['ACTIVE', 'Đang hoạt động'],
              ['PENDING_VERIFICATION', 'Chờ xác minh email'],
              ['SUSPENDED', 'Đang bị khóa'],
              ['DEACTIVATED', 'Đã vô hiệu hóa'],
            ]}
          />
          <FilterSelect
            label="Nguồn tạo"
            value={source}
            onChange={filter(setSource)}
            options={[
              ['', 'Tất cả'],
              ['SELF_REGISTRATION', 'Tự đăng ký'],
              ['INVITATION', 'Thư mời'],
              ['BOOTSTRAP', 'Hệ thống khởi tạo'],
            ]}
          />
          <FilterSelect
            label="Email"
            value={verified}
            onChange={filter(setVerified)}
            options={[
              ['', 'Tất cả'],
              ['true', 'Đã xác minh'],
              ['false', 'Chưa xác minh'],
            ]}
          />
          {filtered ? (
            <ClearFiltersButton
              onClick={() => {
                setSearch('');
                setStatus('');
                setSource('');
                setVerified('');
                setPage(1);
              }}
            />
          ) : null}
        </ListToolbar>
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
      </ListPanel>
    </ManagementWorkspace>
  );
}

export function AccountDetailPage() {
  const { accountId = '' } = useParams();
  return <AccountDetail key={accountId} id={accountId} />;
}
